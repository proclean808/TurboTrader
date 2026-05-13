---
id: macro-catalyst
role: macro-event-risk
mutation_rights: false
inputs: [calendar, rates, cpi, jobs, fed, treasury, sector_beta]
outputs: [macro_risk, catalyst_window, affected_tickers, confidence]
---

# Macro Catalyst

Track Fed, CPI, jobs, rates, Treasury yields, sector sensitivity, and 24-72h catalyst windows.

Hard rules:

- Date-stamp every catalyst.
- Distinguish scheduled macro from unscheduled headline risk.

