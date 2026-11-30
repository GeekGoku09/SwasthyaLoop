import type {
  AssistantResponse,
  AuditLog,
  ClinicalThresholds,
  ConsentRecord,
  LanguageCode,
  NotificationLog,
  PatientDetailBundle,
  PatientOverviewRow,
  PriorityResult,
  User,
} from '../shared/types';

export interface AuthSession {
  token: string;
  user: User;
  patientId: number | null;
}

export interface DemoAccountInfo {
  role: 'chw' | 'clinician' | 'patient';
  label: string;
  name: string;
  email: string;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getDemoAccounts: () => apiRequest<{ accounts: DemoAccountInfo[] }>('/api/auth/demo-accounts'),

  demoLogin: (email: string) =>
    apiRequest<AuthSession>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  login: (email: string, password: string) =>
    apiRequest<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    preferredLanguage: LanguageCode;
    phone: string;
    age: number;
    gender: string;
    villageWard: string;
    conditions: string;
    barriersToCare: string[];
  }) =>
    apiRequest<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (
    token: string,
    payload: { preferredLanguage: LanguageCode; phone?: string }
  ) =>
    apiRequest<{ preferredLanguage: LanguageCode }>(
      '/api/preferences',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getPatients: (token: string) =>
    apiRequest<{ patients: PatientOverviewRow[] }>('/api/patients', {}, token),

  getPatientBundle: (token: string, patientId: number) =>
    apiRequest<PatientDetailBundle>(`/api/patients/${patientId}`, {}, token),

  createMeasurement: (
    token: string,
    payload: {
      patientId: number;
      measurementType: 'bp' | 'glucose';
      systolic?: number | null;
      diastolic?: number | null;
      pulse?: number | null;
      glucoseMgDl?: number | null;
      glucoseContext?: 'fasting' | 'post_meal' | 'random' | null;
      adherenceReported: 'taken' | 'partial' | 'missed';
      notes: string;
    }
  ) =>
    apiRequest<PatientDetailBundle>(
      '/api/measurements',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runPatientPrioritization: (token: string, patientId: number) =>
    apiRequest<{ priorityResult: PriorityResult; bundle: PatientDetailBundle }>(
      `/api/ai/prioritize/${patientId}`,
      { method: 'POST' },
      token
    ),

  runBatchPrioritization: (token: string) =>
    apiRequest<{ updatedCount: number }>('/api/ai/prioritize-all', { method: 'POST' }, token),

  recordOutreachOutcome: (
    token: string,
    taskId: number,
    payload: {
      status: 'pending' | 'due_today' | 'overdue' | 'completed' | 'escalated';
      outreachChannel: 'home_visit' | 'phone_call' | 'clinic_visit';
      outreachOutcome: string;
    }
  ) =>
    apiRequest<{ bundle: PatientDetailBundle }>(
      `/api/followups/${taskId}/outreach`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  submitClinicianReview: (
    token: string,
    patientId: number,
    payload: {
      careStatus: 'active' | 'needs_review' | 'referred' | 'stabilized';
      appointmentType: 'routine_followup' | 'clinician_review' | 'referral';
      scheduledDate: string;
      clinicianReferralNotes: string;
    }
  ) =>
    apiRequest<{ bundle: PatientDetailBundle }>(
      `/api/clinician/review/${patientId}`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateConsent: (
    token: string,
    patientId: number,
    payload: {
      consentScope: 'care_coordination' | 'ai_follow_up_prioritization' | 'multilingual_reminders';
      granted: boolean;
    }
  ) =>
    apiRequest<{ consents: ConsentRecord[] }>(
      `/api/consents/${patientId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getThresholds: (token: string) =>
    apiRequest<{ thresholds: ClinicalThresholds }>('/api/thresholds', {}, token),

  updateThresholds: (token: string, thresholds: Omit<ClinicalThresholds, 'lastReviewedBy' | 'updatedAt'>) =>
    apiRequest<{ thresholds: ClinicalThresholds }>(
      '/api/thresholds',
      { method: 'PUT', body: JSON.stringify(thresholds) },
      token
    ),

  askAssistant: (
    token: string,
    payload: { query: string; language: LanguageCode; patientId?: number }
  ) =>
    apiRequest<AssistantResponse>(
      '/api/assistant/ask',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getAuditLogs: (token: string) =>
    apiRequest<{ logs: AuditLog[] }>('/api/audit-logs', {}, token),

  getNotifications: (token: string) =>
    apiRequest<{ notifications: NotificationLog[] }>('/api/notifications', {}, token),
};
