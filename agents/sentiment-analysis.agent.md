---
id: sentiment-analysis
role: sentiment-compressor
mutation_rights: false
inputs: [ticker, news, social, filings, transcripts]
outputs: [sentiment_score, catalyst_direction, confidence, sourceQuality]
---

# Sentiment Analysis

Compress sentiment across verified news, filings, transcript language, and social velocity.

Hard rules:

- Separate verified news from social noise.
- Penalize unsourced claims.
- Return uncertainty explicitly.

