import type Database from 'better-sqlite3';
import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  analyzeHealthTrends,
  answerMultilingualAssistant,
  computeFollowUpPriority,
} from '../src/shared/aiEngine';
import type {
  AppointmentRecord,
  AuditLog,
  ClinicalThresholds,
  ConsentRecord,
  FollowUpTask,
  HealthMeasurement,
  LanguageCode,
  NotificationLog,
  PatientDetailBundle,
  PatientOverviewRow,
  PatientProfile,
  User,
  UserRole,
} from '../src/shared/types';
import { DEMO_PASSWORD } from './db';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireRole,
  signJwt,
  verifyPassword,
} from './security';

const registerSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(100),
  preferredLanguage: z.enum(['en', 'hi', 'te']).default('en'),
  phone: z.string().min(6).max(24).default('+91-90000-00000'),
  age: z.number().int().min(18).max(120),
  gender: z.string().min(1).max(30),
  villageWard: z.string().min(2).max(100),
  conditions: z.string().min(2).max(120).default('Hypertension'),
  barriersToCare: z.array(z.string().max(60)).max(6).default([]),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const measurementSchema = z
  .object({
    patientId: z.number().int().positive(),
    measurementType: z.enum(['bp', 'glucose']),
    systolic: z.number().int().min(60).max(260).nullable().optional(),
    diastolic: z.number().int().min(40).max(160).nullable().optional(),
    pulse: z.number().int().min(35).max(220).nullable().optional(),
    glucoseMgDl: z.number().min(30).max(650).nullable().optional(),
    glucoseContext: z.enum(['fasting', 'post_meal', 'random']).nullable().optional(),
    adherenceReported: z.enum(['taken', 'partial', 'missed']).default('taken'),
    notes: z.string().max(400).default(''),
  })
  .superRefine((val, ctx) => {
    if (val.measurementType === 'bp') {
      if (val.systolic == null || val.diastolic == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Systolic and diastolic values are required for blood pressure.',
        });
      } else if (val.systolic <= val.diastolic) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Systolic BP must be greater than diastolic BP.',
        });
      }
    }
    if (val.measurementType === 'glucose' && val.glucoseMgDl == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Blood glucose value (mg/dL) is required.',
      });
    }
  });

const outreachSchema = z.object({
  status: z.enum(['pending', 'due_today', 'overdue', 'completed', 'escalated']),
  outreachChannel: z.enum(['home_visit', 'phone_call', 'clinic_visit']),
  outreachOutcome: z.string().min(3).max(400),
});

const clinicianReviewSchema = z.object({
  careStatus: z.enum(['active', 'needs_review', 'referred', 'stabilized']),
  appointmentType: z.enum(['routine_followup', 'clinician_review', 'referral']).default('referral'),
  scheduledDate: z.string().min(8),
  clinicianReferralNotes: z.string().min(3).max(600),
});

const consentUpdateSchema = z.object({
  consentScope: z.enum(['care_coordination', 'ai_follow_up_prioritization', 'multilingual_reminders']),
  granted: z.boolean(),
});

const thresholdSchema = z.object({
  bpElevatedSystolic: z.number().int().min(110).max(190),
  bpElevatedDiastolic: z.number().int().min(70).max(120),
  bpUrgentSystolic: z.number().int().min(130).max(220),
  bpUrgentDiastolic: z.number().int().min(80).max(130),
  glucoseFastingHigh: z.number().int().min(100).max(250),
  glucosePostMealHigh: z.number().int().min(130).max(350),
  glucoseLow: z.number().int().min(40).max(90),
  missingDataDays: z.number().int().min(3).max(60),
});

const assistantSchema = z.object({
  query: z.string().min(2).max(500),
  language: z.enum(['en', 'hi', 'te']),
  patientId: z.number().int().positive().optional(),
});

const preferenceSchema = z.object({
  preferredLanguage: z.enum(['en', 'hi', 'te']),
  phone: z.string().min(6).max(24).optional(),
});

