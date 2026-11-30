import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { computeFollowUpPriority, DEFAULT_CLINICAL_THRESHOLDS } from '../src/shared/aiEngine';
import type { LanguageCode } from '../src/shared/types';
import { hashPassword } from './security';

export const DEMO_PASSWORD = 'SwasthyaDemo2026!';

export function initDatabase(dbPath?: string): Database.Database {
  const resolvedPath = dbPath ?? process.env.SQLITE_PATH ?? path.resolve(process.cwd(), 'data/swasthyaloop.db');
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new Database(resolvedPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('patient', 'chw', 'clinician')),
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'te')),
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patient_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      patient_code TEXT NOT NULL UNIQUE,
      age INTEGER NOT NULL CHECK (age >= 18 AND age <= 120),
      gender TEXT NOT NULL,
      village_ward TEXT NOT NULL,
      household_id TEXT NOT NULL,
      conditions TEXT NOT NULL,
      barriers_to_care TEXT NOT NULL DEFAULT '[]',
      medication_adherence_status TEXT NOT NULL DEFAULT 'adherent' CHECK (medication_adherence_status IN ('adherent', 'partial', 'missed')),
      care_status TEXT NOT NULL DEFAULT 'active' CHECK (care_status IN ('active', 'needs_review', 'referred', 'stabilized')),
      abdm_abha_reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS health_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      recorded_by_user_id INTEGER NOT NULL REFERENCES users(id),
      measurement_type TEXT NOT NULL CHECK (measurement_type IN ('bp', 'glucose')),
      systolic INTEGER CHECK (systolic IS NULL OR (systolic >= 60 AND systolic <= 260)),
      diastolic INTEGER CHECK (diastolic IS NULL OR (diastolic >= 40 AND diastolic <= 160)),
      pulse INTEGER CHECK (pulse IS NULL OR (pulse >= 35 AND pulse <= 220)),
      glucose_mg_dl REAL CHECK (glucose_mg_dl IS NULL OR (glucose_mg_dl >= 30 AND glucose_mg_dl <= 650)),
      glucose_context TEXT CHECK (glucose_context IS NULL OR glucose_context IN ('fasting', 'post_meal', 'random')),
      adherence_reported TEXT NOT NULL DEFAULT 'taken' CHECK (adherence_reported IN ('taken', 'partial', 'missed')),
      notes TEXT NOT NULL DEFAULT '',
      measured_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS follow_up_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      assigned_chw_id INTEGER NOT NULL REFERENCES users(id),
      priority_level TEXT NOT NULL CHECK (priority_level IN ('high', 'medium', 'low')),
      priority_score REAL NOT NULL CHECK (priority_score >= 0 AND priority_score <= 1),
      priority_reasons TEXT NOT NULL DEFAULT '[]',
      is_experimental_synthetic_model INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'due_today', 'overdue', 'completed', 'escalated')),
      due_date TEXT NOT NULL,
      outreach_outcome TEXT,
      outreach_channel TEXT CHECK (outreach_channel IS NULL OR outreach_channel IN ('home_visit', 'phone_call', 'clinic_visit')),
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS appointment_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      clinician_id INTEGER NOT NULL REFERENCES users(id),
      scheduled_date TEXT NOT NULL,
      appointment_type TEXT NOT NULL CHECK (appointment_type IN ('routine_followup', 'chw_outreach', 'clinician_review', 'referral')),
      status TEXT NOT NULL CHECK (status IN ('scheduled', 'completed', 'missed', 'rescheduled')),
      clinician_referral_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consent_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      consent_scope TEXT NOT NULL CHECK (consent_scope IN ('care_coordination', 'ai_follow_up_prioritization', 'multilingual_reminders')),
      granted INTEGER NOT NULL DEFAULT 1,
      granted_at TEXT,
      revoked_at TEXT,
      updated_by_user_id INTEGER NOT NULL REFERENCES users(id),
      UNIQUE(patient_id, consent_scope)
    );

    CREATE TABLE IF NOT EXISTS health_worker_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      chw_user_id INTEGER NOT NULL REFERENCES users(id),
      household_id TEXT NOT NULL,
      assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER NOT NULL REFERENCES users(id),
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
      recipient_user_id INTEGER NOT NULL REFERENCES users(id),
      channel TEXT NOT NULL CHECK (channel IN ('in_app', 'sms_simulated', 'voice_reminder_simulated')),
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'te')),
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('queued', 'sent', 'acknowledged')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS facility_thresholds (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      bp_elevated_systolic INTEGER NOT NULL,
      bp_elevated_diastolic INTEGER NOT NULL,
      bp_urgent_systolic INTEGER NOT NULL,
      bp_urgent_diastolic INTEGER NOT NULL,
      glucose_fasting_high INTEGER NOT NULL,
      glucose_post_meal_high INTEGER NOT NULL,
      glucose_low INTEGER NOT NULL,
      missing_data_days INTEGER NOT NULL,
      last_reviewed_by TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedDatabaseIfEmpty(db);
  return db;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function daysAheadIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

interface SeedPatientSpec {
  code: string;
  name: string;
  email: string;
  lang: LanguageCode;
  phone: string;
  age: number;
  gender: string;
  ward: string;
  household: string;
  conditions: string;
  barriers: string[];
  adherence: 'adherent' | 'partial' | 'missed';
  careStatus: 'active' | 'needs_review' | 'referred' | 'stabilized';
  chwKey: 'kavitha' | 'sunita';
  bpSeries: Array<{ daysAgo: number; sys: number; dia: number; pulse: number; adh: 'taken' | 'partial' | 'missed' }>;
  glucoseSeries: Array<{ daysAgo: number; val: number; ctx: 'fasting' | 'post_meal' | 'random'; adh: 'taken' | 'partial' | 'missed' }>;
  missedAppts: number;
  prevOutcome: 0 | 1 | 2;
  taskStatus: 'pending' | 'due_today' | 'overdue' | 'completed';
  dueDaysOffset: number; // negative = overdue, 0 = today, positive = upcoming
  nextApptDaysOffset: number;
}

const SYNTHETIC_COHORT: SeedPatientSpec[] = [
  {
    code: 'SL-1001',
    name: 'Lakshmi Devi',
    email: 'lakshmi.devi@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10001',
    age: 62,
    gender: 'Female',
    ward: 'Mangalagiri Ward 4',
    household: 'HH-MG-01',
    conditions: 'Hypertension & Type 2 Diabetes',
    barriers: ['transport_cost'],
    adherence: 'partial',
    careStatus: 'needs_review',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 26, sys: 138, dia: 86, pulse: 74, adh: 'taken' },
      { daysAgo: 18, sys: 144, dia: 90, pulse: 78, adh: 'partial' },
      { daysAgo: 10, sys: 152, dia: 94, pulse: 80, adh: 'partial' },
      { daysAgo: 3, sys: 158, dia: 96, pulse: 82, adh: 'taken' },
    ],
    glucoseSeries: [
      { daysAgo: 20, val: 142, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 10, val: 164, ctx: 'fasting', adh: 'partial' },
      { daysAgo: 3, val: 176, ctx: 'post_meal', adh: 'taken' },
    ],
    missedAppts: 1,
    prevOutcome: 1,
    taskStatus: 'due_today',
    dueDaysOffset: 0,
    nextApptDaysOffset: 4,
  },
  {
    code: 'SL-1002',
    name: 'Ramesh Naidu',
    email: 'ramesh.naidu@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10002',
    age: 58,
    gender: 'Male',
    ward: 'Mangalagiri Ward 4',
    household: 'HH-MG-01',
    conditions: 'Hypertension',
    barriers: ['work_hours', 'transport_cost'],
    adherence: 'missed',
    careStatus: 'needs_review',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 36, sys: 142, dia: 88, pulse: 76, adh: 'taken' },
      { daysAgo: 28, sys: 154, dia: 94, pulse: 81, adh: 'partial' },
      { daysAgo: 21, sys: 166, dia: 102, pulse: 84, adh: 'missed' },
    ],
    glucoseSeries: [],
    missedAppts: 2,
    prevOutcome: 2,
    taskStatus: 'overdue',
    dueDaysOffset: -4,
    nextApptDaysOffset: 2,
  },
  {
    code: 'SL-1003',
    name: 'Sita Mahalakshmi',
    email: 'sita.mahalakshmi@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10003',
    age: 51,
    gender: 'Female',
    ward: 'Tadepalle Sector 2',
    household: 'HH-TD-02',
    conditions: 'Type 2 Diabetes',
    barriers: [],
    adherence: 'adherent',
    careStatus: 'stabilized',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 14, sys: 122, dia: 78, pulse: 70, adh: 'taken' },
      { daysAgo: 2, sys: 120, dia: 76, pulse: 68, adh: 'taken' },
    ],
    glucoseSeries: [
      { daysAgo: 24, val: 118, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 16, val: 114, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 8, val: 116, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 2, val: 112, ctx: 'fasting', adh: 'taken' },
    ],
    missedAppts: 0,
    prevOutcome: 0,
    taskStatus: 'completed',
    dueDaysOffset: 10,
    nextApptDaysOffset: 14,
  },
  {
    code: 'SL-1004',
    name: 'Venkateswara Rao',
    email: 'venkateswara.rao@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10004',
    age: 67,
    gender: 'Male',
    ward: 'Tadepalle Sector 2',
    household: 'HH-TD-03',
    conditions: 'Hypertension & Type 2 Diabetes',
    barriers: ['medicine_stockout', 'mobility_limitation'],
    adherence: 'missed',
    careStatus: 'needs_review',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 32, sys: 148, dia: 92, pulse: 78, adh: 'partial' },
      { daysAgo: 19, sys: 162, dia: 98, pulse: 86, adh: 'missed' },
    ],
    glucoseSeries: [
      { daysAgo: 32, val: 168, ctx: 'fasting', adh: 'partial' },
      { daysAgo: 19, val: 218, ctx: 'post_meal', adh: 'missed' },
    ],
    missedAppts: 3,
    prevOutcome: 2,
    taskStatus: 'overdue',
    dueDaysOffset: -6,
    nextApptDaysOffset: 1,
  },
  {
    code: 'SL-1005',
    name: 'Anitha Kumari',
    email: 'anitha.kumari@swasthyaloop.org',
    lang: 'en',
    phone: '+91-90000-10005',
    age: 44,
    gender: 'Female',
    ward: 'Mangalagiri Ward 1',
    household: 'HH-MG-04',
    conditions: 'Hypertension',
    barriers: ['work_hours'],
    adherence: 'partial',
    careStatus: 'active',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 22, sys: 136, dia: 86, pulse: 75, adh: 'taken' },
      { daysAgo: 12, sys: 140, dia: 88, pulse: 77, adh: 'partial' },
      { daysAgo: 5, sys: 138, dia: 86, pulse: 74, adh: 'taken' },
    ],
    glucoseSeries: [],
    missedAppts: 1,
    prevOutcome: 1,
    taskStatus: 'due_today',
    dueDaysOffset: 0,
    nextApptDaysOffset: 7,
  },
  {
    code: 'SL-1006',
    name: 'Prakash Sharma',
    email: 'prakash.sharma@swasthyaloop.org',
    lang: 'hi',
    phone: '+91-90000-10006',
    age: 55,
    gender: 'Male',
    ward: 'Nandigama North',
    household: 'HH-ND-01',
    conditions: 'Type 2 Diabetes',
    barriers: ['transport_cost'],
    adherence: 'partial',
    careStatus: 'active',
    chwKey: 'kavitha',
    bpSeries: [{ daysAgo: 9, sys: 128, dia: 82, pulse: 72, adh: 'taken' }],
    glucoseSeries: [
      { daysAgo: 25, val: 152, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 17, val: 160, ctx: 'fasting', adh: 'partial' },
      { daysAgo: 9, val: 192, ctx: 'post_meal', adh: 'partial' },
    ],
    missedAppts: 1,
    prevOutcome: 0,
    taskStatus: 'pending',
    dueDaysOffset: 2,
    nextApptDaysOffset: 9,
  },
  {
    code: 'SL-1007',
    name: 'Meena Patel',
    email: 'meena.patel@swasthyaloop.org',
    lang: 'hi',
    phone: '+91-90000-10007',
    age: 49,
    gender: 'Female',
    ward: 'Nandigama North',
    household: 'HH-ND-02',
    conditions: 'Hypertension',
    barriers: [],
    adherence: 'adherent',
    careStatus: 'stabilized',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 21, sys: 126, dia: 80, pulse: 71, adh: 'taken' },
      { daysAgo: 11, sys: 124, dia: 78, pulse: 70, adh: 'taken' },
      { daysAgo: 4, sys: 125, dia: 80, pulse: 72, adh: 'taken' },
    ],
    glucoseSeries: [],
    missedAppts: 0,
    prevOutcome: 0,
    taskStatus: 'pending',
    dueDaysOffset: 5,
    nextApptDaysOffset: 15,
  },
  {
    code: 'SL-1008',
    name: 'Srinivasulu Goud',
    email: 'srinivasulu.goud@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10008',
    age: 60,
    gender: 'Male',
    ward: 'Mangalagiri Ward 4',
    household: 'HH-MG-05',
    conditions: 'Hypertension & Type 2 Diabetes',
    barriers: ['caregiver_unavailable', 'transport_cost'],
    adherence: 'missed',
    careStatus: 'referred',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 30, sys: 158, dia: 96, pulse: 82, adh: 'partial' },
      { daysAgo: 17, sys: 170, dia: 104, pulse: 88, adh: 'missed' },
    ],
    glucoseSeries: [
      { daysAgo: 30, val: 185, ctx: 'fasting', adh: 'partial' },
      { daysAgo: 17, val: 240, ctx: 'random', adh: 'missed' },
    ],
    missedAppts: 2,
    prevOutcome: 2,
    taskStatus: 'due_today',
    dueDaysOffset: 0,
    nextApptDaysOffset: 1,
  },
  {
    code: 'SL-1009',
    name: 'Padmavathi Bai',
    email: 'padmavathi.bai@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10009',
    age: 71,
    gender: 'Female',
    ward: 'Tadepalle Sector 3',
    household: 'HH-TD-04',
    conditions: 'Hypertension',
    barriers: ['mobility_limitation'],
    adherence: 'adherent',
    careStatus: 'active',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 24, sys: 138, dia: 84, pulse: 73, adh: 'taken' },
      { daysAgo: 15, sys: 142, dia: 86, pulse: 74, adh: 'taken' },
    ],
    glucoseSeries: [],
    missedAppts: 1,
    prevOutcome: 1,
    taskStatus: 'overdue',
    dueDaysOffset: -2,
    nextApptDaysOffset: 6,
  },
  {
    code: 'SL-1010',
    name: 'Harishchandra Verma',
    email: 'harish.verma@swasthyaloop.org',
    lang: 'hi',
    phone: '+91-90000-10010',
    age: 46,
    gender: 'Male',
    ward: 'Mangalagiri Ward 2',
    household: 'HH-MG-06',
    conditions: 'Type 2 Diabetes',
    barriers: [],
    adherence: 'adherent',
    careStatus: 'active',
    chwKey: 'kavitha',
    bpSeries: [{ daysAgo: 6, sys: 124, dia: 78, pulse: 70, adh: 'taken' }],
    glucoseSeries: [
      { daysAgo: 20, val: 132, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 13, val: 128, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 6, val: 124, ctx: 'fasting', adh: 'taken' },
    ],
    missedAppts: 0,
    prevOutcome: 0,
    taskStatus: 'pending',
    dueDaysOffset: 4,
    nextApptDaysOffset: 12,
  },
  {
    code: 'SL-1011',
    name: 'Kalyani Deshmukh',
    email: 'kalyani.deshmukh@swasthyaloop.org',
    lang: 'en',
    phone: '+91-90000-10011',
    age: 53,
    gender: 'Female',
    ward: 'Nandigama South',
    household: 'HH-ND-03',
    conditions: 'Hypertension & Type 2 Diabetes',
    barriers: ['work_hours'],
    adherence: 'partial',
    careStatus: 'needs_review',
    chwKey: 'sunita',
    bpSeries: [
      { daysAgo: 25, sys: 144, dia: 90, pulse: 76, adh: 'taken' },
      { daysAgo: 16, sys: 150, dia: 92, pulse: 79, adh: 'partial' },
    ],
    glucoseSeries: [
      { daysAgo: 25, val: 148, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 16, val: 174, ctx: 'fasting', adh: 'partial' },
    ],
    missedAppts: 2,
    prevOutcome: 1,
    taskStatus: 'overdue',
    dueDaysOffset: -3,
    nextApptDaysOffset: 3,
  },
  {
    code: 'SL-1012',
    name: 'Mohammed Rafiq',
    email: 'mohammed.rafiq@swasthyaloop.org',
    lang: 'hi',
    phone: '+91-90000-10012',
    age: 64,
    gender: 'Male',
    ward: 'Mangalagiri Ward 3',
    household: 'HH-MG-07',
    conditions: 'Type 2 Diabetes',
    barriers: ['medicine_stockout'],
    adherence: 'partial',
    careStatus: 'active',
    chwKey: 'kavitha',
    bpSeries: [{ daysAgo: 8, sys: 132, dia: 84, pulse: 73, adh: 'taken' }],
    glucoseSeries: [
      { daysAgo: 22, val: 146, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 8, val: 184, ctx: 'post_meal', adh: 'partial' },
    ],
    missedAppts: 1,
    prevOutcome: 0,
    taskStatus: 'due_today',
    dueDaysOffset: 0,
    nextApptDaysOffset: 5,
  },
  {
    code: 'SL-1013',
    name: 'Radhika Nair',
    email: 'radhika.nair@swasthyaloop.org',
    lang: 'en',
    phone: '+91-90000-10013',
    age: 39,
    gender: 'Female',
    ward: 'Tadepalle Sector 1',
    household: 'HH-TD-05',
    conditions: 'Hypertension',
    barriers: [],
    adherence: 'adherent',
    careStatus: 'stabilized',
    chwKey: 'sunita',
    bpSeries: [
      { daysAgo: 15, sys: 118, dia: 76, pulse: 68, adh: 'taken' },
      { daysAgo: 5, sys: 120, dia: 78, pulse: 70, adh: 'taken' },
      { daysAgo: 1, sys: 116, dia: 74, pulse: 69, adh: 'taken' },
    ],
    glucoseSeries: [],
    missedAppts: 0,
    prevOutcome: 0,
    taskStatus: 'completed',
    dueDaysOffset: 12,
    nextApptDaysOffset: 18,
  },
  {
    code: 'SL-1014',
    name: 'Subba Rao Chowdary',
    email: 'subbarao.c@swasthyaloop.org',
    lang: 'te',
    phone: '+91-90000-10014',
    age: 69,
    gender: 'Male',
    ward: 'Mangalagiri Ward 4',
    household: 'HH-MG-01',
    conditions: 'Hypertension & Type 2 Diabetes',
    barriers: ['mobility_limitation', 'transport_cost'],
    adherence: 'partial',
    careStatus: 'needs_review',
    chwKey: 'kavitha',
    bpSeries: [
      { daysAgo: 28, sys: 150, dia: 92, pulse: 77, adh: 'taken' },
      { daysAgo: 18, sys: 156, dia: 96, pulse: 80, adh: 'partial' },
    ],
    glucoseSeries: [
      { daysAgo: 28, val: 155, ctx: 'fasting', adh: 'taken' },
      { daysAgo: 18, val: 196, ctx: 'post_meal', adh: 'partial' },
    ],
    missedAppts: 2,
    prevOutcome: 1,
    taskStatus: 'overdue',
    dueDaysOffset: -1,
    nextApptDaysOffset: 2,
  },
];

