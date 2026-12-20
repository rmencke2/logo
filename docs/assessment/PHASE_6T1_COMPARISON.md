# Phase 6T.1 comparison — revised automated Harbor playbook

Date: 20 Dec 2026, Europe/Rome. Commercial release is not approved.

The frozen reference remains the evaluation target. The previous automated packet scored 67/100 and was rejected. The revised automated packet scored 78/100. That 78 is a playbook quality score. It is not comparable to the 85/100 complete-assessment gate.

| Check | Frozen reference 84 | Previous automated 67 | Revised automated 78 |
| --- | --- | --- | --- |
| First software test | Native QuickBooks bill upload | Native-first, click path missing | Native-first, All apps → Expenses & Bills → Bills written |
| Specialist order | Dext then AutoEntry | Unordered | AutoEntry then Dext |
| Hubdoc | Held for automatic publish | Absent | Held for automatic publish |
| AutoEntry 80 header-only credits | Silver | Bronze and Silver listed | Silver |
| AutoEntry 160 two-credit bills | Gold | Listed Gold, sized above both shown tiers | Gold |
| Simple Start | Official unpaid-bill blocks | Excerpts said no exclusion | Official AutoEntry and Dext blocks, plan unknown |
| Labor finance | $270 / $280.80 / $14,040 | Same | Same |
| Capacity vs cash | Capacity, not cash | Capacity, not cash | Capacity, not cash |
| Purchase | Not authorized | Not authorized | Not authorized |
| Decision diagram | Present | Absent | Absent |
| Hubdoc $12 on customer-facing pages | Present | Absent | Cited as URLs; dollar amount omitted |
| Toolkit | Usable implementation assets | JSON dumps and generic questionnaires | Path and restrictions added; JSON dumps remain |

The 17-point gap from 84 to 67 is analyzed in `docs/assessment/PHASE_6T1_QUALITY_GAP.md`. The revised packet closes the calculation, restriction, retrieval, ranking, and native-path failures. It does not close the remaining presentation, toolkit, and customer-facing commercial-completeness gap to 84.

Generalization to Northline and Fieldnote is not recommended.
