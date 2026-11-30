export type UserRole = 'patient' | 'chw' | 'clinician';
export type LanguageCode = 'en' | 'hi' | 'te';
export type PriorityLevel = 'high' | 'medium' | 'low';
export type MeasurementType = 'bp' | 'glucose';
export type GlucoseContext = 'fasting' | 'post_meal' | 'random';
export type AdherenceStatus = 'taken' | 'partial' | 'missed';
export type FollowUpStatus = 'pending' | 'due_today' | 'overdue' | 'completed' | 'escalated';
export type AppointmentStatus = 'scheduled' | 'completed' | 'missed' | 'rescheduled';
export type CareStatus = 'active' | 'needs_review' | 'referred' | 'stabilized';

export interface User {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  phone: string;
  createdAt: string;
}

export interface PatientProfile {
  id: number;
  userId: number;
  patientCode: string;
  fullName: string;
  email: string;
  phone: string;
  preferredLanguage: LanguageCode;
  age: number;
  gender: string;
  villageWard: string;
  householdId: string;
  conditions: string;
  barriersToCare: string[];
  medicationAdherenceStatus: 'adherent' | 'partial' | 'missed';
  careStatus: CareStatus;
  abdmAbhaReference: string | null;
  assignedChwId: number | null;
  assignedChwName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HealthMeasurement {
  id: number;
  patientId: number;
  recordedByUserId: number;
  recordedByName?: string;
  measurementType: MeasurementType;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  glucoseMgDl: number | null;
  glucoseContext: GlucoseContext | null;
  adherenceReported: AdherenceStatus;
  notes: string;
  measuredAt: string;
}

export interface FollowUpTask {
  id: number;
  patientId: number;
  assignedChwId: number;
  priorityLevel: PriorityLevel;
  priorityScore: number;
  priorityReasons: string[];
  isExperimentalSyntheticModel: boolean;
  status: FollowUpStatus;
  dueDate: string;
  outreachOutcome: string | null;
  outreachChannel: 'home_visit' | 'phone_call' | 'clinic_visit' | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentRecord {
  id: number;
  patientId: number;
  clinicianId: number;
  clinicianName?: string;
  scheduledDate: string;
  appointmentType: 'routine_followup' | 'chw_outreach' | 'clinician_review' | 'referral';
  status: AppointmentStatus;
  clinicianReferralNotes: string | null;
  createdAt: string;
}

export interface ConsentRecord {
  id: number;
  patientId: number;
  consentScope: 'care_coordination' | 'ai_follow_up_prioritization' | 'multilingual_reminders';
  granted: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
  updatedByUserId: number;
}

export interface HealthWorkerAssignment {
  id: number;
  patientId: number;
  chwUserId: number;
  householdId: string;
  assignedAt: string;
  active: boolean;
}

export interface AuditLog {
  id: number;
  actorUserId: number;
  actorName?: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt: string;
}

export interface NotificationLog {
  id: number;
  patientId: number;
  recipientUserId: number;
  channel: 'in_app' | 'sms_simulated' | 'voice_reminder_simulated';
  language: LanguageCode;
  message: string;
  status: 'queued' | 'sent' | 'acknowledged';
  createdAt: string;
}

export interface ClinicalThresholds {
  bpElevatedSystolic: number;
  bpElevatedDiastolic: number;
  bpUrgentSystolic: number;
  bpUrgentDiastolic: number;
  glucoseFastingHigh: number;
  glucosePostMealHigh: number;
  glucoseLow: number;
  missingDataDays: number;
  lastReviewedBy: string;
  updatedAt: string;
}

export interface PriorityInput {
  daysSinceLastMeasurement: number;
  missedAppointmentsCount: number;
  measurementFrequency30d: number;
  previousFollowUpOutcomeScore: 0 | 1 | 2;
  selfReportedBarriers: string[];
}

export interface PriorityResult {
  priorityLevel: PriorityLevel;
  priorityScore: number;
  explanations: string[];
  modelType: string;
  experimentalNotice: string;
  featureBreakdown: Array<{
    feature: string;
    value: string | number;
    contribution: number;
  }>;
}

export interface TrendFlag {
  code: string;
  severity: 'info' | 'attention' | 'urgent_review';
  title: string;
  description: string;
}

export interface TrendAnalysisResult {
  totalReadings: number;
  bpReadingsCount: number;
  glucoseReadingsCount: number;
  daysSinceLastMeasurement: number | null;
  missingDataDetected: boolean;
  latestBp: { systolic: number; diastolic: number; pulse: number | null; measuredAt: string } | null;
  latestGlucose: { value: number; context: GlucoseContext | null; measuredAt: string } | null;
  averageBp: { systolic: number; diastolic: number } | null;
  averageGlucose: number | null;
  bpSystolicSlopePerReading: number | null;
  glucoseSlopePerReading: number | null;
  flags: TrendFlag[];
  clinicianSummary: string;
  thresholdReviewNotice: string;
}

export interface PatientOverviewRow {
  patient: PatientProfile;
  latestBp: { systolic: number; diastolic: number; measuredAt: string } | null;
  latestGlucose: { value: number; context: GlucoseContext | null; measuredAt: string } | null;
  daysSinceLastMeasurement: number | null;
  missedAppointmentsCount: number;
  measurementFrequency30d: number;
  followUpTask: FollowUpTask | null;
  nextAppointment: AppointmentRecord | null;
  trendFlagsCount: number;
  urgentFlagPresent: boolean;
  aiConsentGranted: boolean;
}

export interface PatientDetailBundle {
  patient: PatientProfile;
  measurements: HealthMeasurement[];
  followUpTasks: FollowUpTask[];
  appointments: AppointmentRecord[];
  consents: ConsentRecord[];
  notifications: NotificationLog[];
  trendAnalysis: TrendAnalysisResult;
  latestPriority: PriorityResult;
}

export interface AssistantResponse {
  language: LanguageCode;
  topic: string;
  answer: string;
  safetyNotice: string;
  guardrailTriggered: boolean;
  suggestedFollowUpQuestions: string[];
}
