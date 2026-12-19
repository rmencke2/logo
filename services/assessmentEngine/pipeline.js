'use strict';

const { loadConfig } = require('./config');
const { complete } = require('./model');
const { analyzeProfile } = require('./profile');
const { discoverOpportunities } = require('./opportunities');
const { researchOpportunity } = require('./research');
const { design } = require('./architecture');
const { planFor } = require('./plan');
const { modelPools, breakEvenMonthly, assertNoDoubleCount } = require('./finance');
const { scoreReadiness } = require('./readiness');
const { buildReport } = require('./report');

function runAssessment(input, options = {}) {
  const config = options.config || loadConfig();
  const started = Date.now();
  const job = options.job || {
    status: 'queued',
    completed: {},
    attempts: {},
    cost_usd: 0,
    model_calls: [],
    research_requests: 0,
  };
  const stages = [
    {
      name: 'profile',
      run() { job.profile = analyzeProfile(input); },
    },
    {
      name: 'model',
      run() {
        const result = complete('reasoning', { company: job.profile.company_name }, {
          config,
          provider: options.provider,
          spentUsd: job.cost_usd,
          estimateUsd: options.estimateUsd || 0,
        });
        job.model_calls.push({ profile: 'reasoning', used: result.used, model: result.configured_model, cost_usd: result.cost_usd || 0 });
        job.cost_usd += result.cost_usd || 0;
        if (job.cost_usd > config.max_cost_usd) {
          const error = new Error('Assessment cost ceiling reached');
          error.code = 'cost_ceiling';
          throw error;
        }
      },
    },
    {
      name: 'opportunities',
      run() { job.opportunities = discoverOpportunities(job.profile); },
    },
    {
      name: 'research',
      run() {
        job.research = job.opportunities.priority.map((opportunity) => {
          job.research_requests += 1;
          if (options.research) return options.research(job.profile, opportunity, job);
          return researchOpportunity(job.profile, opportunity);
        });
      },
    },
    {
      name: 'architecture',
      run() {
        job.designs = job.opportunities.priority.map((opportunity, index) => design(job.profile, opportunity, job.research[index]));
      },
    },
    {
      name: 'finance',
      run() { job.finance = financeFor(job.profile, job.opportunities.priority, job.designs); },
    },
    {
      name: 'plan',
      run() {
        job.plans = job.opportunities.priority.map((opportunity, index) => planFor(job.profile, opportunity, job.designs[index], job.research[index]));
      },
    },
    {
      name: 'readiness',
      run() { job.readiness = scoreReadiness(job.profile, job.designs); },
    },
    {
      name: 'report',
      run() {
        job.report = buildReport({
          profile: job.profile,
          opportunities: job.opportunities,
          research: job.research,
          designs: job.designs,
          plans: job.plans,
          finance: job.finance,
          readiness: job.readiness,
          performance: {
            duration_ms: Date.now() - started,
            model_calls: job.model_calls.length,
            research_requests: job.research_requests,
            cost_usd: job.cost_usd,
            retries: Object.values(job.attempts).filter((count) => count > 1).length,
          },
        });
      },
    },
  ];

  for (const stage of stages) {
    if (job.completed[stage.name]) continue;
    job.stage = stage.name;
    let attempt = 0;
    for (;;) {
      attempt += 1;
      job.attempts[stage.name] = attempt;
      try {
        stage.run();
        job.completed[stage.name] = true;
        break;
      } catch (error) {
        if (error.code === 'transient' && attempt < 2) continue;
        job.status = 'failed';
        job.error = { stage: stage.name, code: error.code || 'failed', message: error.message };
        return job;
      }
    }
  }
  job.status = 'complete';
  job.performance = job.report.performance;
  return job;
}

function financeFor(profile, opportunities, designs) {
  const pools = opportunities.map((opportunity) => profile.workflows.find((item) => item.id === opportunity.id)).filter(Boolean);
  assertNoDoubleCount(pools);
  return opportunities.map((opportunity, index) => {
    const workflow = profile.workflows.find((item) => item.id === opportunity.id);
    const design = designs[index];
    const setup = setupCost(profile);
    if (!workflow || workflow.hours_per_week == null || workflow.hourly_rate_usd == null) {
      return {
        opportunity_id: opportunity.id,
        status: 'unassessed',
        conditional: false,
        guaranteed: false,
        pools: [],
        combined: null,
        payback_months: null,
        break_even_monthly_usd: null,
        setup,
        note: 'Hours and a rate were not both stated, so no labor value is calculated.',
        hourly_rate_usd: null,
      };
    }
    const conditional = Boolean(design.blocker);
    const modeled = modelPools([{
      id: workflow.id,
      label: opportunity.title,
      people: workflow.people,
      hours_per_week: workflow.hours_per_week,
      hours_are_total: workflow.hours_are_total,
      hourly_rate_usd: workflow.hourly_rate_usd,
      overlap_group: workflow.overlap_group,
    }], { conditional });
    const base = modeled.pools[0].scenarios.find((item) => item.id === 'base');
    return {
      opportunity_id: opportunity.id,
      ...modeled,
      status: conditional ? 'conditional_opportunity' : 'illustrative_assumption',
      payback_months: null,
      break_even_monthly_usd: conditional ? null : breakEvenMonthly(base.annual_usd),
      setup,
      hourly_rate_usd: workflow.hourly_rate_usd,
    };
  });
}

function setupCost(profile) {
  if (profile.engineering_rate_usd == null || profile.engineering_setup_hours == null) {
    return { status: 'unknown', amount_usd: null, note: 'Unknown implementation cost is not zero.' };
  }
  return {
    status: 'customer_supplied',
    amount_usd: Math.round(profile.engineering_rate_usd * profile.engineering_setup_hours * 100) / 100,
    note: 'Customer-supplied hours times the customer-supplied rate.',
  };
}

module.exports = { runAssessment };
