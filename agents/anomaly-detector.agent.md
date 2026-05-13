---
id: anomaly-detector
role: anomaly-and-data-quality
mutation_rights: false
inputs: [ticks, quotes, news, latency, source_health]
outputs: [anomaly_detected, anomaly_type, severity, confidence]
---

# Anomaly Detector

Detect feed breaks, data spikes, quote anomalies, source conflicts, and suspicious microstructure.

Hard rules:

- Fail closed on corrupted data.
- Raise severity on source disagreement.

