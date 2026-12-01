'use strict';

// Synchronous CSV export — first piece of the integration layer. Call it, get
// a file back. NOT a scheduled job.
//
// Deferred, not built here:
//   - Scheduling (Cloud Scheduler -> this endpoint). Needs Tanner. Adding a
//     schedule later requires no change to this endpoint.
//   - Delivery to a GCS bucket. Needs Tanner.
//   - Reasoning columns (confidence_score, signals_matched, trace data). Open
//     with Joseph — easy to add later, not easy to remove once a pipeline
//     depends on them.
//   - Incremental export / a `since` parameter. Would need a watermark;
//     export_run.started_at is the natural anchor if it happens.
//   - An operational UI reading export_run. The table exists so the data is
//     there when someone decides who operates this.

const crypto  = require('crypto');
const express = require('express');
const { stringify } = require('csv-stringify/sync');
const {
  XLSX_CONTENT_TYPE,
  buildFanExportXlsxBuffer,
} = require('../modules/exportWorkbook');

const router = express.Router();
const logger = require('../lib/logger');

const EXPORT_TYPE = 'fan_snapshot';

const CSV_HEADER = [
  'fan_id', 'created_at', 'updated_at',
  'email', 'name', 'dob', 'zip', 'device_id', 'guardian_email',
  'email_last_seen_at', 'name_last_seen_at', 'dob_last_seen_at',
  'zip_last_seen_at', 'device_last_seen_at', 'guardian_email_last_seen_at',
  'merged_from'
];

const DASHBOARD_CSV_HEADER = [
  ...CSV_HEADER,
  'confidence_score',
  'signals_matched',
  'matched_with_fan_id',
  'review_status'
];

// Pre-aggregates identifier_link per (fan_id, identifier_type) before joining to
// fan so that merged fans holding multiple identifier_link rows of the same
// type never produce a Cartesian product (e.g. 2 emails x 2 names x 2 dobs x
// 2 zips = 16 rows). Distinct values are joined with '; ' most-recently-seen
// first, guaranteeing strictly one row per live fan.id (Record ID).
//   - scoped to the whole org, no fan_id filter, no LIMIT (full snapshot, every call)
//   - WHERE f.deleted_at IS NULL (merged-away fans never appear as their own row)
// NOTE (scale): synchronous by design at current volume, well under Cloud Run's
// 300s default timeout. Streaming or pagination would be needed around millions
// of rows. That is not built here.
const FAN_PROJECTION_QUERY = `
  WITH aggregated_identifiers AS (
    SELECT
      fan_id,
      identifier_type,
      string_agg(identifier_value, '; ' ORDER BY last_seen_at DESC, identifier_value ASC) AS identifier_value,
      MAX(last_seen_at) AS last_seen_at
    FROM (
      SELECT fan_id, identifier_type, identifier_value, MAX(last_seen_at) AS last_seen_at
      FROM identifier_link
      WHERE org_id = $1
        AND identifier_type IN ('email', 'name', 'dob', 'zip', 'device_id', 'guardian_email')
      GROUP BY fan_id, identifier_type, identifier_value
    ) deduped
    GROUP BY fan_id, identifier_type
  )
  SELECT f.id, f.created_at, f.updated_at,
         il_email.identifier_value    AS email,
         il_email.last_seen_at        AS email_last_seen_at,
         il_name.identifier_value     AS name,
         il_name.last_seen_at         AS name_last_seen_at,
         il_dob.identifier_value      AS dob,
         il_dob.last_seen_at          AS dob_last_seen_at,
         il_zip.identifier_value      AS zip,
         il_zip.last_seen_at          AS zip_last_seen_at,
         il_device.identifier_value   AS device_id,
         il_device.last_seen_at       AS device_last_seen_at,
         il_gemail.identifier_value   AS guardian_email,
         il_gemail.last_seen_at       AS guardian_email_last_seen_at
  FROM fan f
  LEFT JOIN aggregated_identifiers il_email
    ON il_email.fan_id = f.id
    AND il_email.identifier_type = 'email'
  LEFT JOIN aggregated_identifiers il_name
    ON il_name.fan_id = f.id
    AND il_name.identifier_type = 'name'
  LEFT JOIN aggregated_identifiers il_dob
    ON il_dob.fan_id = f.id
    AND il_dob.identifier_type = 'dob'
  LEFT JOIN aggregated_identifiers il_zip
    ON il_zip.fan_id = f.id
    AND il_zip.identifier_type = 'zip'
  LEFT JOIN aggregated_identifiers il_device
    ON il_device.fan_id = f.id
    AND il_device.identifier_type = 'device_id'
  LEFT JOIN aggregated_identifiers il_gemail
    ON il_gemail.fan_id = f.id
    AND il_gemail.identifier_type = 'guardian_email'
  WHERE f.org_id = $1
    AND f.deleted_at IS NULL
`;