function seedDatabaseIfEmpty(db: Database.Database): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) return;

  const insertThreshold = db.prepare(`
    INSERT INTO facility_thresholds (
      id, bp_elevated_systolic, bp_elevated_diastolic, bp_urgent_systolic, bp_urgent_diastolic,
      glucose_fasting_high, glucose_post_meal_high, glucose_low, missing_data_days, last_reviewed_by
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertThreshold.run(
    DEFAULT_CLINICAL_THRESHOLDS.bpElevatedSystolic,
    DEFAULT_CLINICAL_THRESHOLDS.bpElevatedDiastolic,
    DEFAULT_CLINICAL_THRESHOLDS.bpUrgentSystolic,
    DEFAULT_CLINICAL_THRESHOLDS.bpUrgentDiastolic,
    DEFAULT_CLINICAL_THRESHOLDS.glucoseFastingHigh,
    DEFAULT_CLINICAL_THRESHOLDS.glucosePostMealHigh,
    DEFAULT_CLINICAL_THRESHOLDS.glucoseLow,
    DEFAULT_CLINICAL_THRESHOLDS.missingDataDays,
    DEFAULT_CLINICAL_THRESHOLDS.lastReviewedBy
  );

  const demoPasswordHash = hashPassword(DEMO_PASSWORD);
  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, preferred_language, phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const chwKavithaId = Number(
    insertUser.run(
      'asha.kavitha@swasthyaloop.org',
      demoPasswordHash,
      'Kavitha Reddy (ASHA)',
      'chw',
      'en',
      '+91-90000-00101'
    ).lastInsertRowid
  );
  const chwSunitaId = Number(
    insertUser.run(
      'anm.sunita@swasthyaloop.org',
      demoPasswordHash,
      'Sunita Verma (ANM)',
      'chw',
      'en',
      '+91-90000-00102'
    ).lastInsertRowid
  );
  const clinicianId = Number(
    insertUser.run(
      'dr.arvind@swasthyaloop.org',
      demoPasswordHash,
      'Dr. Arvind Nair',
      'clinician',
      'en',
      '+91-90000-00201'
    ).lastInsertRowid
  );

  const insertProfile = db.prepare(`
    INSERT INTO patient_profiles (
      user_id, patient_code, age, gender, village_ward, household_id,
      conditions, barriers_to_care, medication_adherence_status, care_status, abdm_abha_reference
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAssignment = db.prepare(`
    INSERT INTO health_worker_assignments (patient_id, chw_user_id, household_id, active)
    VALUES (?, ?, ?, 1)
  `);
  const insertMeasurement = db.prepare(`
    INSERT INTO health_measurements (
      patient_id, recorded_by_user_id, measurement_type, systolic, diastolic, pulse,
      glucose_mg_dl, glucose_context, adherence_reported, notes, measured_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertFollowUp = db.prepare(`
    INSERT INTO follow_up_tasks (
      patient_id, assigned_chw_id, priority_level, priority_score, priority_reasons,
      is_experimental_synthetic_model, status, due_date, outreach_outcome, outreach_channel, completed_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
  `);
  const insertAppointment = db.prepare(`
    INSERT INTO appointment_records (
      patient_id, clinician_id, scheduled_date, appointment_type, status, clinician_referral_notes
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertConsent = db.prepare(`
    INSERT INTO consent_records (
      patient_id, consent_scope, granted, granted_at, updated_by_user_id
    ) VALUES (?, ?, 1, datetime('now'), ?)
  `);
  const insertNotification = db.prepare(`
    INSERT INTO notification_logs (
      patient_id, recipient_user_id, channel, language, message, status
    ) VALUES (?, ?, ?, ?, ?, 'sent')
  `);
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (actor_user_id, actor_role, action, resource_type, resource_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const txn = db.transaction(() => {
    for (const spec of SYNTHETIC_COHORT) {
      const chwId = spec.chwKey === 'kavitha' ? chwKavithaId : chwSunitaId;
      const patientUserId = Number(
        insertUser.run(
          spec.email,
          demoPasswordHash,
          spec.name,
          'patient',
          spec.lang,
          spec.phone
        ).lastInsertRowid
      );

      const patientId = Number(
        insertProfile.run(
          patientUserId,
          spec.code,
          spec.age,
          spec.gender,
          spec.ward,
          spec.household,
          spec.conditions,
          JSON.stringify(spec.barriers),
          spec.adherence,
          spec.careStatus,
          null // ABDM ABHA reference kept null — future integration point only
        ).lastInsertRowid
      );

      insertAssignment.run(patientId, chwId, spec.household);

      for (const bp of spec.bpSeries) {
        insertMeasurement.run(
          patientId,
          chwId,
          'bp',
          bp.sys,
          bp.dia,
          bp.pulse,
          null,
          null,
          bp.adh,
          'Routine preventive care check',
          daysAgoIso(bp.daysAgo)
        );
      }

      for (const gl of spec.glucoseSeries) {
        insertMeasurement.run(
          patientId,
          patientUserId,
          'glucose',
          null,
          null,
          null,
          gl.val,
          gl.ctx,
          gl.adh,
          'Logged blood glucose reading',
          daysAgoIso(gl.daysAgo)
        );
      }

      const allDaysAgo = [
        ...spec.bpSeries.map((b) => b.daysAgo),
        ...spec.glucoseSeries.map((g) => g.daysAgo),
      ];
      const minDaysAgo = allDaysAgo.length > 0 ? Math.min(...allDaysAgo) : 30;
      const freq30 = allDaysAgo.filter((d) => d <= 30).length;

      const priority = computeFollowUpPriority({
        daysSinceLastMeasurement: minDaysAgo,
        missedAppointmentsCount: spec.missedAppts,
        measurementFrequency30d: freq30,
        previousFollowUpOutcomeScore: spec.prevOutcome,
        selfReportedBarriers: spec.barriers,
      });

      const dueDate =
        spec.dueDaysOffset < 0
          ? daysAgoIso(Math.abs(spec.dueDaysOffset))
          : daysAheadIso(spec.dueDaysOffset);

      insertFollowUp.run(
        patientId,
        chwId,
        priority.priorityLevel,
        priority.priorityScore,
        JSON.stringify(priority.explanations),
        spec.taskStatus,
        dueDate,
        spec.taskStatus === 'completed' ? 'Completed home check-in; patient continuing schedule.' : null,
        spec.taskStatus === 'completed' ? 'home_visit' : null,
        spec.taskStatus === 'completed' ? daysAgoIso(1) : null
      );

      // Historical missed appointments
      for (let m = 0; m < spec.missedAppts; m++) {
        insertAppointment.run(
          patientId,
          clinicianId,
          daysAgoIso(12 + m * 14),
          'routine_followup',
          'missed',
          null
        );
      }

      // Upcoming scheduled appointment
      insertAppointment.run(
        patientId,
        clinicianId,
        daysAheadIso(spec.nextApptDaysOffset),
        spec.careStatus === 'referred' ? 'referral' : 'routine_followup',
        'scheduled',
        spec.careStatus === 'referred'
          ? 'Clinician review requested for persistent elevated trend.'
          : null
      );

      // Consent records
      insertConsent.run(patientId, 'care_coordination', patientUserId);
      insertConsent.run(patientId, 'ai_follow_up_prioritization', patientUserId);
      insertConsent.run(patientId, 'multilingual_reminders', patientUserId);

      // Notification log
      const reminderMsg =
        spec.lang === 'te'
          ? `నమస్కారం ${spec.name}, మీ తదుపరి ఫాలో-అప్ పరీక్ష త్వరలో ఉంది.`
          : spec.lang === 'hi'
          ? `नमस्ते ${spec.name}, आपकी अगली फॉलो-अप जाँच जल्द निर्धारित है।`
          : `Hello ${spec.name}, your upcoming preventive care follow-up check is scheduled.`;
      insertNotification.run(patientId, patientUserId, 'in_app', spec.lang, reminderMsg);
    }

    insertAudit.run(
      clinicianId,
      'clinician',
      'SEED_SYNTHETIC_COHORT',
      'system',
      'cohort_14',
      'Initialized 14 synthetic non-identifiable patients for care-continuity prototype.'
    );
  });

  txn();
}
