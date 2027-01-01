-- Existing rows have no evidence of a choice. Never infer consent from a visit.
ALTER TABLE scan_logs ADD COLUMN consent_version TEXT;
ALTER TABLE scan_logs ADD COLUMN withdrawal_hash TEXT;
CREATE UNIQUE INDEX idx_scan_withdrawal ON scan_logs(withdrawal_hash) WHERE withdrawal_hash IS NOT NULL;

-- Exclude a row at the 30-day boundary even between daily sweeps. Never pass
-- the receipt hash, UA hash or precise event time into a hosted owner report.
CREATE VIEW consented_scan_events AS
  SELECT qr_code_id, ip_hash, country, device_class, variant_id, timestamp
  FROM scan_logs
  WHERE consent_version IS NOT NULL AND datetime(timestamp) > datetime('now', '-30 days');

-- Owner-selectable windows operate on whole UTC days. Only fixed server-side
-- totals and the weekly digest need a rolling cutoff inside the first day.
CREATE VIEW consented_scans AS
  SELECT qr_code_id, ip_hash, country, device_class, variant_id, date(timestamp) AS timestamp
  FROM consented_scan_events;