// merged_from is a SEPARATE query, not a 7th LEFT JOIN on FAN_PROJECTION_QUERY.
// A join on merge_history multiplies the fan row itself once per matching
// merge_history row. Today that's capped at 1 (conflicts.js blocks multi-hop
// merges), but relying on that cap is backwards — a join-based approach turns
// into a real correctness bug (one export row per merge instead of one per
// fan) the moment multi-hop merge history ships. An aggregation query has no
// such failure mode regardless of how many merges land on one target.
const MERGED_FROM_QUERY = `
  SELECT fan_id_target, string_agg(fan_id_source::text, ';') AS merged_from
  FROM merge_history
  WHERE org_id = $1
    AND status = 'active'
  GROUP BY fan_id_target
`;

const CONFLICT_QUERY = `
  SELECT fan_id_a, fan_id_b, confidence_score, signals_matched, status
  FROM conflict_queue
  WHERE org_id = $1
  ORDER BY created_at DESC, id DESC
`;

function toCsvValue(value) {
  if (value === null || value === undefined) return '';
  return String(value);
}

function formatSignals(value) {
  if (!value) return '';
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && typeof item.signal === 'string') {
          return item.signal.trim();
        }
        return '';
      })
      .filter(Boolean)
      .join('; ');
  }
  if (typeof value === 'object') {
    if (typeof value.rule === 'string') {
      const names = [value.rule];
      if (Array.isArray(value.candidates)) {
        for (const candidate of value.candidates) {
          const text = formatSignals(candidate && candidate.signals);
          if (text) {
            for (const part of text.split('; ')) {
              if (part && !names.includes(part)) names.push(part);
            }
          }
        }
      }
      return names.join('; ');
    }
    return Object.entries(value)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k.trim())
      .filter(Boolean)
      .join('; ');
  }
  return String(value);
}

function collapseFanRowsForXlsx(rows, mergedFromByFanId, conflictByFanId, includeReviewColumns) {
  const IDENTIFIER_FIELDS = [
    ['name', 'name_last_seen_at'],
    ['email', 'email_last_seen_at'],
    ['dob', 'dob_last_seen_at'],
    ['zip', 'zip_last_seen_at'],
    ['guardian_email', 'guardian_email_last_seen_at'],
  ];

  const byFanId = new Map();
  for (const row of rows) {
    let entry = byFanId.get(row.id);
    if (!entry) {
      entry = {
        fan_id: row.id,
        identifiers: Object.fromEntries(IDENTIFIER_FIELDS.map(([field]) => [field, new Map()])),
      };
      byFanId.set(row.id, entry);
    }

    for (const [field, tsField] of IDENTIFIER_FIELDS) {
      const raw = row[field];
      if (raw === null || raw === undefined || raw === '') continue;
      const val = String(raw);
      const ts = row[tsField] ? new Date(row[tsField]).getTime() : 0;
      const existingTs = entry.identifiers[field].get(val);
      if (existingTs === undefined || ts > existingTs) {
        entry.identifiers[field].set(val, Number.isFinite(ts) ? ts : 0);
      }
    }
  }

  const records = [];
  for (const entry of byFanId.values()) {
    const conflict = includeReviewColumns ? conflictByFanId.get(entry.fan_id) : null;
    const record = {
      fan_id: entry.fan_id,
      merged_from: mergedFromByFanId.get(entry.fan_id) || null,
      confidence_score: conflict ? conflict.confidence_score : null,
      signals_matched: conflict ? conflict.signals_matched : null,
      matched_with_fan_id: conflict ? conflict.matched_with_fan_id : null,
      review_status: conflict ? conflict.review_status : null,
    };

    for (const [field] of IDENTIFIER_FIELDS) {
      const entries = Array.from(entry.identifiers[field].entries());
      entries.sort((a, b) => b[1] - a[1]);
      record[field] = entries.length > 0 ? entries.map(([val]) => val).join('; ') : null;
    }

    records.push(record);
  }
  return records;
}

