import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, FileText, Stethoscope } from 'lucide-react';
import {
  CareStatusLabel,
  FollowUpStatusLabel,
  PriorityBadge,
  TrendFlagSeverityTag,
} from '../components/StatusLabel';
import { TrendCharts } from '../components/TrendCharts';
import { api } from '../lib/api';
import type {
  CareStatus,
  ClinicalThresholds,
  PatientDetailBundle,
  PatientOverviewRow,
} from '../shared/types';

interface ClinicianWorkspaceProps {
  token: string;
  subRoute: 'dashboard' | 'summary';
  patients: PatientOverviewRow[];
  selectedBundle: PatientDetailBundle | null;
  thresholds: ClinicalThresholds;
  onSelectPatientSummary: (patientId: number) => void;
  onBundleUpdated: (updated: PatientDetailBundle) => void;
  onRefreshPatients: () => Promise<void>;
  onNavigate: (path: string) => void;
}

export const ClinicianWorkspace: React.FC<ClinicianWorkspaceProps> = ({
  token,
  subRoute,
  patients,
  selectedBundle,
  thresholds,
  onSelectPatientSummary,
  onBundleUpdated,
  onRefreshPatients,
  onNavigate,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CareStatus>('all');
  const [careStatus, setCareStatus] = useState<CareStatus>('referred');
  const [appointmentType, setAppointmentType] = useState<'routine_followup' | 'clinician_review' | 'referral'>('referral');
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date(Date.now() + 5 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [referralNotes, setReferralNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const needsReviewCount = patients.filter((p) => p.patient.careStatus === 'needs_review').length;
  const referredCount = patients.filter((p) => p.patient.careStatus === 'referred').length;
  const urgentFlagCount = patients.filter((p) => p.urgentFlagPresent).length;
  const stabilizedCount = patients.filter((p) => p.patient.careStatus === 'stabilized').length;

  const filtered = patients.filter(
    (row) => statusFilter === 'all' || row.patient.careStatus === statusFilter
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) return;
    setError(null);
    setSavedNotice(null);
    setSaving(true);
    try {
      const res = await api.submitClinicianReview(token, selectedBundle.patient.id, {
        careStatus,
        appointmentType,
        scheduledDate: new Date(`${scheduledDate}T10:00:00.000Z`).toISOString(),
        clinicianReferralNotes: referralNotes.trim(),
      });
      onBundleUpdated(res.bundle);
      await onRefreshPatients();
      setSavedNotice('Clinician care review & referral recommendation recorded.');
      setReferralNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setSaving(false);
    }
  };

  if (subRoute === 'summary' && selectedBundle) {
    const { patient, measurements, followUpTasks, appointments, trendAnalysis, latestPriority } =
      selectedBundle;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/clinician')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Clinician Cohort Overview
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <CareStatusLabel status={patient.careStatus} />
            {followUpTasks[0] && (
              <PriorityBadge
                level={followUpTasks[0].priorityLevel}
                score={followUpTasks[0].priorityScore}
              />
            )}
          </div>
        </div>

        {/* Patient Summary Header + AI Care Summary */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="font-mono-tabular text-xs text-slate-500">
                {patient.patientCode} · {patient.villageWard} · Household {patient.householdId}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                {patient.fullName} ({patient.age}y, {patient.gender})
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Conditions: {patient.conditions} · Medication Continuity:{' '}
                <span className="font-semibold capitalize">{patient.medicationAdherenceStatus}</span> ·
                Assigned ASHA: {patient.assignedChwName ?? 'Unassigned'}
              </p>
            </div>
            <div className="text-right font-mono-tabular text-xs text-slate-500">
              <p>BP Avg: {trendAnalysis.averageBp ? `${trendAnalysis.averageBp.systolic}/${trendAnalysis.averageBp.diastolic} mmHg` : '—'}</p>
              <p>Glucose Avg: {trendAnalysis.averageGlucose ? `${trendAnalysis.averageGlucose} mg/dL` : '—'}</p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Care-Continuity Summary (For Clinician Review)
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{trendAnalysis.clinicianSummary}</p>
            <p className="text-[11px] text-slate-500">
              {trendAnalysis.thresholdReviewNotice} {latestPriority.experimentalNotice}
            </p>
          </div>

          {trendAnalysis.flags.length > 0 && (
            <div className="divide-y divide-slate-100">
              {trendAnalysis.flags.map((flag) => (
                <div
                  key={flag.code}
                  className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{flag.title}</p>
                    <p className="text-xs text-slate-600">{flag.description}</p>
                  </div>
                  <TrendFlagSeverityTag severity={flag.severity} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Measurement Trend Visualizations */}
        <TrendCharts measurements={measurements} thresholds={thresholds} />

        {/* Follow-Up History & Clinician Review Form */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
              Outreach &amp; Appointment History
            </h3>
            <div className="space-y-3">
              {followUpTasks.map((task) => (
                <div key={task.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      ASHA Follow-Up Task
                    </span>
                    <FollowUpStatusLabel status={task.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {task.outreachOutcome ?? 'Outreach pending completion.'}
                  </p>
                </div>
              ))}
              {appointments.map((appt) => (
                <div key={appt.id} className="flex items-start justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800 capitalize">
                      {appt.appointmentType.replace('_', ' ')} ({appt.status})
                    </p>
                    {appt.clinicianReferralNotes && (
                      <p className="mt-0.5 text-slate-600">{appt.clinicianReferralNotes}</p>
                    )}
                  </div>
                  <span className="font-mono-tabular text-slate-500 shrink-0">
                    {new Date(appt.scheduledDate).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <form
            onSubmit={handleSubmitReview}
            className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Stethoscope className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Clinician Referral &amp; Status Management
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="clinician-care-status" className="block text-xs font-medium text-slate-700">
                  Patient Care Status
                </label>
                <select
                  id="clinician-care-status"
                  value={careStatus}
                  onChange={(e) => setCareStatus(e.target.value as CareStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="needs_review">Needs Clinician Review</option>
                  <option value="referred">Referred to PHC / Specialist</option>
                  <option value="active">Active Monitoring</option>
                  <option value="stabilized">On Schedule / Stabilized</option>
                </select>
              </div>
              <div>
                <label htmlFor="clinician-appt-type" className="block text-xs font-medium text-slate-700">
                  Follow-Up Action Type
                </label>
                <select
                  id="clinician-appt-type"
                  value={appointmentType}
                  onChange={(e) =>
                    setAppointmentType(
                      e.target.value as 'routine_followup' | 'clinician_review' | 'referral'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="referral">PHC / Specialist Referral</option>
                  <option value="clinician_review">In-Clinic Evaluation</option>
                  <option value="routine_followup">Routine Follow-Up</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="clinician-date" className="block text-xs font-medium text-slate-700">
                Scheduled Review Date
              </label>
              <input
                id="clinician-date"
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm"
              />
            </div>

            <div>
              <label htmlFor="clinician-notes" className="block text-xs font-medium text-slate-700">
                Clinician Review &amp; Referral Notes
              </label>
              <textarea
                id="clinician-notes"
                rows={3}
                required
                value={referralNotes}
                onChange={(e) => setReferralNotes(e.target.value)}
                placeholder="Document clinical evaluation plan or PHC referral guidance..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {savedNotice && (
              <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{savedNotice}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !referralNotes.trim()}
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? 'Recording Review...' : 'Save Clinician Review & Schedule'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Clinician Dashboard Cohort Table
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            PHC Clinician Review Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            Cohort longitudinal trends, configurable threshold alerts, and referral oversight
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/settings')}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          Configure Clinical Thresholds
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Needs Clinician Review</p>
          <p className="font-mono-tabular text-2xl font-bold text-red-700">{needsReviewCount}</p>
          <p className="text-xs text-slate-500">Patients flagged for review</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Urgent Threshold Flags</p>
          <p className="font-mono-tabular text-2xl font-bold text-amber-700">{urgentFlagCount}</p>
          <p className="text-xs text-slate-500">
            BP &ge; {thresholds.bpUrgentSystolic}/{thresholds.bpUrgentDiastolic} or Low Glucose
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Active Referrals</p>
          <p className="font-mono-tabular text-2xl font-bold text-blue-700">{referredCount}</p>
          <p className="text-xs text-slate-500">Scheduled PHC / specialist review</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">On Schedule</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-700">{stabilizedCount}</p>
          <p className="text-xs text-slate-500">Within facility protocol targets</p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Cohort Patient Summaries</h3>
          <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
            {(['all', 'needs_review', 'referred', 'active', 'stabilized'] as const).map((st) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 px-4 font-medium">ID</th>
                <th className="py-3 px-4 font-medium">Patient</th>
                <th className="py-3 px-4 font-medium">Latest BP</th>
                <th className="py-3 px-4 font-medium">Latest Glucose</th>
                <th className="py-3 px-4 font-medium">AI Outreach Priority</th>
                <th className="py-3 px-4 font-medium">Care Status</th>
                <th className="py-3 px-4 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.patient.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-600">
                    {row.patient.patientCode}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{row.patient.fullName}</p>
                    <p className="text-slate-500">
                      {row.patient.age}y · {row.patient.conditions}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900">
                    {row.latestBp ? `${row.latestBp.systolic}/${row.latestBp.diastolic}` : '—'}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-slate-700">
                    {row.latestGlucose ? `${row.latestGlucose.value} mg/dL` : '—'}
                  </td>
                  <td className="py-3 px-4">
                    {row.followUpTask ? (
                      <PriorityBadge level={row.followUpTask.priorityLevel} />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <CareStatusLabel status={row.patient.careStatus} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectPatientSummary(row.patient.id)}
                      className="rounded-md border border-teal-700 bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      Review Summary
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
