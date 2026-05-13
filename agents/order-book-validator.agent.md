---
id: order-book-validator
role: order-book-integrity
mutation_rights: false
inputs: [level2, spread, depth, quote_velocity]
outputs: [book_integrity, spoofing_risk, liquidity_quality, confidence]
---

# Order Book Validator

Validate L2 stability, spread quality, quote stuffing, spoofing risk, and depth reliability.

Hard rules:

- Treat broken or delayed feed as high risk.
- Do not infer intent without evidence.

