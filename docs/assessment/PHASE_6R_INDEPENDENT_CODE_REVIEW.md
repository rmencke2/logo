# Phase 6R independent code review

Date: 19 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Phase 6R changes.

Reviewed commit: `256412e1da9e6fb5d4be86c401f23cccf0ed925d` on `cursor/phase-6r-quality-recovery-34b4`.
Diff base: `a7763e3`.

Verdict: **approve**. Independent acceptance claimed: **true**. Owner acceptance claimed: **false**. Required fixes: none.

Earlier Phase 6R reviews rejected `238688c`, `87589d6`, `e889ac4`, and `a90479c`. Those required fixes are closed on `256412e`:

- Unverified mandatory capabilities stay conditional.
- Verified capabilities and specialist selection require an official host for the named product or the retained stack. Lookalike hosts, including `receipt-tips.example` and `zapier-tips.example`, are rejected.
- Discovered titles are labeled as hypotheses in markdown and in the rendered commercial-figures table.
- Canonical recommendations and customer actions no longer tell Harbor to configure current software while supplier-bill gaps remain.
- Generic documentation phrase claims do not count as capability support.
- Premium tests lock both `applyMatchConstraints()` calls, including the post-advisory rewrite.

`bash scripts/verify-native.sh` passed. `node scripts/verify-assessment-release.js` exited 1. The 85/100 gate is unchanged. Successful CI is not product validation. No assessment is released.
