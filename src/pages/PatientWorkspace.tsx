import React, { useState } from 'react';
import { Bell, CalendarClock, CheckCircle2, HeartPulse, PlusCircle } from 'lucide-react';
import { MeasurementForm } from '../components/MeasurementForm';
import { MultilingualAssistant } from '../components/MultilingualAssistant';
import { CareStatusLabel, TrendFlagSeverityTag } from '../components/StatusLabel';
import { TrendCharts } from '../components/TrendCharts';
import { REVIEWED_EDUCATION_ARTICLES, UI_TRANSLATIONS } from '../shared/i18n';
import type { ClinicalThresholds, LanguageCode, PatientDetailBundle } from '../shared/types';

interface PatientWorkspaceProps {
  token: string;
  subRoute: 'dashboard' | 'measure' | 'trends' | 'reminders';
  bundle: PatientDetailBundle | null;
  thresholds: ClinicalThresholds;
  language: LanguageCode;
  loading: boolean;
  onNavigate: (path: string) => void;
  onBundleUpdated: (updated: PatientDetailBundle) => void;
}

export const PatientWorkspace: React.FC<PatientWorkspaceProps> = ({
  token,
  subRoute,
  bundle,
  thresholds,
  language,
  loading,
  onNavigate,
  onBundleUpdated,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [selectedGuideId, setSelectedGuideId] = useState<string>(REVIEWED_EDUCATION_ARTICLES[0].id);

  if (loading && !bundle) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Unable to load patient profile.</p>
      </div>
    );
  }

  const { patient, measurements, appointments, notifications, trendAnalysis } = bundle;
  const nextAppt = appointments.find((a) => a.status === 'scheduled');
  const recentMeasurements = [...measurements].reverse().slice(0, 8);
  const activeGuide =
    REVIEWED_EDUCATION_ARTICLES.find((a) => a.id === selectedGuideId) ??
    REVIEWED_EDUCATION_ARTICLES[0];

  if (subRoute === 'measure') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{t.navMeasure}</h2>
            <p className="text-xs text-slate-500">
              {patient.patientCode} · {patient.conditions} · Assigned ASHA: {patient.assignedChwName ?? 'PHC Team'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/patient/trends')}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View {t.navTrends}
          </button>
        </div>

        <MeasurementForm
          token={token}
          patientId={patient.id}
          patientName={patient.fullName}
          language={language}
          onSuccess={onBundleUpdated}
        />

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Recent Logged Checks</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Type</th>
                  <th className="py-2 pr-4 font-medium">Reading</th>
                  <th className="py-2 pr-4 font-medium">Medication</th>
                  <th className="py-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentMeasurements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono-tabular text-slate-600">
                      {new Date(m.measuredAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">
                      {m.measurementType === 'bp' ? 'Blood Pressure' : `Glucose (${m.glucoseContext ?? 'random'})`}
                    </td>
                    <td className="py-2.5 pr-4 font-mono-tabular font-semibold text-slate-900">
                      {m.measurementType === 'bp'
                        ? `${m.systolic}/${m.diastolic} mmHg`
                        : `${m.glucoseMgDl} mg/dL`}
                    </td>
                    <td className="py-2.5 pr-4 capitalize text-slate-600">{m.adherenceReported}</td>
                    <td className="py-2.5 text-slate-500">{m.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  if (subRoute === 'trends') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{t.navTrends}</h2>
            <p className="text-xs text-slate-500">{trendAnalysis.thresholdReviewNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/patient/measure')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {t.navMeasure}
          </button>
        </div>

        <TrendCharts measurements={measurements} thresholds={thresholds} />

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Trend Observations &amp; Flags</h3>
          {trendAnalysis.flags.length === 0 ? (
            <p className="text-xs text-slate-600">
              No elevated or missing-data flags triggered under current facility thresholds.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {trendAnalysis.flags.map((flag) => (
                <div key={flag.code} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{flag.title}</p>
                    <p className="text-xs text-slate-600">{flag.description}</p>
                  </div>
                  <TrendFlagSeverityTag severity={flag.severity} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (subRoute === 'reminders') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">{t.upcomingAppointments}</h2>
          <p className="text-xs text-slate-500">
            Track scheduled PHC visits, missed follow-ups, and care-team outreach reminders.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CalendarClock className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Appointment History</h3>
            </div>
            {appointments.length === 0 ? (
              <p className="text-xs text-slate-500">No appointments scheduled.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {appointments.map((appt) => (
                  <div key={appt.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 capitalize">
                        {appt.appointmentType.replace('_', ' ')}
                      </span>
                      <span
                        className={`font-mono-tabular text-xs font-semibold capitalize ${
                          appt.status === 'missed'
                            ? 'text-red-700'
                            : appt.status === 'scheduled'
                            ? 'text-teal-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {appt.status}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      {new Date(appt.scheduledDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {appt.clinicianName}
                    </p>
                    {appt.clinicianReferralNotes && (
                      <p className="text-xs text-slate-600">{appt.clinicianReferralNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bell className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Multilingual Notification Log</h3>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No reminders dispatched yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 space-y-1">
                    <p className="text-sm text-slate-800">{n.message}</p>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      {n.channel.replace(/_/g, ' ')} · {n.language.toUpperCase()} ·{' '}
                      {new Date(n.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // Default: Patient Dashboard
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {patient.patientCode} · {patient.villageWard} · Household {patient.householdId}
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {t.patientGreeting}: {patient.fullName}
          </h2>
          <p className="text-xs text-slate-600">
            Program: {patient.conditions} · Assigned ASHA: {patient.assignedChwName ?? 'PHC Team'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <CareStatusLabel status={patient.careStatus} />
          <button
            type="button"
            onClick={() => onNavigate('/patient/measure')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            {t.navMeasure}
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t.latestBp}</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900">
            {trendAnalysis.latestBp
              ? `${trendAnalysis.latestBp.systolic}/${trendAnalysis.latestBp.diastolic}`
              : '—'}
          </p>
          <p className="text-xs text-slate-500">
            {trendAnalysis.latestBp
              ? `mmHg · ${new Date(trendAnalysis.latestBp.measuredAt).toLocaleDateString('en-IN')}`
              : 'No BP check logged'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t.latestGlucose}</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900">
            {trendAnalysis.latestGlucose ? `${trendAnalysis.latestGlucose.value}` : '—'}
          </p>
          <p className="text-xs text-slate-500">
            {trendAnalysis.latestGlucose
              ? `mg/dL (${trendAnalysis.latestGlucose.context ?? 'random'})`
              : 'No glucose check logged'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t.nextFollowUp}</p>
          <p className="font-mono-tabular text-xl font-bold text-slate-900">
            {nextAppt
              ? new Date(nextAppt.scheduledDate).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })
              : 'Not Set'}
          </p>
          <p className="text-xs text-slate-500">
            {nextAppt ? nextAppt.appointmentType.replace('_', ' ') : 'Contact ASHA worker'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">{t.medicationStatus}</p>
          <p className="text-xl font-bold capitalize text-slate-900">
            {patient.medicationAdherenceStatus}
          </p>
          <p className="text-xs text-slate-500">Self-reported continuity</p>
        </div>
      </div>

      {/* Assistant + Reviewed Education */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MultilingualAssistant token={token} language={language} patientId={patient.id} />
        </div>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">{t.educationTitle}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Clinician-reviewed preventive self-care references
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {REVIEWED_EDUCATION_ARTICLES.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => setSelectedGuideId(art.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeGuide.id === art.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {art.category.split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 pt-1">
            <h4 className="text-sm font-semibold text-slate-900">{activeGuide.title[language]}</h4>
            <p className="text-xs leading-relaxed text-slate-600">{activeGuide.summary[language]}</p>
            <ul className="space-y-2 pt-1">
              {activeGuide.bullets[language].map((b) => (
                <li key={b} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