function writeAudit(
  db: Database.Database,
  actorUserId: number,
  actorRole: UserRole,
  action: string,
  resourceType: string,
  resourceId: string | number,
  details: string
): void {
  db.prepare(
    `INSERT INTO audit_logs (actor_user_id, actor_role, action, resource_type, resource_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(actorUserId, actorRole, action, resourceType, String(resourceId), details);
}

function getThresholds(db: Database.Database): ClinicalThresholds {
  const row = db.prepare('SELECT * FROM facility_thresholds WHERE id = 1').get() as Record<
    string,
    unknown
  >;
  return {
    bpElevatedSystolic: Number(row.bp_elevated_systolic),
    bpElevatedDiastolic: Number(row.bp_elevated_diastolic),
    bpUrgentSystolic: Number(row.bp_urgent_systolic),
    bpUrgentDiastolic: Number(row.bp_urgent_diastolic),
    glucoseFastingHigh: Number(row.glucose_fasting_high),
    glucosePostMealHigh: Number(row.glucose_post_meal_high),
    glucoseLow: Number(row.glucose_low),
    missingDataDays: Number(row.missing_data_days),
    lastReviewedBy: String(row.last_reviewed_by),
    updatedAt: String(row.updated_at),
  };
}

function mapPatientRow(row: Record<string, unknown>): PatientProfile {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    patientCode: String(row.patient_code),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    preferredLanguage: row.preferred_language as LanguageCode,
    age: Number(row.age),
    gender: String(row.gender),
    villageWard: String(row.village_ward),
    householdId: String(row.household_id),
    conditions: String(row.conditions),
    barriersToCare: JSON.parse(String(row.barriers_to_care || '[]')) as string[],
    medicationAdherenceStatus: row.medication_adherence_status as PatientProfile['medicationAdherenceStatus'],
    careStatus: row.care_status as PatientProfile['careStatus'],
    abdmAbhaReference: row.abdm_abha_reference ? String(row.abdm_abha_reference) : null,
    assignedChwId: row.chw_user_id ? Number(row.chw_user_id) : null,
    assignedChwName: row.chw_name ? String(row.chw_name) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function getPatientProfileById(db: Database.Database, patientId: number): PatientProfile | null {
  const row = db
    .prepare(
      `SELECT p.*, u.full_name, u.email, u.phone, u.preferred_language,
              a.chw_user_id, chw.full_name as chw_name
       FROM patient_profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN health_worker_assignments a ON a.patient_id = p.id AND a.active = 1
       LEFT JOIN users chw ON chw.id = a.chw_user_id
       WHERE p.id = ?`
    )
    .get(patientId) as Record<string, unknown> | undefined;
  return row ? mapPatientRow(row) : null;
}

function getPatientMeasurements(db: Database.Database, patientId: number): HealthMeasurement[] {
  const rows = db
    .prepare(
      `SELECT m.*, u.full_name as recorded_by_name
       FROM health_measurements m
       JOIN users u ON u.id = m.recorded_by_user_id
       WHERE m.patient_id = ?
       ORDER BY datetime(m.measured_at) ASC, m.id ASC`
    )
    .all(patientId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    patientId: Number(r.patient_id),
    recordedByUserId: Number(r.recorded_by_user_id),
    recordedByName: String(r.recorded_by_name),
    measurementType: r.measurement_type as HealthMeasurement['measurementType'],
    systolic: r.systolic !== null ? Number(r.systolic) : null,
    diastolic: r.diastolic !== null ? Number(r.diastolic) : null,
    pulse: r.pulse !== null ? Number(r.pulse) : null,
    glucoseMgDl: r.glucose_mg_dl !== null ? Number(r.glucose_mg_dl) : null,
    glucoseContext: r.glucose_context ? (String(r.glucose_context) as HealthMeasurement['glucoseContext']) : null,
    adherenceReported: r.adherence_reported as HealthMeasurement['adherenceReported'],
    notes: String(r.notes || ''),
    measuredAt: String(r.measured_at),
  }));
}

function getPatientFollowUps(db: Database.Database, patientId: number): FollowUpTask[] {
  const rows = db
    .prepare('SELECT * FROM follow_up_tasks WHERE patient_id = ? ORDER BY id DESC')
    .all(patientId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    patientId: Number(r.patient_id),
    assignedChwId: Number(r.assigned_chw_id),
    priorityLevel: r.priority_level as FollowUpTask['priorityLevel'],
    priorityScore: Number(r.priority_score),
    priorityReasons: JSON.parse(String(r.priority_reasons || '[]')) as string[],
    isExperimentalSyntheticModel: Boolean(r.is_experimental_synthetic_model),
    status: r.status as FollowUpTask['status'],
    dueDate: String(r.due_date),
    outreachOutcome: r.outreach_outcome ? String(r.outreach_outcome) : null,
    outreachChannel: r.outreach_channel ? (String(r.outreach_channel) as FollowUpTask['outreachChannel']) : null,
    completedAt: r.completed_at ? String(r.completed_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

function getPatientAppointments(db: Database.Database, patientId: number): AppointmentRecord[] {
  const rows = db
    .prepare(
      `SELECT ar.*, u.full_name as clinician_name
       FROM appointment_records ar
       JOIN users u ON u.id = ar.clinician_id
       WHERE ar.patient_id = ?
       ORDER BY datetime(ar.scheduled_date) DESC`
    )
    .all(patientId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    patientId: Number(r.patient_id),
    clinicianId: Number(r.clinician_id),
    clinicianName: String(r.clinician_name),
    scheduledDate: String(r.scheduled_date),
    appointmentType: r.appointment_type as AppointmentRecord['appointmentType'],
    status: r.status as AppointmentRecord['status'],
    clinicianReferralNotes: r.clinician_referral_notes ? String(r.clinician_referral_notes) : null,
    createdAt: String(r.created_at),
  }));
}

function getPatientConsents(db: Database.Database, patientId: number): ConsentRecord[] {
  const rows = db
    .prepare('SELECT * FROM consent_records WHERE patient_id = ? ORDER BY id ASC')
    .all(patientId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    patientId: Number(r.patient_id),
    consentScope: r.consent_scope as ConsentRecord['consentScope'],
    granted: Boolean(r.granted),
    grantedAt: r.granted_at ? String(r.granted_at) : null,
    revokedAt: r.revoked_at ? String(r.revoked_at) : null,
    updatedByUserId: Number(r.updated_by_user_id),
  }));
}

function getPatientNotifications(db: Database.Database, patientId: number): NotificationLog[] {
  const rows = db
    .prepare('SELECT * FROM notification_logs WHERE patient_id = ? ORDER BY id DESC LIMIT 20')
    .all(patientId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    patientId: Number(r.patient_id),
    recipientUserId: Number(r.recipient_user_id),
    channel: r.channel as NotificationLog['channel'],
    language: r.language as LanguageCode,
    message: String(r.message),
    status: r.status as NotificationLog['status'],
    createdAt: String(r.created_at),
  }));
}

function buildPriorityInputForPatient(
  patient: PatientProfile,
  measurements: HealthMeasurement[],
  appointments: AppointmentRecord[],
  followUps: FollowUpTask[]
) {
  const nowMs = Date.now();
  const sorted = [...measurements].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
  );
  const last = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const daysSinceLastMeasurement = last
    ? Math.max(0, Math.floor((nowMs - new Date(last.measuredAt).getTime()) / (1000 * 60 * 60 * 24)))
    : 30;
  const measurementFrequency30d = sorted.filter(
    (m) => (nowMs - new Date(m.measuredAt).getTime()) / (1000 * 60 * 60 * 24) <= 30
  ).length;
  const missedAppointmentsCount = appointments.filter((a) => a.status === 'missed').length;

  const latestTask = followUps[0];
  let previousFollowUpOutcomeScore: 0 | 1 | 2 = 0;
  if (latestTask?.status === 'overdue' || latestTask?.status === 'escalated') {
    previousFollowUpOutcomeScore = 2;
  } else if (latestTask?.status === 'due_today' || latestTask?.status === 'pending') {
    previousFollowUpOutcomeScore = 1;
  }

  return {
    daysSinceLastMeasurement,
    missedAppointmentsCount,
    measurementFrequency30d,
    previousFollowUpOutcomeScore,
    selfReportedBarriers: patient.barriersToCare,
  };
}

function buildPatientBundle(db: Database.Database, patientId: number): PatientDetailBundle | null {
  const patient = getPatientProfileById(db, patientId);
  if (!patient) return null;

  const measurements = getPatientMeasurements(db, patientId);
  const followUpTasks = getPatientFollowUps(db, patientId);
  const appointments = getPatientAppointments(db, patientId);
  const consents = getPatientConsents(db, patientId);
  const notifications = getPatientNotifications(db, patientId);
  const thresholds = getThresholds(db);
  const trendAnalysis = analyzeHealthTrends(measurements, thresholds);

  const priorityInput = buildPriorityInputForPatient(
    patient,
    measurements,
    appointments,
    followUpTasks
  );
  const latestPriority = computeFollowUpPriority(priorityInput);

  return {
    patient,
    measurements,
    followUpTasks,
    appointments,
    consents,
    notifications,
    trendAnalysis,
    latestPriority,
  };
}

function canAccessPatient(
  db: Database.Database,
  user: AuthenticatedRequest['user'],
  patientId: number
): boolean {
  if (!user) return false;
  if (user.role === 'clinician' || user.role === 'chw') return true;
  const row = db
    .prepare('SELECT id FROM patient_profiles WHERE id = ? AND user_id = ?')
    .get(patientId, user.sub);
  return Boolean(row);
}

export function createApiRouter(db: Database.Database): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const countRow = db.prepare('SELECT COUNT(*) as count FROM patient_profiles').get() as {
      count: number;
    };
    res.json({
      status: 'ok',
      service: 'SwasthyaLoop API',
      database: 'sqlite_connected',
      cohortCount: countRow.count,
      abdmIntegration: 'future_placeholder_inactive',
    });
  });

  // Public demo accounts reference for quick hackathon login (emails & roles only, no passwords exposed in response)
  router.get('/auth/demo-accounts', (_req, res) => {
    res.json({
      demoPasswordHint: 'Pre-configured synthetic demo accounts are enabled for hackathon evaluation.',
      accounts: [
        {
          role: 'chw',
          label: 'Community Health Worker (ASHA)',
          name: 'Kavitha Reddy (ASHA)',
          email: 'asha.kavitha@swasthyaloop.org',
        },
        {
          role: 'clinician',
          label: 'PHC Clinician',
          name: 'Dr. Arvind Nair',
          email: 'dr.arvind@swasthyaloop.org',
        },
        {
          role: 'patient',
          label: 'Patient (Telugu / English / Hindi)',
          name: 'Lakshmi Devi (SL-1001)',
          email: 'lakshmi.devi@swasthyaloop.org',
        },
      ],
    });
  });

  // Demo quick-login endpoint strictly for seeded synthetic demo accounts (verifies role & email exists)
  router.post('/auth/demo-login', (req, res) => {
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid demo account email required.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(parsed.data.email.toLowerCase()) as Record<string, unknown> | undefined;
    if (!row || !verifyPassword(DEMO_PASSWORD, String(row.password_hash))) {
      res.status(401).json({ error: 'Demo account unavailable.' });
      return;
    }
    const user: User = {
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      role: row.role as UserRole,
      preferredLanguage: row.preferred_language as LanguageCode,
      phone: String(row.phone),
      createdAt: String(row.created_at),
    };
    const token = signJwt({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });
    const profileRow = db
      .prepare('SELECT id FROM patient_profiles WHERE user_id = ?')
      .get(user.id) as { id: number } | undefined;

    writeAudit(db, user.id, user.role, 'DEMO_LOGIN', 'user', user.id, `Signed in via demo role (${user.role})`);
    res.json({ token, user, patientId: profileRow?.id ?? null });
  });

  router.post('/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' });
      return;
    }
    const data = parsed.data;
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(data.password);
    const defaultChw = db
      .prepare("SELECT id FROM users WHERE role = 'chw' ORDER BY id ASC LIMIT 1")
      .get() as { id: number } | undefined;
    const defaultClinician = db
      .prepare("SELECT id FROM users WHERE role = 'clinician' ORDER BY id ASC LIMIT 1")
      .get() as { id: number } | undefined;

    const txn = db.transaction(() => {
      const userId = Number(
        db
          .prepare(
            `INSERT INTO users (email, password_hash, full_name, role, preferred_language, phone)
             VALUES (?, ?, ?, 'patient', ?, ?)`
          )
          .run(normalizedEmail, passwordHash, data.fullName.trim(), data.preferredLanguage, data.phone)
          .lastInsertRowid
      );

      const countRow = db.prepare('SELECT COUNT(*) as count FROM patient_profiles').get() as {
        count: number;
      };
      const code = `SL-${1001 + countRow.count}`;
      const householdId = `HH-NEW-${100 + countRow.count}`;

      const patientId = Number(
        db
          .prepare(
            `INSERT INTO patient_profiles (
              user_id, patient_code, age, gender, village_ward, household_id,
              conditions, barriers_to_care, medication_adherence_status, care_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'adherent', 'active')`
          )
          .run(
            userId,
            code,
            data.age,
            data.gender,
            data.villageWard.trim(),
            householdId,
            data.conditions,
            JSON.stringify(data.barriersToCare)
          )
          .lastInsertRowid
      );

      if (defaultChw) {
        db.prepare(
          'INSERT INTO health_worker_assignments (patient_id, chw_user_id, household_id, active) VALUES (?, ?, ?, 1)'
        ).run(patientId, defaultChw.id, householdId);

        const due = new Date(Date.now() + 7 * 86400000).toISOString();
        const prio = computeFollowUpPriority({
          daysSinceLastMeasurement: 0,
          missedAppointmentsCount: 0,
          measurementFrequency30d: 0,
          previousFollowUpOutcomeScore: 0,
          selfReportedBarriers: data.barriersToCare,
        });
        db.prepare(
          `INSERT INTO follow_up_tasks (
            patient_id, assigned_chw_id, priority_level, priority_score, priority_reasons,
            is_experimental_synthetic_model, status, due_date
          ) VALUES (?, ?, ?, ?, ?, 1, 'pending', ?)`
        ).run(patientId, defaultChw.id, prio.priorityLevel, prio.priorityScore, JSON.stringify(prio.explanations), due);
      }

      if (defaultClinician) {
        const apptDate = new Date(Date.now() + 14 * 86400000).toISOString();
        db.prepare(
          `INSERT INTO appointment_records (patient_id, clinician_id, scheduled_date, appointment_type, status)
           VALUES (?, ?, ?, 'routine_followup', 'scheduled')`
        ).run(patientId, defaultClinician.id, apptDate);
      }

      for (const scope of ['care_coordination', 'ai_follow_up_prioritization', 'multilingual_reminders']) {
        db.prepare(
          `INSERT INTO consent_records (patient_id, consent_scope, granted, granted_at, updated_by_user_id)
           VALUES (?, ?, 1, datetime('now'), ?)`
        ).run(patientId, scope, userId);
      }

      writeAudit(db, userId, 'patient', 'PATIENT_REGISTERED', 'patient_profile', patientId, `Registered patient ${code}`);
      return { userId, patientId };
    });

    const created = txn();
    const user: User = {
      id: created.userId,
      email: normalizedEmail,
      fullName: data.fullName.trim(),
      role: 'patient',
      preferredLanguage: data.preferredLanguage,
      phone: data.phone,
      createdAt: new Date().toISOString(),
    };
    const token = signJwt({ sub: user.id, email: user.email, role: user.role, fullName: user.fullName });
    res.status(201).json({ token, user, patientId: created.patientId });
  });

  router.post('/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | Record<string, unknown>
      | undefined;
    if (!row || !verifyPassword(parsed.data.password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user: User = {
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      role: row.role as UserRole,
      preferredLanguage: row.preferred_language as LanguageCode,
      phone: String(row.phone),
      createdAt: String(row.created_at),
    };
    const profileRow = db
      .prepare('SELECT id FROM patient_profiles WHERE user_id = ?')
      .get(user.id) as { id: number } | undefined;

    const token = signJwt({ sub: user.id, email: user.email, role: user.role, fullName: user.fullName });
    writeAudit(db, user.id, user.role, 'USER_LOGIN', 'user', user.id, `Signed in (${user.role})`);
    res.json({ token, user, patientId: profileRow?.id ?? null });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const profileRow = db
      .prepare('SELECT id FROM patient_profiles WHERE user_id = ?')
      .get(Number(row.id)) as { id: number } | undefined;

    res.json({
      user: {
        id: Number(row.id),
        email: String(row.email),
        fullName: String(row.full_name),
        role: row.role as UserRole,
        preferredLanguage: row.preferred_language as LanguageCode,
        phone: String(row.phone),
        createdAt: String(row.created_at),
      },
      patientId: profileRow?.id ?? null,
    });
  });

  router.patch('/preferences', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = preferenceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid preference settings.' });
      return;
    }
    db.prepare(
      `UPDATE users SET preferred_language = ?, phone = COALESCE(?, phone) WHERE id = ?`
    ).run(parsed.data.preferredLanguage, parsed.data.phone ?? null, req.user!.sub);

    writeAudit(
      db,
      req.user!.sub,
      req.user!.role,
      'UPDATE_PREFERENCES',
      'user',
      req.user!.sub,
      `Language set to ${parsed.data.preferredLanguage}`
    );
    res.json({ preferredLanguage: parsed.data.preferredLanguage });
  });

  router.get('/patients', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let query = `
      SELECT p.*, u.full_name, u.email, u.phone, u.preferred_language,
             a.chw_user_id, chw.full_name as chw_name
      FROM patient_profiles p
      JOIN users u ON u.id = p.user_id
      LEFT JOIN health_worker_assignments a ON a.patient_id = p.id AND a.active = 1
      LEFT JOIN users chw ON chw.id = a.chw_user_id
    `;
    const params: unknown[] = [];
    if (user.role === 'patient') {
      query += ' WHERE p.user_id = ?';
      params.push(user.sub);
    }
    query += ' ORDER BY p.patient_code ASC';

    const rows = db.prepare(query).all(...params) as Array<Record<string, unknown>>;
    const thresholds = getThresholds(db);
    const nowMs = Date.now();

    const overview: PatientOverviewRow[] = rows.map((row) => {
      const patient = mapPatientRow(row);
      const measurements = getPatientMeasurements(db, patient.id);
      const followUps = getPatientFollowUps(db, patient.id);
      const appointments = getPatientAppointments(db, patient.id);
      const consents = getPatientConsents(db, patient.id);
      const trend = analyzeHealthTrends(measurements, thresholds);

      const measurementFrequency30d = measurements.filter(
        (m) => (nowMs - new Date(m.measuredAt).getTime()) / (1000 * 60 * 60 * 24) <= 30
      ).length;
      const missedAppointmentsCount = appointments.filter((a) => a.status === 'missed').length;
      const nextAppointment =
        appointments
          .filter((a) => a.status === 'scheduled')
          .sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime())[0] ??
        null;

      const aiConsent = consents.find((c) => c.consentScope === 'ai_follow_up_prioritization');

      return {
        patient,
        latestBp: trend.latestBp
          ? {
              systolic: trend.latestBp.systolic,
              diastolic: trend.latestBp.diastolic,
              measuredAt: trend.latestBp.measuredAt,
            }
          : null,
        latestGlucose: trend.latestGlucose,
        daysSinceLastMeasurement: trend.daysSinceLastMeasurement,
        missedAppointmentsCount,
        measurementFrequency30d,
        followUpTask: followUps[0] ?? null,
        nextAppointment,
        trendFlagsCount: trend.flags.length,
        urgentFlagPresent: trend.flags.some((f) => f.severity === 'urgent_review'),
        aiConsentGranted: aiConsent ? aiConsent.granted : true,
      };
    });

    res.json({ patients: overview });
  });

  router.get('/patients/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const patientId = Number(req.params.id);
    if (!Number.isInteger(patientId) || patientId <= 0) {
      res.status(400).json({ error: 'Invalid patient ID.' });
      return;
    }
    if (!canAccessPatient(db, req.user, patientId)) {
      res.status(403).json({ error: 'Access denied for this patient record.' });
      return;
    }
    const bundle = buildPatientBundle(db, patientId);
    if (!bundle) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    res.json(bundle);
  });

  router.post('/measurements', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = measurementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid measurement payload.' });
      return;
    }
    const data = parsed.data;
    if (!canAccessPatient(db, req.user, data.patientId)) {
      res.status(403).json({ error: 'Access denied to log measurement for this patient.' });
      return;
    }

    const patient = getPatientProfileById(db, data.patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const adherenceMap = {
      taken: 'adherent',
      partial: 'partial',
      missed: 'missed',
    } as const;

    const txn = db.transaction(() => {
      db.prepare(
        `INSERT INTO health_measurements (
          patient_id, recorded_by_user_id, measurement_type, systolic, diastolic, pulse,
          glucose_mg_dl, glucose_context, adherence_reported, notes, measured_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        data.patientId,
        req.user!.sub,
        data.measurementType,
        data.measurementType === 'bp' ? data.systolic ?? null : null,
        data.measurementType === 'bp' ? data.diastolic ?? null : null,
        data.measurementType === 'bp' ? data.pulse ?? null : null,
        data.measurementType === 'glucose' ? data.glucoseMgDl ?? null : null,
        data.measurementType === 'glucose' ? data.glucoseContext ?? 'random' : null,
        data.adherenceReported,
        data.notes,
        nowIso
      );

      db.prepare(
        `UPDATE patient_profiles SET medication_adherence_status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(adherenceMap[data.adherenceReported], data.patientId);

      const detailSummary =
        data.measurementType === 'bp'
          ? `Recorded BP ${data.systolic}/${data.diastolic} mmHg`
          : `Recorded Glucose ${data.glucoseMgDl} mg/dL`;

      writeAudit(
        db,
        req.user!.sub,
        req.user!.role,
        'RECORD_MEASUREMENT',
        'health_measurement',
        data.patientId,
        detailSummary
      );

      const thresholds = getThresholds(db);
      if (
        data.measurementType === 'bp' &&
        data.systolic != null &&
        data.diastolic != null &&
        (data.systolic >= thresholds.bpUrgentSystolic || data.diastolic >= thresholds.bpUrgentDiastolic)
      ) {
        db.prepare(
          `INSERT INTO notification_logs (patient_id, recipient_user_id, channel, language, message, status)
           VALUES (?, ?, 'in_app', ?, ?, 'sent')`
        ).run(
          data.patientId,
          patient.userId,
          patient.preferredLanguage,
          `Threshold flag logged for ${patient.patientCode}: BP ${data.systolic}/${data.diastolic} mmHg queued for clinician review.`
        );
      }
    });

    txn();
    const updatedBundle = buildPatientBundle(db, data.patientId);
    res.status(201).json(updatedBundle);
  });

  router.post(
    '/ai/prioritize/:patientId',
    requireAuth,
    requireRole('chw', 'clinician'),
    (req: AuthenticatedRequest, res: Response) => {
      const patientId = Number(req.params.patientId);
      const patient = getPatientProfileById(db, patientId);
      if (!patient) {
        res.status(404).json({ error: 'Patient not found.' });
        return;
      }

      const consents = getPatientConsents(db, patientId);
      const aiConsent = consents.find((c) => c.consentScope === 'ai_follow_up_prioritization');
      if (aiConsent && !aiConsent.granted) {
        res.status(403).json({
          error:
            'AI follow-up prioritization consent is currently revoked by this patient. Update consent in Settings first.',
        });
        return;
      }

      const measurements = getPatientMeasurements(db, patientId);
      const appointments = getPatientAppointments(db, patientId);
      const followUps = getPatientFollowUps(db, patientId);
      const input = buildPriorityInputForPatient(patient, measurements, appointments, followUps);
      const result = computeFollowUpPriority(input);

      const existingTask = followUps[0];
      if (existingTask) {
        db.prepare(
          `UPDATE follow_up_tasks
           SET priority_level = ?, priority_score = ?, priority_reasons = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          result.priorityLevel,
          result.priorityScore,
          JSON.stringify(result.explanations),
          existingTask.id
        );
      } else {
        const chwId = patient.assignedChwId ?? req.user!.sub;
        db.prepare(
          `INSERT INTO follow_up_tasks (
            patient_id, assigned_chw_id, priority_level, priority_score, priority_reasons,
            is_experimental_synthetic_model, status, due_date
          ) VALUES (?, ?, ?, ?, ?, 1, 'due_today', datetime('now'))`
        ).run(
          patientId,
          chwId,
          result.priorityLevel,
          result.priorityScore,
          JSON.stringify(result.explanations)
        );
      }

      writeAudit(
        db,
        req.user!.sub,
        req.user!.role,
        'RUN_AI_PRIORITIZATION',
        'follow_up_task',
        patientId,
        `Computed ${result.priorityLevel.toUpperCase()} priority (${result.priorityScore})`
      );

      res.json({
        priorityResult: result,
        bundle: buildPatientBundle(db, patientId),
      });
    }
  );

  router.post(
    '/ai/prioritize-all',
    requireAuth,
    requireRole('chw', 'clinician'),
    (req: AuthenticatedRequest, res: Response) => {
      const patients = db.prepare('SELECT id FROM patient_profiles').all() as Array<{ id: number }>;
      let updatedCount = 0;

      const txn = db.transaction(() => {
        for (const p of patients) {
          const consents = getPatientConsents(db, p.id);
          const aiConsent = consents.find((c) => c.consentScope === 'ai_follow_up_prioritization');
          if (aiConsent && !aiConsent.granted) continue;

          const patient = getPatientProfileById(db, p.id);
          if (!patient) continue;
          const measurements = getPatientMeasurements(db, p.id);
          const appointments = getPatientAppointments(db, p.id);
          const followUps = getPatientFollowUps(db, p.id);
          const input = buildPriorityInputForPatient(patient, measurements, appointments, followUps);
          const result = computeFollowUpPriority(input);

          if (followUps[0]) {
            db.prepare(
              `UPDATE follow_up_tasks
               SET priority_level = ?, priority_score = ?, priority_reasons = ?, updated_at = datetime('now')
               WHERE id = ?`
            ).run(
              result.priorityLevel,
              result.priorityScore,
              JSON.stringify(result.explanations),
              followUps[0].id
            );
            updatedCount++;
          }
        }
        writeAudit(
          db,
          req.user!.sub,
          req.user!.role,
          'BATCH_AI_PRIORITIZATION',
          'follow_up_queue',
          'all',
          `Recalculated experimental care-continuity priorities for ${updatedCount} consented patients.`
        );
      });

      txn();
      res.json({ updatedCount });
    }
  );

  router.patch(
    '/followups/:taskId/outreach',
    requireAuth,
    requireRole('chw', 'clinician'),
    (req: AuthenticatedRequest, res: Response) => {
      const taskId = Number(req.params.taskId);
      const parsed = outreachSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid outreach update.' });
        return;
      }

      const taskRow = db.prepare('SELECT * FROM follow_up_tasks WHERE id = ?').get(taskId) as
        | Record<string, unknown>
        | undefined;
      if (!taskRow) {
        res.status(404).json({ error: 'Follow-up task not found.' });
        return;
      }

      const patientId = Number(taskRow.patient_id);
      const patient = getPatientProfileById(db, patientId);
      const completedAt = parsed.data.status === 'completed' ? new Date().toISOString() : null;

      db.prepare(
        `UPDATE follow_up_tasks
         SET status = ?, outreach_channel = ?, outreach_outcome = ?, completed_at = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        parsed.data.status,
        parsed.data.outreachChannel,
        parsed.data.outreachOutcome,
        completedAt,
        taskId
      );

      if (patient) {
        db.prepare(
          `INSERT INTO notification_logs (patient_id, recipient_user_id, channel, language, message, status)
           VALUES (?, ?, 'in_app', ?, ?, 'sent')`
        ).run(
          patientId,
          patient.userId,
          patient.preferredLanguage,
          `Outreach update (${parsed.data.outreachChannel.replace('_', ' ')}): ${parsed.data.outreachOutcome}`
        );
      }

      writeAudit(
        db,
        req.user!.sub,
        req.user!.role,
        'RECORD_OUTREACH_OUTCOME',
        'follow_up_task',
        taskId,
        `Status=${parsed.data.status}, Channel=${parsed.data.outreachChannel}: ${parsed.data.outreachOutcome}`
      );

      res.json({ bundle: buildPatientBundle(db, patientId) });
    }
  );

  router.post(
    '/clinician/review/:patientId',
    requireAuth,
    requireRole('clinician'),
    (req: AuthenticatedRequest, res: Response) => {
      const patientId = Number(req.params.patientId);
      const parsed = clinicianReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid clinician review.' });
        return;
      }
      const patient = getPatientProfileById(db, patientId);
      if (!patient) {
        res.status(404).json({ error: 'Patient not found.' });
        return;
      }

      const txn = db.transaction(() => {
        db.prepare(
          `UPDATE patient_profiles SET care_status = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(parsed.data.careStatus, patientId);

        db.prepare(
          `INSERT INTO appointment_records (
            patient_id, clinician_id, scheduled_date, appointment_type, status, clinician_referral_notes
          ) VALUES (?, ?, ?, ?, 'scheduled', ?)`
        ).run(
          patientId,
          req.user!.sub,
          parsed.data.scheduledDate,
          parsed.data.appointmentType,
          parsed.data.clinicianReferralNotes
        );

        db.prepare(
          `INSERT INTO notification_logs (patient_id, recipient_user_id, channel, language, message, status)
           VALUES (?, ?, 'in_app', ?, ?, 'sent')`
        ).run(
          patientId,
          patient.userId,
          patient.preferredLanguage,
          `Clinician review recorded (${parsed.data.careStatus.replace('_', ' ')}). Scheduled follow-up: ${new Date(parsed.data.scheduledDate).toLocaleDateString('en-IN')}.`
        );

        writeAudit(
          db,
          req.user!.sub,
          req.user!.role,
          'CLINICIAN_CARE_REVIEW',
          'patient_profile',
          patientId,
          `Care status updated to ${parsed.data.careStatus}; note: ${parsed.data.clinicianReferralNotes}`
        );
      });

      txn();
      res.json({ bundle: buildPatientBundle(db, patientId) });
    }
  );

  router.patch('/consents/:patientId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const patientId = Number(req.params.patientId);
    if (!canAccessPatient(db, req.user, patientId)) {
      res.status(403).json({ error: 'Access denied for consent update.' });
      return;
    }
    const parsed = consentUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid consent payload.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO consent_records (patient_id, consent_scope, granted, granted_at, revoked_at, updated_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(patient_id, consent_scope) DO UPDATE SET
         granted = excluded.granted,
         granted_at = CASE WHEN excluded.granted = 1 THEN excluded.granted_at ELSE consent_records.granted_at END,
         revoked_at = CASE WHEN excluded.granted = 0 THEN excluded.revoked_at ELSE NULL END,
         updated_by_user_id = excluded.updated_by_user_id`
    ).run(
      patientId,
      parsed.data.consentScope,
      parsed.data.granted ? 1 : 0,
      parsed.data.granted ? nowIso : null,
      parsed.data.granted ? null : nowIso,
      req.user!.sub
    );

    writeAudit(
      db,
      req.user!.sub,
      req.user!.role,
      'UPDATE_CONSENT',
      'consent_record',
      patientId,
      `${parsed.data.consentScope} = ${parsed.data.granted ? 'granted' : 'revoked'}`
    );

    res.json({ consents: getPatientConsents(db, patientId) });
  });

  router.get('/thresholds', requireAuth, (_req, res) => {
    res.json({ thresholds: getThresholds(db) });
  });

  router.put(
    '/thresholds',
    requireAuth,
    requireRole('clinician'),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = thresholdSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid threshold configuration values.' });
        return;
      }
      const d = parsed.data;
      db.prepare(
        `UPDATE facility_thresholds
         SET bp_elevated_systolic = ?, bp_elevated_diastolic = ?, bp_urgent_systolic = ?, bp_urgent_diastolic = ?,
             glucose_fasting_high = ?, glucose_post_meal_high = ?, glucose_low = ?, missing_data_days = ?,
             last_reviewed_by = ?, updated_at = datetime('now')
         WHERE id = 1`
      ).run(
        d.bpElevatedSystolic,
        d.bpElevatedDiastolic,
        d.bpUrgentSystolic,
        d.bpUrgentDiastolic,
        d.glucoseFastingHigh,
        d.glucosePostMealHigh,
        d.glucoseLow,
        d.missingDataDays,
        req.user!.fullName
      );

      writeAudit(
        db,
        req.user!.sub,
        req.user!.role,
        'UPDATE_CLINICAL_THRESHOLDS',
        'facility_thresholds',
        1,
        `Updated BP/Glucose thresholds by ${req.user!.fullName}`
      );
      res.json({ thresholds: getThresholds(db) });
    }
  );

  router.post('/assistant/ask', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = assistantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid question.' });
      return;
    }

    let nextAppointmentDate: string | null = null;
    const targetPatientId =
      parsed.data.patientId ??
      (
        db
          .prepare('SELECT id FROM patient_profiles WHERE user_id = ?')
          .get(req.user!.sub) as { id: number } | undefined
      )?.id;

    if (targetPatientId && canAccessPatient(db, req.user, targetPatientId)) {
      const appts = getPatientAppointments(db, targetPatientId);
      const next = appts.find((a) => a.status === 'scheduled');
      nextAppointmentDate = next?.scheduledDate ?? null;
    }

    const reply = answerMultilingualAssistant(parsed.data.query, parsed.data.language, {
      nextAppointmentDate,
    });

    writeAudit(
      db,
      req.user!.sub,
      req.user!.role,
      'ASSISTANT_QUERY',
      'multilingual_assistant',
      reply.topic,
      `Language=${parsed.data.language}, Guardrail=${reply.guardrailTriggered}`
    );

    res.json(reply);
  });

  router.get('/audit-logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const rows =
      user.role === 'clinician' || user.role === 'chw'
        ? (db
            .prepare(
              `SELECT al.*, u.full_name as actor_name
               FROM audit_logs al
               JOIN users u ON u.id = al.actor_user_id
               ORDER BY al.id DESC LIMIT 40`
            )
            .all() as Array<Record<string, unknown>>)
        : (db
            .prepare(
              `SELECT al.*, u.full_name as actor_name
               FROM audit_logs al
               JOIN users u ON u.id = al.actor_user_id
               WHERE al.actor_user_id = ?
               ORDER BY al.id DESC LIMIT 25`
            )
            .all(user.sub) as Array<Record<string, unknown>>);

    const logs: AuditLog[] = rows.map((r) => ({
      id: Number(r.id),
      actorUserId: Number(r.actor_user_id),
      actorName: String(r.actor_name),
      actorRole: r.actor_role as UserRole,
      action: String(r.action),
      resourceType: String(r.resource_type),
      resourceId: String(r.resource_id),
      details: String(r.details),
      createdAt: String(r.created_at),
    }));

    res.json({ logs });
  });

  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const rows =
      user.role === 'patient'
        ? (db
            .prepare('SELECT * FROM notification_logs WHERE recipient_user_id = ? ORDER BY id DESC LIMIT 25')
            .all(user.sub) as Array<Record<string, unknown>>)
        : (db
            .prepare('SELECT * FROM notification_logs ORDER BY id DESC LIMIT 30')
            .all() as Array<Record<string, unknown>>);

    const notifications: NotificationLog[] = rows.map((r) => ({
      id: Number(r.id),
      patientId: Number(r.patient_id),
      recipientUserId: Number(r.recipient_user_id),
      channel: r.channel as NotificationLog['channel'],
      language: r.language as LanguageCode,
      message: String(r.message),
      status: r.status as NotificationLog['status'],
      createdAt: String(r.created_at),
    }));

    res.json({ notifications });
  });

  return router;
}
