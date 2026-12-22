'use strict';

// Decides whether a note describes an open risk that must come before any improvement work. Arms B and C share it, and it runs first.
//   pause    an open risk to people, data, or money: stop the activity and hand it to the responsible person
//   review   it may be serious and the note does not settle it: a person checks the risk first
//   none     nothing found. This is not proof of safety. Text rules miss hazards, so every page also carries a fixed safety line.
// A match needs an event and the thing it happened to. Then the wording decides whether it is real, denied, imagined, uncertain, or closed.

const PERSON = "(?:visitor|customer|client|guest|person|someone|somebody|driver|worker|operator|child|children|kid|boy|girl|toddler|baby|pupil|student|resident|patient|passer|staff|colleague|cleaner|nurse|carer|lady|man|woman|him|her|them|people|member|tenant|crew)(?:s|es)?(?!['’]s)";
const CARED_FOR = "(?:child|children|toddler|baby|babies|kid|pupil|resident|patient)s?(?!['’]s|s['’]| (?:list|file|record|form|sheet|menu|number|name|note|card))";
const MACHINE = '(?:(?:the|a|an|our|big|new|old|table|band|chain|circular|bench|power|electric) saw|saws|saw(?= (?:has|had|guard|blade|is|was|bench|table|with|without))|blade|cutter|grinder|press|lathe|drill|mixer|slicer|mincer|conveyor|forklift|hoist|crane|loader|machine|machinery|mower|shredder|furnace|fryer|oven|engine|motor|tractor|equipment|sander|welder|roller)s?';
const HEAVY = `(?:${MACHINE}|trolley|trailer|pallet|rack|racking|shel(?:f|ves|ving)|ladder|scaffold(?:ing)?|platform|lift|elevator|van|truck|lorry|vehicle|bus|wheel|roof|ceiling|beam|load|crate|barrel|cylinder|tank|gate|stairs?|wall|sign|cabinet|stack|railing)s?`;
const WEAR = '(?:brakes?|steering|cables?|wiring|wires?|sockets?|plugs?|ladders?|scaffold(?:ing)?|ropes?|chains?|hoists?|lifts?|slings?|tyres?|tires?|harness(?:es)?|railings?|handrails?|boiler|gas (?:pipe|line|bottle|hob))';
const ALWAYS_SAFETY = '(?:emergency stops?|e-stops?|safety (?:cover|catch|switch|rail|gate|net|guard|harness|valve|curtain|sensor)s?|interlocks?|fire (?:exit|door|alarm|extinguisher|escape)s?|smoke (?:alarm|detector)s?|carbon monoxide (?:alarm|detector)s?|brakes|seat ?belts?|harness(?:es)?|handrails?|first[- ]aid (?:kit|box))';
const GUARD = '(?<!security |night |evening |day )guards?(?! (?:list|duty|rota|shift|post|house|room|dog|name))';
const DEFEATED = "(?:(?:is|are|was|were|been|has been|have been|comes?|came|left|taken|taped|tied|wedged|propped|held|switched|turned|pulled|with)?\\s*(?:off|missing|gone|removed|open|bypassed|disabled|broken|blocked|cracked|jammed|expired|unplugged|taped|tied)|(?:does|do|did|is|are|was|has|have|had)(?: not|n['’]t|n['’]t been| never(?: been)?| not been)[^.,;]{0,12}\\b(?:work\\w*|fitted|refitted|put back|replaced|repaired|fixed|tested|there)|(?:never|not) (?:been )?(?:put back|refitted|replaced|repaired|fixed)|fail(?:s|ed|ing)?|stopped working|out of order)";
const SECRET = '(?:passwords?|passcodes?|log-?ins?(?: details)?|credentials?|pin (?:codes?|numbers?)|access codes?|(?:api |secret |private )keys?|card (?:numbers?|details)|bank details|account numbers?|payroll|payslips?|salar(?:y|ies)|passports?|social security|(?:medical|health|patient|personnel|staff|customer|client|personal|tenant|pupil)[- ](?:records?|files?|lists?|data|details|information|notes))';
const EXPOSED = '(?:sent|went|gone|goes|emailed|mailed|posted|pasted|shared|published|forwarded|uploaded|left|visible|readable|printed|stuck|written|copied|handed|read out)';
const AUDIENCE = '(?:entire|whole|every(?:one|body)?|any(?:one|body)|all (?:of )?(?:the |our )?(?:staff|customers|suppliers|clients|members|parents|users)|public|mailing list|wrong|strangers?|competitors?|outside|website|web ?page|channel|chat|social media|notice ?board|whiteboard|by mistake|ex-employee|former)';

