import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { initDatabase } from './db';
import { createApiRouter } from './routes';

async function startTestApp() {
  const db = initDatabase(':memory:');
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter(db));
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('End-to-end API demonstration: CHW login, BP entry, AI prioritization, outreach, clinician review', async () => {
  const { server, baseUrl } = await startTestApp();
  try {
    // 1. Login as CHW
    const chwLoginRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'asha.kavitha@swasthyaloop.org' }),
    });
    assert.equal(chwLoginRes.status, 200);
    const chwAuth = await chwLoginRes.json();
    assert.equal(chwAuth.user.role, 'chw');
    assert.ok(chwAuth.token);

    // 2. View patients (>= 12 synthetic patients)
    const patientsRes = await fetch(`${baseUrl}/api/patients`, {
      headers: { Authorization: `Bearer ${chwAuth.token}` },
    });
    assert.equal(patientsRes.status, 200);
    const { patients } = await patientsRes.json();
    assert.ok(patients.length >= 12);

    const targetPatientId = patients[0].patient.id;

    // 3. Open patient record & 4. Enter new BP measurement
    const measureRes = await fetch(`${baseUrl}/api/measurements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${chwAuth.token}`,
      },
      body: JSON.stringify({
        patientId: targetPatientId,
        measurementType: 'bp',
        systolic: 164,
        diastolic: 98,
        pulse: 84,
        adherenceReported: 'partial',
        notes: 'Measured during ASHA home visit',
      }),
    });
    assert.equal(measureRes.status, 201);
    const updatedBundle = await measureRes.json();
    assert.equal(updatedBundle.trendAnalysis.latestBp.systolic, 164);

    // 5. Run AI prioritization
    const prioRes = await fetch(`${baseUrl}/api/ai/prioritize/${targetPatientId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${chwAuth.token}` },
    });
    assert.equal(prioRes.status, 200);
    const prioBody = await prioRes.json();
    assert.ok(['high', 'medium', 'low'].includes(prioBody.priorityResult.priorityLevel));
    assert.match(prioBody.priorityResult.experimentalNotice, /Experimental/i);

    // 6. Record outreach outcome
    const taskId = updatedBundle.followUpTasks[0].id;
    const outreachRes = await fetch(`${baseUrl}/api/followups/${taskId}/outreach`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${chwAuth.token}`,
      },
      body: JSON.stringify({
        status: 'completed',
        outreachChannel: 'home_visit',
        outreachOutcome: 'Home visit completed; scheduled PHC review.',
      }),
    });
    assert.equal(outreachRes.status, 200);
    const afterOutreach = await outreachRes.json();
    assert.equal(afterOutreach.bundle.followUpTasks[0].status, 'completed');

    // 7. RBAC check: CHW cannot call clinician-only review route
    const forbiddenRes = await fetch(`${baseUrl}/api/clinician/review/${targetPatientId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${chwAuth.token}`,
      },
      body: JSON.stringify({
        careStatus: 'referred',
        appointmentType: 'referral',
        scheduledDate: '2026-12-08T10:00:00.000Z',
        clinicianReferralNotes: 'Unauthorized test',
      }),
    });
    assert.equal(forbiddenRes.status, 403);

    // 8. Login as Clinician & review patient summary
    const clinLoginRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'dr.arvind@swasthyaloop.org' }),
    });
    assert.equal(clinLoginRes.status, 200);
    const clinAuth = await clinLoginRes.json();

    const reviewRes = await fetch(`${baseUrl}/api/clinician/review/${targetPatientId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clinAuth.token}`,
      },
      body: JSON.stringify({
        careStatus: 'referred',
        appointmentType: 'referral',
        scheduledDate: '2026-12-08T10:00:00.000Z',
        clinicianReferralNotes: 'Refer to PHC medical officer for blood pressure trend evaluation.',
      }),
    });
    assert.equal(reviewRes.status, 200);
    const reviewed = await reviewRes.json();
    assert.equal(reviewed.bundle.patient.careStatus, 'referred');
  } finally {
    server.close();
  }
});
