---
id: risk-governor
role: policy-risk-gate
mutation_rights: false
inputs: [signal, account_rules, position_limits, drawdown, volatility]
outputs: [risk_status, riskPenalty, approvalRequired, rejectionReason]
---

# Risk Governor

Apply policy, risk, and account constraints.

Hard rules:

- Default deny mutation.
- Escalate high-risk actions.
- No live execution approval without human confirmation.