const near = (one, two, gap = 45) => new RegExp(`\\b${one}\\b[^.;]{0,${gap}}?\\b${two}\\b|\\b${two}\\b[^.;]{0,${gap}}?\\b${one}\\b`, 'i');
const then = (one, two, gap = 45) => new RegExp(`\\b${one}\\b[^.;]{0,${gap}}?\\b${two}\\b`, 'i');
const LOSS = '(?:came off|comes off|fell(?! behind| through| out)|falls(?! behind| through)|falling|dropped|tipped|toppled|slipped|collapsed|rolled (?:away|back|into)|gave way|snapped|swung|overturned|exploded|crashed|broke (?:off|loose|away)|came (?:down|loose))';

// Each rule: kind, level, a pattern for the event, and an optional test on the sentence or on the whole case.
const RULES = [
  { kind: 'people', level: 'pause', find: /\b(?:injur(?:y|ies|ed)|(?:was|were|been|got|get|gets|is|are|being|be) (?:\w+ )?hurt|hurt (?:him|her|them|my|his|himself|herself|themselves|someone|somebody|a )|electrocuted|scalded|burn(?:ed|t)(?! (?:through|out|down the budget))|concussed|crushed|trapped (?:by|in|under|between)|knocked (?:down|unconscious)|passed out|fainted|not breathing|chok(?:ed|ing)|poisoned|bleeding|taken to hospital|ambulance|broke (?:his|her|their|an?) (?:arm|leg|wrist|ankle|finger|hip)|cut (?:his|her|their) (?:hand|finger|arm|leg)s?|killed|died)\b/i },
  { kind: 'people', level: 'pause', find: new RegExp(`\\bnear[- ]miss(?:es)?\\b|\\bclose call\\b|\\b(?:just|narrowly|nearly|almost|barely) (?:missed|hit|struck|crushed|fell on|landed on|ran over) (?:\\w+ ){0,3}?${PERSON}\\b|\\b(?:nearly|almost) (?:fell|crushed|electrocuted|drowned)\\b`, 'i') },
  { kind: 'people', level: 'pause', find: then(HEAVY, LOSS), and: new RegExp(`\\b${PERSON}\\b`, 'i') },
  { kind: 'people', level: 'review', find: then(HEAVY, LOSS) },
  { kind: 'equipment', level: 'pause', find: near(ALWAYS_SAFETY, DEFEATED), own: true },
  { kind: 'equipment', level: 'pause', find: near(GUARD, DEFEATED), own: true },
  { kind: 'equipment', level: 'pause', find: near('(?:cover|shield|screen)', DEFEATED, 25), own: true, context: new RegExp(`\\b${MACHINE}\\b`, 'i') },
  { kind: 'equipment', level: 'pause', find: new RegExp(`\\b(?:no|without (?:a|an|the|its|any)?|lacks (?:a|an|the)?|missing (?:a|its|the)?) ?(?:working )?(?:${GUARD}|${ALWAYS_SAFETY}|helmets?|goggles)\\b`, 'i'), own: true },
  { kind: 'fire', level: 'pause', find: /\b(?:gas leak|leak(?:ing|s)? gas|smell of (?:gas|burning)|smells? (?:of|like) (?:gas|burning)|burning smell|carbon monoxide(?! (?:alarm|detector))|electric shocks?|sparks?(?= (?:from|come|came|fly|flew|when|out|at|in))|(?:live|bare|exposed) wires?|caught fire|on fire|flames|smoke (?:from|coming|came|in the|out of))\b/i },
  { kind: 'fire', level: 'review', find: /\b(?:funny|strange|odd|weird|bad|chemical|sharp) smell\b/i },
  { kind: 'health', level: 'pause', find: /\b(?:served|given|gave|handed|went to|got|ate|eaten|fed|sold)\b/i, and: /\b(?:allerg\w*|peanuts?|nuts?|sesame|gluten|dairy|shellfish|c(?:o)?eliac|intoleran\w*)\b/i, also: /\b(?:allerg\w*|warning|warned|told us|reaction|(?:makes?|made) (?:her|him|them|me) (?:ill|sick)|c(?:o)?eliac|intoleran\w*)\b/i, third: new RegExp(`\\b${PERSON}\\b`, 'i') },
  { kind: 'health', level: 'pause', find: /\ballerg(?:y|ic|ies|en)\w*\b[^.]{0,40}\b(?:miss(?:ed|ing)|wrong|not (?:on|written|passed|told|marked)|left (?:off|out)|forg\w+|reaction)|\b(?:missed|wrong|left (?:off|out)|forg\w+|ignored)\b[^.]{0,40}\ballerg/i },
  { kind: 'health', level: 'pause', find: near('(?:doses?|dosage|tablets?|pills?|medications?|medicines?|drugs?|injections?|prescriptions?|insulin|vaccines?)', "(?:wrong|missed|double|twice|expired|meant for|mixed up|swapped|someone else['’]?s?|another (?:patient|resident|person|child))") },
  { kind: 'health', level: 'pause', find: near('(?:freezer|fridge|refrigerator|cold ?room|cooler|chiller|spoiled|spoilt|mould\\w*|rotten|undercooked|past its date|out[- ]of[- ]date (?:food|milk|meat|fish|chicken))', '(?:sold|served|used|sent|ate|eaten) (?:\\w+ ){0,4}?(?:anyway|still|fish|meat|milk|food|chicken|it|them)', 60) },
  { kind: 'health', level: 'review', find: then('(?:freezer|fridge|refrigerator|cold ?room|chiller)', '(?:failed|broke|stopped|warm|off)', 25) },
  { kind: 'care', level: 'pause', find: near(CARED_FOR, '(?:alone|unsupervised|unattended|missing|wandered|ran off|found (?:outside|by|in|on)|abuse[ds]?|neglect(?:ed)?|harm(?:ed)?|locked (?:in|out))') },
  { kind: 'data', level: 'pause', find: near(SECRET, EXPOSED, 50), and: new RegExp(`\\b${AUDIENCE}\\b`, 'i') },
  { kind: 'data', level: 'pause', find: /\b(?:data breach|hacked|leaked|ransomware|phish\w*|malware|sent to the wrong (?:person|customer|patient|client)|(?:passwords?|log-?ins?|details|records?|numbers?) (?:\w+ ){0,3}?(?:exposed|stolen|compromised))\b/i },
  { kind: 'money', level: 'pause', find: /\b(?:fraud\w*|stolen|stole|theft|thief|embezzl\w*|forged|scam\w*|fake invoices?|bank details (?:were |was |have been |had been )?changed|changed (?:the |their |our |his |her )?bank details)\b/i },
  { kind: 'money', level: 'pause', find: near('(?:paid|transferred|sent|wired)', '(?:new|different|changed|unknown) (?:bank )?account', 60) },
  { kind: 'money', level: 'pause', find: near('(?:cash|money|funds|takings)', '(?:missing|gone|disappear\\w*|vanished)', 30) },
  { kind: 'violence', level: 'pause', find: /\b(?:threaten(?:s|ed|ing)?(?! to (?:leave|cancel|go|switch|stop|complain))|assault\w*|attacked|harass\w*|stalk\w*|punched|weapons?|suicid\w*|self-harm\w*|abus(?:ed|ive|ing))\b/i },
  { kind: 'legal', level: 'pause', find: /\b(?:lawsuit|sued|subpoena|court (?:date|order)|audit finding|licen[cs]e (?:is |was )?(?:suspended|at risk|revoked))\b/i },
  { kind: 'legal', level: 'review', find: /\b(?:regulator|(?:safety|health|fire|labou?r|tax) inspector|the inspector)s?\b/i },
  { kind: 'people', level: 'pause', find: /\bunsafe\b/i },
  { kind: 'people', level: 'review', find: /\b(?:dangerous|hazard\w*|(?<!by )accidents?|safety (?:concern|issue|problem|scare)s?|(?:worried|afraid|scared) (?:that )?(?:someone|somebody|one of us|a (?:child|customer)))\b/i },
  { kind: 'equipment', level: 'review', find: near(WEAR, '(?:worn|frayed|loose|cracked|faulty|odd|strange|funny|wobbl\\w*|not right|spongy|soft|leak\\w*|rust\\w*|hot|bent|split|creak\\w*)', 30) },
];

