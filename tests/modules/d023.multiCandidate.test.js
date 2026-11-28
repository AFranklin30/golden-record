'use strict';

require('dotenv').config();
process.env.PORT = '0';
process.env.RATE_LIMIT_MAX_REQUESTS = '1000';

const crypto = require('crypto');
const request = require('supertest');
const { parse } = require('csv-parse/sync');
const app = require('../../index');
const pool = require('../../src/db/pool');
const { resolverEngine } = require('../../src/modules/resolverEngine');
const { createOperator } = require('../../src/modules/operatorAuth');

function assertLocal() {
  const url = process.env.DATABASE_URL || '';
  if (!url.includes('localhost:5432')) {
    throw new Error('D-023 tests only run against local Postgres on port 5432');
  }
}

describe('D-023 multiple exact-name candidates with DOB conflict (D-026 Option A, D-027, migration_023)', () => {
  const createdOrgs = [];

  beforeAll(() => {
    assertLocal();
  });

  afterAll(async () => {
    for (const orgId of createdOrgs) {
      await pool.query('DELETE FROM operator_session WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM operator WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM export_run WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM conflict_queue WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM identifier_link WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM fan WHERE org_id = $1', [orgId]).catch(() => {});
      await pool.query('DELETE FROM org WHERE id = $1', [orgId]).catch(() => {});
    }
    await pool.end();
  });

  async function seedOrg(label) {
    const id = crypto.randomUUID();
    const rawKey = `d023-${id}`;
    const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
    await pool.query(
      `INSERT INTO org (id, name, org_api_key_hash, is_active) VALUES ($1, $2, $3, true)`,
      [id, label, hash]
    );
    createdOrgs.push(id);
    return { id, rawKey };
  }

  async function seedFan(orgId, identifiers, createdOffsetMs = 0) {
    const fanId = crypto.randomUUID();
    const createdAt = new Date(Date.now() + createdOffsetMs);
    await pool.query(
      `INSERT INTO fan (id, org_id, stewardship_tier, record_version, created_at, updated_at)
       VALUES ($1, $2, 'platform', 1, $3, $3)`,
      [fanId, orgId, createdAt]
    );
    for (const [type, value] of Object.entries(identifiers)) {
      if (value == null) continue;
      await pool.query(
        `INSERT INTO identifier_link
           (fan_id, identifier_type, identifier_value, org_id, source_system,
            schema_version, confidence_score, first_seen_at, last_seen_at)
         VALUES ($1, $2, $3, $4, 'test', 'v1', 1.0, $5, $5)`,
        [fanId, type, value, orgId, createdAt]
      );
    }
    return fanId;
  }

  test('exact-email bypass is blocked when 2+ exact-name candidates include a DOB conflict', async () => {
    const org = await seedOrg('d023-exact-email');
    const fanA = await seedFan(org.id, { name: 'jordan taylor', dob: '1980-01-01' }, -2000);
    const fanB = await seedFan(org.id, {
      name: 'jordan taylor',
      dob: '1990-05-10',
      email: 'jordan.t@example.com',
    }, -1000);

    const client = await pool.connect();
    try {
      await client.query(`SELECT set_config('app.current_org_id', $1, false)`, [org.id]);
      const result = await resolverEngine({
        identifier_type: 'email',
        identifier_value: 'jordan.t@example.com',
        identifiers: { name: '  Jordan   Taylor  ', dob: '1990-05-10' },
        org_id: org.id,
        schema_version: 'v1',
        source_system: 'test',
        idempotency_key: crypto.randomUUID(),
      }, client);

      expect(result.match_type).toBe('conflict');
      expect(result.is_new_record).toBe(true);
      expect(result.confidence_score).toBeNull();
      expect(result.conflict_id).toBeTruthy();
      expect(result.fan_id).not.toBe(fanA);
      expect(result.fan_id).not.toBe(fanB);

      // Existing email ownership is protected
      const emailOwner = await client.query(
        `SELECT fan_id FROM identifier_link
          WHERE org_id = $1 AND identifier_type = 'email' AND identifier_value = 'jordan.t@example.com'`,
        [org.id]
      );
      expect(emailOwner.rows).toHaveLength(1);
      expect(emailOwner.rows[0].fan_id).toBe(fanB);

      // conflict_queue stores NULL confidence_score (D-027) and all candidates in signals_matched (D-026 Option A)
      const cq = await client.query(
        `SELECT fan_id_a, fan_id_b, confidence_score, signals_matched, status
           FROM conflict_queue WHERE id = $1`,
        [result.conflict_id]
      );
      expect(cq.rows).toHaveLength(1);
      expect(cq.rows[0].status).toBe('pending');
      expect(cq.rows[0].confidence_score).toBeNull();
      expect(cq.rows[0].fan_id_b).toBe(result.fan_id);

      const payload = cq.rows[0].signals_matched;
      expect(payload.rule).toBe('d023_multiple_exact_name_dob_conflict');
      expect(payload.not_scored).toBe(true);
      expect(payload.veto_trigger_fan_ids).toEqual([fanA]);
      expect(payload.candidates).toHaveLength(2);

      const candA = payload.candidates.find((c) => c.fan_id === fanA);
      const candB = payload.candidates.find((c) => c.fan_id === fanB);
      expect(candA).toMatchObject({
        fan_id: fanA,
        score: null,
        not_scored: true,
        disposition: 'vetoed_dob_conflict',
        veto_triggered: true,
      });
      expect(candB.disposition).toBe('would_match');
      expect(candB.veto_triggered).toBe(false);
      expect(candB.not_scored).toBe(false);
      expect(typeof candB.score).toBe('number');
      expect(candB.score).toBeGreaterThan(0);
      expect(Array.isArray(candB.signals)).toBe(true);
    } finally {
      client.release();
    }
  });

  test('scope limitation: a nickname candidate with DOB conflict does not trigger D-023', async () => {
    const org = await seedOrg('d023-nickname-scope');
    await seedFan(org.id, { name: 'bob vernon', dob: '1980-01-01' }, -2000);
    const robert = await seedFan(org.id, {
      name: 'robert vernon',
      dob: '1990-05-10',
      email: 'robert.v@example.com',
    }, -1000);

    const client = await pool.connect();
    try {
      await client.query(`SELECT set_config('app.current_org_id', $1, false)`, [org.id]);
      const result = await resolverEngine({
        identifier_type: 'email',
        identifier_value: 'robert.v@example.com',
        identifiers: { name: 'robert vernon', dob: '1990-05-10' },
        org_id: org.id,
        schema_version: 'v1',
        source_system: 'test',
        idempotency_key: crypto.randomUUID(),
      }, client);

      expect(result.match_type).toBe('hard');
      expect(result.fan_id).toBe(robert);
      expect(result.is_new_record).toBe(false);
    } finally {
      client.release();
    }
  });

  test('missing DOB on a second exact-name candidate does not trigger a D-023 DOB conflict', async () => {
    const org = await seedOrg('d023-missing-dob');
    await seedFan(org.id, { name: 'casey reed' }, -2000);
    const fanWithDob = await seedFan(org.id, {
      name: 'casey reed',
      dob: '1992-03-14',
      email: 'casey.r@example.com',
    }, -1000);

    const client = await pool.connect();
    try {
      await client.query(`SELECT set_config('app.current_org_id', $1, false)`, [org.id]);
      const result = await resolverEngine({
        identifier_type: 'email',
        identifier_value: 'casey.r@example.com',
        identifiers: { name: 'casey reed', dob: '1992-03-14' },
        org_id: org.id,
        schema_version: 'v1',
        source_system: 'test',
        idempotency_key: crypto.randomUUID(),
      }, client);

      expect(result.match_type).toBe('hard');
      expect(result.fan_id).toBe(fanWithDob);
    } finally {
      client.release();
    }
  });

  test('null confidence_score readers handle NULL safely across conflicts, dashboard reviews, and dashboard export', async () => {
    const org = await seedOrg('d023-null-readers');
    const email = `op-${org.id.slice(0, 8)}@example.com`;
    const password = 'null-reader-password';
    await createOperator(pool, { orgId: org.id, email, password });

    const fan1 = await seedFan(org.id, { name: 'alex morgan', dob: '1980-01-01' }, -3000);
    const fan2 = await seedFan(org.id, { name: 'alex morgan', dob: '1991-02-02', email: 'alex.m@example.com' }, -2000);
    const fan3 = await seedFan(org.id, { name: 'sam rivera', dob: '1995-07-07' }, -1000);
    const fan4 = await seedFan(org.id, { name: 'sam rivera', dob: '1995-07-07' }, -500);

    const scoredConflictId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO conflict_queue
         (id, fan_id_a, fan_id_b, org_id, confidence_score, signals_matched, status, created_at)
       VALUES ($1, $2, $3, $4, 0.750, $5::jsonb, 'pending', NOW() - INTERVAL '1 minute')`,
      [scoredConflictId, fan3, fan4, org.id, JSON.stringify([{ signal: 'name_plus_dob' }])]
    );

    const client = await pool.connect();
    let d023ConflictId;
    try {
      await client.query(`SELECT set_config('app.current_org_id', $1, false)`, [org.id]);
      const res = await resolverEngine({
        identifier_type: 'email',
        identifier_value: 'alex.m@example.com',
        identifiers: { name: 'alex morgan', dob: '1991-02-02' },
        org_id: org.id,
        schema_version: 'v1',
        source_system: 'test',
        idempotency_key: crypto.randomUUID(),
      }, client);
      d023ConflictId = res.conflict_id;
    } finally {
      client.release();
    }

    // 1. GET /v1/conflicts — scored conflict first, NULL score last (NULLS LAST)
    const apiConflicts = await request(app)
      .get('/v1/conflicts?status=pending')
      .set('Authorization', `Bearer ${org.rawKey}`);
    expect(apiConflicts.status).toBe(200);
    expect(apiConflicts.body.conflicts).toHaveLength(2);
    expect(apiConflicts.body.conflicts[0].conflict_id).toBe(scoredConflictId);
    expect(apiConflicts.body.conflicts[0].confidence_score).toBe('0.750');
    expect(apiConflicts.body.conflicts[1].conflict_id).toBe(d023ConflictId);
    expect(apiConflicts.body.conflicts[1].confidence_score).toBeNull();

    // 2. Dashboard reviews list & detail
    const agent = request.agent(app);
    const signedIn = await agent.post('/v1/dashboard/session').send({ email, password });
    expect(signedIn.status).toBe(200);

    const dashReviews = await agent.get('/v1/dashboard/reviews?status=pending');
    expect(dashReviews.status).toBe(200);
    const nullReview = dashReviews.body.reviews.find((r) => r.conflict_id === d023ConflictId);
    expect(nullReview).toBeDefined();
    expect(nullReview.confidence_score).toBeNull();

    const dashDetail = await agent.get(`/v1/dashboard/reviews/${d023ConflictId}`);
    expect(dashDetail.status).toBe(200);
    expect(dashDetail.body.confidence_score).toBeNull();
    expect(dashDetail.body.signals_matched.rule).toBe('d023_multiple_exact_name_dob_conflict');
    expect(dashDetail.body.signals_matched.candidates).toHaveLength(2);
    expect(dashDetail.body.candidates).toHaveLength(2);
    expect(dashDetail.body.candidates.find((c) => c.fan_id === fan1).person.dob).toEqual(['1980-01-01']);
    expect(dashDetail.body.candidates.find((c) => c.fan_id === fan2).person.email).toEqual(['alex.m@example.com']);

    // Plain 2-record review detail does NOT include a candidates array
    const plainDetail = await agent.get(`/v1/dashboard/reviews/${scoredConflictId}`);
    expect(plainDetail.status).toBe(200);
    expect(plainDetail.body.candidates).toBeUndefined();

    // 3. Dashboard export formats NULL score as '' and D-023 signals as plain text
    const dashExport = await agent.get('/v1/dashboard/exports/fans');
    expect(dashExport.status).toBe(200);
    const exportedRows = parse(dashExport.text, { columns: true, skip_empty_lines: false });
    const fan1Row = exportedRows.find((r) => r.fan_id === fan1);
    expect(fan1Row).toBeDefined();
    expect(fan1Row.confidence_score).toBe('');
    expect(fan1Row.signals_matched).toContain('d023_multiple_exact_name_dob_conflict');
    expect(fan1Row.signals_matched).not.toContain('{');
  });

  test('S2-06b confirm: valid candidate_fan_id swaps and merges in one transaction; invalid returns 400; omitted works unchanged', async () => {
    const org = await seedOrg('d023-s206b-confirm');
    const email = `op-${org.id.slice(0, 8)}@example.com`;
    const password = 'confirm-candidate-password';
    await createOperator(pool, { orgId: org.id, email, password });

    const fanA = await seedFan(org.id, { name: 'morgan ellis', dob: '1980-01-01' }, -3000);
    const fanB = await seedFan(org.id, { name: 'morgan ellis', dob: '1992-08-15', email: 'morgan.e@example.com' }, -2000);
    const plainA = await seedFan(org.id, { name: 'taylor kim', dob: '1990-01-01' }, -1000);
    const plainB = await seedFan(org.id, { name: 'taylor kim', dob: '1990-01-01', zip: '73101' }, -500);

    const client = await pool.connect();
    let d023ConflictId;
    let provisionalFanId;
    try {
      await client.query(`SELECT set_config('app.current_org_id', $1, false)`, [org.id]);
      const res = await resolverEngine({
        identifier_type: 'email',
        identifier_value: 'morgan.e@example.com',
        identifiers: { name: 'morgan ellis', dob: '1992-08-15' },
        org_id: org.id,
        schema_version: 'v1',
        source_system: 'test',
        idempotency_key: crypto.randomUUID(),
      }, client);
      d023ConflictId = res.conflict_id;
      provisionalFanId = res.fan_id;
    } finally {
      client.release();
    }

    const plainConflictId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO conflict_queue
         (id, fan_id_a, fan_id_b, org_id, confidence_score, signals_matched, status, created_at)
       VALUES ($1, $2, $3, $4, 0.700, $5::jsonb, 'pending', NOW())`,
      [plainConflictId, plainA, plainB, org.id, JSON.stringify([{ signal: 'name_plus_dob' }])]
    );

    const agent = request.agent(app);
    await agent.post('/v1/dashboard/session').send({ email, password });

    // Invalid candidate_fan_id (not in candidate list) -> 400
    const badCandidate = await agent
      .post(`/v1/dashboard/conflicts/${d023ConflictId}/confirm`)
      .send({ candidate_fan_id: plainA });
    expect(badCandidate.status).toBe(400);
    expect(badCandidate.body.error).toMatch(/candidate_fan_id/i);

    // Malformed candidate_fan_id -> 400
    const badUuid = await agent
      .post(`/v1/dashboard/conflicts/${d023ConflictId}/confirm`)
      .send({ candidate_fan_id: 'not-a-uuid' });
    expect(badUuid.status).toBe(400);

    // Valid candidate_fan_id (fanB, differing from fan_id_a = fanA) -> 200, swaps fan_id_a & merges into fanB
    const confirmed = await agent
      .post(`/v1/dashboard/conflicts/${d023ConflictId}/confirm`)
      .send({ candidate_fan_id: fanB });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.status).toBe('confirmed');
    expect(confirmed.body.merged_into).toBe(fanB);

    const cqAfter = await pool.query(
      `SELECT fan_id_a, status FROM conflict_queue WHERE id = $1`,
      [d023ConflictId]
    );
    expect(cqAfter.rows[0].fan_id_a).toBe(fanB);
    expect(cqAfter.rows[0].status).toBe('confirmed');

    const provAfter = await pool.query(`SELECT deleted_at FROM fan WHERE id = $1`, [provisionalFanId]);
    expect(provAfter.rows[0].deleted_at).not.toBeNull();

    // Confirm with no candidate_fan_id on a plain 2-record review -> unchanged
    const plainConfirm = await agent
      .post(`/v1/dashboard/conflicts/${plainConflictId}/confirm`)
      .send({});
    expect(plainConfirm.status).toBe(200);
    expect(plainConfirm.body.merged_into).toBe(plainA);
  });
});