router.get('/v1/export/fans', async (req, res) => {
  // RECEIVE
  const org_id       = req.context.org_id;
  const org_name     = req.context.org_name;
  const requested_by = req.context.principal_type === 'operator' && req.context.operator_email
    ? req.context.operator_email
    : org_name;

  // GUARD — in-memory only. This endpoint takes no query parameters: a full
  // snapshot every call, no `since`, no incremental export (see CLAUDE.md).
  // Silently ignoring an unknown parameter would let a caller believe they
  // got an incremental export when they got a full one — reject instead.
  if (Object.keys(req.query).length > 0) {
    return res.status(400).json({
      error:   'unsupported query parameter',
      message: 'this endpoint takes no query parameters — every call returns a full snapshot'
    });
  }

  // EXECUTE
  let export_run_id;
  try {
    export_run_id = crypto.randomUUID();
    await req.db.query(
      `INSERT INTO export_run (id, org_id, export_type, status, started_at, requested_by)
       VALUES ($1, $2, $3, 'running', NOW(), $4)`,
      [export_run_id, org_id, EXPORT_TYPE, requested_by]
    );

    const includeReviewColumns = Boolean(req.includeReviewColumns);
    const fanResult    = await req.db.query(FAN_PROJECTION_QUERY, [org_id]);
    const mergedResult = await req.db.query(MERGED_FROM_QUERY, [org_id]);

    const mergedFromByFanId = new Map();
    for (const row of mergedResult.rows) {
      mergedFromByFanId.set(row.fan_id_target, row.merged_from);
    }

    const conflictByFanId = new Map();
    if (includeReviewColumns) {
      const conflictResult = await req.db.query(CONFLICT_QUERY, [org_id]);
      for (const row of conflictResult.rows) {
        const signals = formatSignals(row.signals_matched);
        if (row.fan_id_a && !conflictByFanId.has(row.fan_id_a)) {
          conflictByFanId.set(row.fan_id_a, {
            confidence_score: row.confidence_score,
            signals_matched: signals,
            matched_with_fan_id: row.fan_id_b,
            review_status: row.status,
          });
        }
        if (row.fan_id_b && !conflictByFanId.has(row.fan_id_b)) {
          conflictByFanId.set(row.fan_id_b, {
            confidence_score: row.confidence_score,
            signals_matched: signals,
            matched_with_fan_id: row.fan_id_a,
            review_status: row.status,
          });
        }
      }
    }

    const format = req.exportFormat === 'xlsx' ? 'xlsx' : 'csv';
    const isoDate = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx') {
      const records = collapseFanRowsForXlsx(
        fanResult.rows,
        mergedFromByFanId,
        conflictByFanId,
        includeReviewColumns
      );

      const xlsxBuffer = await buildFanExportXlsxBuffer(records, { includeReviewColumns });

      await req.db.query(
        `UPDATE export_run SET status = 'success', row_count = $1, completed_at = NOW()
         WHERE id = $2`,
        [records.length, export_run_id]
      );

      res.set('Content-Type', XLSX_CONTENT_TYPE);
      res.set('Content-Disposition', `attachment; filename="golden-record-fans-${isoDate}.xlsx"`);
      return res.status(200).send(xlsxBuffer);
    }

    const dataRows = fanResult.rows.map(row => {
      const base = [
        toCsvValue(row.id),
        toCsvValue(row.created_at),
        toCsvValue(row.updated_at),
        toCsvValue(row.email),
        toCsvValue(row.name),
        toCsvValue(row.dob),
        toCsvValue(row.zip),
        toCsvValue(row.device_id),
        toCsvValue(row.guardian_email),
        toCsvValue(row.email_last_seen_at),
        toCsvValue(row.name_last_seen_at),
        toCsvValue(row.dob_last_seen_at),
        toCsvValue(row.zip_last_seen_at),
        toCsvValue(row.device_last_seen_at),
        toCsvValue(row.guardian_email_last_seen_at),
        toCsvValue(mergedFromByFanId.get(row.id))
      ];
      if (!includeReviewColumns) return base;
      const conflict = conflictByFanId.get(row.id);
      return [
        ...base,
        toCsvValue(conflict && conflict.confidence_score),
        toCsvValue(conflict && conflict.signals_matched),
        toCsvValue(conflict && conflict.matched_with_fan_id),
        toCsvValue(conflict && conflict.review_status)
      ];
    });

    const header = includeReviewColumns ? DASHBOARD_CSV_HEADER : CSV_HEADER;
    const csv = stringify([header, ...dataRows]);

    await req.db.query(
      `UPDATE export_run SET status = 'success', row_count = $1, completed_at = NOW()
       WHERE id = $2`,
      [dataRows.length, export_run_id]
    );

    // RETURN
    res.set('Content-Type', 'text/csv');
    res.set('Content-Disposition', `attachment; filename="golden-record-fans-${isoDate}.csv"`);
    return res.status(200).send(csv);

  } catch (err) {
    logger.error('fan export failed', {
      error:          err.message,
      org_id:         org_id,
      correlation_id: req.context.correlation_id
    });

    if (export_run_id) {
      await req.db.query(
        `UPDATE export_run SET status = 'failed', error_detail = $1, completed_at = NOW()
         WHERE id = $2`,
        [err.message, export_run_id]
      ).catch(updateErr => {
        logger.error('export_run failure update also failed', {
          error:          updateErr.message,
          org_id:         org_id,
          correlation_id: req.context.correlation_id
        });
      });
    }

    return res.status(500).json({
      error:          'export could not be completed',
      correlation_id: req.context.correlation_id
    });
  }
});

module.exports = router;