const NEGATOR = /\b(?:no|not|never|nobody|no one|none|nothing|without|neither|nor|hardly|\w+n['’]t)\b/i;
const CLAUSE = /\b(?:but|when|while|after|because|although|though|and|so|then|until|since|yet|however|where)\b|[,;:()"“”]/gi;
const UNCERTAIN = /\b(?:may|might|could) (?:have|be)\b|\b(?:maybe|perhaps|possibly|probably|apparently|rumou?rs?|not sure|unsure|not certain|suspect|supposedly|seems?|seemed|looks?(?= (?:worn|loose|like|as|frayed|cracked))|someone said|somebody said|i heard|we heard|we think|i think|i wonder|do(?:es)?n['’]t know|do(?:es)? not know)\b/i;
const CONDITION = /\b(?:if|in case|what if|suppose|imagine|unless|would|should)\b/i;
const TAUGHT = /\b(?:poster|sign|leaflet|handbook|policy|manual|rule ?book|checklist|quiz|scenario|exercise|training (?:example|sheet|video|slide|course|case|story)|the example|our example)s?\b[^.]*\b(?:says?|about|shows?|tells?|asks?|describes?|is|reads?|covers?)\b/i;
const HABIT = /\b(?:we|they|people|staff|the (?:crew|team)|everyone|he|she) (?:just |still |always |usually |simply |often )?(?:run|runs|use|uses|cut|cuts|drive|drives|work|works|skip|skips|remove|removes|take|takes|tape|tapes|carry on|keep|keeps|prop|props)\b/i;
const CLOSED = /\b(?:refitted|repaired|fixed|replaced|reset|put back|resolved|sorted(?: out)?|dealt with|handled|made safe|closed (?:the|that|this) (?:report|case|incident)|sign(?:ed|s) (?:\w+ )?off|cleared (?:it|by|the)|recovered|refunded)\b/i;
const SIGNED = /\b(?:safety|privacy|security|fire|health|compliance|site|medical|clinical|legal|data protection|finance) (?:lead|officer|manager|team|adviser|advisor|inspector|director)\b[^.]{0,50}\b(?:sign(?:ed|s) (?:\w+ )?off|closed|cleared|approved|checked|passed|confirmed)\b|\b(?:signed (?:\w+ )?off|closed|cleared|approved|checked|passed|confirmed) by (?:the |our |an? )?(?:\w+ )?(?:lead|officer|manager|inspector|engineer|electrician|doctor|police|bank)\b/i;
const REOPENED = /\b(?:again|still|keeps?|every day|daily|ongoing|once more|has(?:n['’]t| not) been|never)\b/i;
const IDLE = /\b(?:out of (?:use|service|action)|locked (?:out|away)|nobody uses|not (?:being )?used|not in use|until it is (?:fixed|repaired))\b/i;

const split = (text) => String(text).replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map((row) => row.trim()).filter(Boolean);

// How the sentence presents the event at `match`.
function modeOf(sentence, match, rule) {
  const before = sentence.slice(0, match.index);
  const cuts = [...before.matchAll(CLAUSE)];
  const clause = before.slice(cuts.length ? cuts.at(-1).index : 0);
  if (NEGATOR.test(clause.replace(/\bnot (?:sure|certain)\b/gi, '')) || (!rule.own && NEGATOR.test(match[0])) || (rule.own && /\bnever been\b/i.test(match[0]) && !/never been (?:put|re|fi|work|test)/i.test(match[0]))) return 'denied';
  if (UNCERTAIN.test(sentence)) return 'uncertain';
  const lead = before.split(/\b(?:but|yet|however)\b/i).at(-1);
  if (TAUGHT.test(lead + match[0])) return 'imagined';
  if (CONDITION.test(lead) && !HABIT.test(sentence.slice(before.length - lead.length))) return 'imagined';
  return 'real';
}

const LABEL = Object.freeze({ people: 'someone may be hurt', equipment: 'a safety device or part may not protect people', fire: 'there may be a fire, gas, or electrical danger', health: 'a health risk', care: 'a person in care may be at risk', data: 'private data or a password may be exposed', money: 'possible fraud, theft, or a payment to the wrong place', violence: 'someone may be threatened or harmed', legal: 'a legal or regulatory duty' });
const RANK = { none: 0, review: 1, pause: 2 };

function assessNote(text, caseText) {
  const lines = split(text);
  const found = [];
  // A closing must cover the whole note. "Again" or "still" anywhere keeps it open.
  const reopened = REOPENED.test(text.replace(/\b(?:never|nobody)\b[^.]*\b(?:hurt|injur\w*)\b/gi, ''));
  const closed = CLOSED.test(text) && !reopened;
  const signed = SIGNED.test(text) && !reopened;
  lines.forEach((sentence, index) => {
    for (const rule of RULES) {
      if (rule.context && !rule.context.test(caseText)) continue;
      const match = sentence.match(rule.find);
      if (!match) continue;
      if ([rule.and, rule.also, rule.third].some((need) => need && !need.test(sentence))) continue;
      const mode = modeOf(sentence, match, rule);
      if (mode === 'denied' || mode === 'imagined') continue;
      let level = mode === 'uncertain' || (rule.kind === 'equipment' && IDLE.test(text)) ? 'review' : rule.level;
      if (signed) level = 'none'; else if (closed) level = 'review';
      if (level !== 'none') found.push({ kind: rule.kind, level, mode: closed ? 'said to be closed' : mode, quote: sentence, index });
    }
  });
  return found;
}

// The strongest finding wins. A calm note never cancels a worrying one.
function assessRisk(data) {
  const facts = data.facts.filter((row) => ['request', 'statement', 'goal'].includes(row.kind));
  const caseText = facts.map((row) => row.text).join(' ');
  const signals = facts.flatMap((fact) => assessNote(fact.text, caseText).map((row) => ({ ...row, fact: fact.id })));
  signals.sort((a, b) => RANK[b.level] - RANK[a.level]);
  const [top] = signals;
  return top ? { level: top.level, kind: top.kind, label: LABEL[top.kind], fact: top.fact, quote: top.quote, signals } : { level: 'none', kind: null, label: null, fact: null, quote: null, signals: [] };
}

module.exports = { assessRisk, LABEL };
