import React, { useEffect, useState } from 'react';
import { CheckCircle2, Globe2, Lock, ShieldCheck, Sliders } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAControls';
import { api } from '../lib/api';
import { LANGUAGE_LABELS, UI_TRANSLATIONS } from '../shared/i18n';
import type {
  AuditLog,
  ClinicalThresholds,
  ConsentRecord,
  LanguageCode,
  UserRole,
} from '../shared/types';

interface SettingsPageProps {
  token: string;
  role: UserRole;
  patientId: number | null;
  language: LanguageCode;
  thresholds: ClinicalThresholds;
  consents: ConsentRecord[];
  onLanguageChange: (lang: LanguageCode) => Promise<void>;
  onConsentsChange: (updated: ConsentRecord[]) => void;
  onThresholdsChange: (updated: ClinicalThresholds) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  token,
  role,
  patientId,
  language,
  thresholds,
  consents,
  onLanguageChange,
  onConsentsChange,
  onThresholdsChange,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(language);
  const [savingLang, setSavingLang] = useState(false);
  const [langSaved, setLangSaved] = useState(false);

  // Threshold form state (clinician editable)
  const [formThresholds, setFormThresholds] = useState(thresholds);
  const [savingThresholds, setSavingThresholds] = useState(false);
  const [thresholdsSaved, setThresholdsSaved] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedLang(language);
  }, [language]);

  useEffect(() => {
    setFormThresholds(thresholds);
  }, [thresholds]);

  useEffect(() => {
    api
      .getAuditLogs(token)
      .then((res) => setAuditLogs(res.logs))
      .catch(() => {});
  }, [token]);

  const handleSaveLang = async () => {
    setSavingLang(true);
    setLangSaved(false);
    setError(null);
    try {
      await onLanguageChange(selectedLang);
      setLangSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save language preference.');
    } finally {
      setSavingLang(false);
    }
  };

  const handleToggleConsent = async (
    scope: ConsentRecord['consentScope'],
    nextGranted: boolean
  ) => {
    if (!patientId) return;
    setError(null);
    try {
      const res = await api.updateConsent(token, patientId, {
        consentScope: scope,
        granted: nextGranted,
      });
      onConsentsChange(res.consents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update consent.');
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'clinician') return;
    setSavingThresholds(true);
    setThresholdsSaved(false);
    setError(null);
    try {
      const res = await api.updateThresholds(token, {
        bpElevatedSystolic: Number(formThresholds.bpElevatedSystolic),
        bpElevatedDiastolic: Number(formThresholds.bpElevatedDiastolic),
        bpUrgentSystolic: Number(formThresholds.bpUrgentSystolic),
        bpUrgentDiastolic: Number(formThresholds.bpUrgentDiastolic),
        glucoseFastingHigh: Number(formThresholds.glucoseFastingHigh),
        glucosePostMealHigh: Number(formThresholds.glucosePostMealHigh),
        glucoseLow: Number(formThresholds.glucoseLow),
        missingDataDays: Number(formThresholds.missingDataDays),
      });
      onThresholdsChange(res.thresholds);
      setThresholdsSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update facility thresholds.');
    } finally {
      setSavingThresholds(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">{t.navSettings}</h2>
        <p className="text-xs text-slate-500">
          Multilingual interface preferences, patient consent governance, configurable facility
          thresholds, and audit logs.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Language Selection */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Globe2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              Language Selection (English / हिन्दी / తెలుగు)
            </h3>
          </div>
          <div className="space-y-2.5">
            {(['en', 'hi', 'te'] as LanguageCode[]).map((code) => (
              <label
                key={code}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm cursor-pointer transition-colors ${
                  selectedLang === code
                    ? 'border-teal-700 bg-teal-50/60 font-semibold text-slate-900'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{LANGUAGE_LABELS[code]}</span>
                <input
                  type="radio"
                  name="language-choice"
                  value={code}
                  checked={selectedLang === code}
                  onChange={() => setSelectedLang(code)}
                  className="text-teal-700 focus:ring-teal-700"
                />
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            {langSaved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Saved
              </span>
            ) : (
              <span className="text-xs text-slate-500">Applies across dashboard &amp; assistant</span>
            )}
            <button
              type="button"
              disabled={savingLang}
              onClick={handleSaveLang}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {savingLang ? 'Saving...' : t.savePreferences}
            </button>
          </div>
        </section>

        {/* PWA & ABDM Future Integration */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              PWA Readiness &amp; ABDM Interoperability Notice
            </h3>
          </div>
          <div className="space-y-3 text-xs text-slate-600">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <p className="font-semibold text-slate-800">Installable Offline-Ready App</p>
                <p className="text-slate-500">Web App Manifest &amp; service worker enabled</p>
              </div>
              <PWAInstallButton variant="card" />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
              <p className="font-semibold text-slate-800">
                ABDM (Ayushman Bharat Digital Mission) — Future Integration Point
              </p>
              <p className="leading-relaxed text-slate-600">
                Schema slots (`abdm_abha_reference`) are reserved for future ABHA consent-artifact
                integration. Live ABDM sandbox APIs are intentionally not connected in this
                hackathon prototype.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Consent Controls (when viewing a patient profile) */}
      {consents.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">{t.consentTitle}</h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {consents.map((c) => (
              <label
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-4 cursor-pointer hover:bg-slate-50"
              >
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-900 capitalize">
                    {c.consentScope.replace(/_/g, ' ')}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {c.granted ? 'Granted by patient' : 'Revoked — AI/reminders paused'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={c.granted}
                  onChange={(e) => handleToggleConsent(c.consentScope, e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Configurable Facility Thresholds */}
      <form
        onSubmit={handleSaveThresholds}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Configurable Facility Protocol Thresholds
              </h3>
              <p className="text-xs text-slate-500">
                Last reviewed by: {thresholds.lastReviewedBy}. Editable only by qualified clinicians.
              </p>
            </div>
          </div>
          {role !== 'clinician' && (
            <span className="text-xs font-medium text-slate-500">Read-only ({role} role)</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="th-bp-elev-sys" className="block text-xs font-medium text-slate-700">
              Elevated BP Systolic
            </label>
            <input
              id="th-bp-elev-sys"
              type="number"
              disabled={role !== 'clinician'}
              value={formThresholds.bpElevatedSystolic}
              onChange={(e) =>
                setFormThresholds({ ...formThresholds, bpElevatedSystolic: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="th-bp-urg-sys" className="block text-xs font-medium text-slate-700">
              Urgent Review BP Systolic
            </label>
            <input
              id="th-bp-urg-sys"
              type="number"
              disabled={role !== 'clinician'}
              value={formThresholds.bpUrgentSystolic}
              onChange={(e) =>
                setFormThresholds({ ...formThresholds, bpUrgentSystolic: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="th-glu-fast" className="block text-xs font-medium text-slate-700">
              Fasting Glucose Flag
            </label>
            <input
              id="th-glu-fast"
              type="number"
              disabled={role !== 'clinician'}
              value={formThresholds.glucoseFastingHigh}
              onChange={(e) =>
                setFormThresholds({ ...formThresholds, glucoseFastingHigh: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label htmlFor="th-missing-days" className="block text-xs font-medium text-slate-700">
              Missing Data Window (days)
            </label>
            <input
              id="th-missing-days"
              type="number"
              disabled={role !== 'clinician'}
              value={formThresholds.missingDataDays}
              onChange={(e) =>
                setFormThresholds({ ...formThresholds, missingDataDays: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-sm disabled:bg-slate-50"
            />
          </div>
        </div>

        {role === 'clinician' && (
          <div className="flex items-center justify-between pt-2">
            {thresholdsSaved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Thresholds updated
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                Subject to facility medical officer approval
              </span>
            )}
            <button
              type="submit"
              disabled={savingThresholds}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {savingThresholds ? 'Saving...' : 'Update Thresholds'}
            </button>
          </div>
        )}
      </form>

      {/* Audit Log Viewer */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">Security &amp; Care Audit Trail</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Timestamp</th>
                <th className="py-2 pr-4 font-medium">Actor</th>
                <th className="py-2 pr-4 font-medium">Action</th>
                <th className="py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.slice(0, 12).map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2 pr-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 pr-4 text-slate-800">
                    {log.actorName} ({log.actorRole})
                  </td>
                  <td className="py-2 pr-4 font-mono-tabular font-semibold text-slate-700">
                    {log.action}
                  </td>
                  <td className="py-2 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
