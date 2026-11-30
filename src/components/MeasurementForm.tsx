import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import type { AdherenceStatus, GlucoseContext, LanguageCode, PatientDetailBundle } from '../shared/types';
import { UI_TRANSLATIONS } from '../shared/i18n';

interface MeasurementFormProps {
  token: string;
  patientId: number;
  patientName?: string;
  language: LanguageCode;
  onSuccess: (updatedBundle: PatientDetailBundle) => void;
}

export const MeasurementForm: React.FC<MeasurementFormProps> = ({
  token,
  patientId,
  patientName,
  language,
  onSuccess,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [measurementType, setMeasurementType] = useState<'bp' | 'glucose'>('bp');
  const [systolic, setSystolic] = useState('138');
  const [diastolic, setDiastolic] = useState('88');
  const [pulse, setPulse] = useState('76');
  const [glucoseMgDl, setGlucoseMgDl] = useState('146');
  const [glucoseContext, setGlucoseContext] = useState<GlucoseContext>('fasting');
  const [adherenceReported, setAdherenceReported] = useState<AdherenceStatus>('taken');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (measurementType === 'bp') {
      const sys = Number(systolic);
      const dia = Number(diastolic);
      const pul = pulse ? Number(pulse) : null;
      if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys <= dia) {
        setError('Please enter valid BP numbers where systolic is greater than diastolic.');
        return;
      }
      setSubmitting(true);
      try {
        const bundle = await api.createMeasurement(token, {
          patientId,
          measurementType: 'bp',
          systolic: sys,
          diastolic: dia,
          pulse: pul,
          adherenceReported,
          notes,
        });
        setSuccessMsg(`Saved blood pressure reading (${sys}/${dia} mmHg). Trend analysis updated.`);
        setNotes('');
        onSuccess(bundle);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save measurement.');
      } finally {
        setSubmitting(false);
      }
    } else {
      const glu = Number(glucoseMgDl);
      if (!Number.isFinite(glu) || glu < 30 || glu > 650) {
        setError('Please enter a valid glucose reading between 30 and 650 mg/dL.');
        return;
      }
      setSubmitting(true);
      try {
        const bundle = await api.createMeasurement(token, {
          patientId,
          measurementType: 'glucose',
          glucoseMgDl: glu,
          glucoseContext,
          adherenceReported,
          notes,
        });
        setSuccessMsg(`Saved blood glucose reading (${glu} mg/dL). Trend analysis updated.`);
        setNotes('');
        onSuccess(bundle);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save measurement.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {measurementType === 'bp' ? t.logBpTitle : t.logGlucoseTitle}
          </h3>
          {patientName && (
            <p className="text-xs text-slate-500 mt-0.5">Recording for {patientName}</p>
          )}
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Measurement type">
          <button
            type="button"
            role="tab"
            aria-selected={measurementType === 'bp'}
            onClick={() => setMeasurementType('bp')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              measurementType === 'bp'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Blood Pressure
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={measurementType === 'glucose'}
            onClick={() => setMeasurementType('glucose')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              measurementType === 'glucose'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Blood Glucose
          </button>
        </div>
      </div>

      {measurementType === 'bp' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="bp-systolic" className="block text-xs font-medium text-slate-700">
              {t.systolicLabel}
            </label>
            <input
              id="bp-systolic"
              type="number"
              min={60}
              max={260}
              required
              value={systolic}
              onChange={(e) => setSystolic(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
          <div>
            <label htmlFor="bp-diastolic" className="block text-xs font-medium text-slate-700">
              {t.diastolicLabel}
            </label>
            <input
              id="bp-diastolic"
              type="number"
              min={40}
              max={160}
              required
              value={diastolic}
              onChange={(e) => setDiastolic(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
          <div>
            <label htmlFor="bp-pulse" className="block text-xs font-medium text-slate-700">
              {t.pulseLabel}
            </label>
            <input
              id="bp-pulse"
              type="number"
              min={35}
              max={220}
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="glucose-value" className="block text-xs font-medium text-slate-700">
              {t.glucoseLabel}
            </label>
            <input
              id="glucose-value"
              type="number"
              min={30}
              max={650}
              required
              value={glucoseMgDl}
              onChange={(e) => setGlucoseMgDl(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
          <div>
            <label htmlFor="glucose-context" className="block text-xs font-medium text-slate-700">
              {t.contextLabel}
            </label>
            <select
              id="glucose-context"
              value={glucoseContext}
              onChange={(e) => setGlucoseContext(e.target.value as GlucoseContext)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            >
              <option value="fasting">Fasting (8+ hrs without food)</option>
              <option value="post_meal">Post-Meal (2 hrs after meal)</option>
              <option value="random">Random Check</option>
            </select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="adherence-select" className="block text-xs font-medium text-slate-700">
            {t.adherenceLabel}
          </label>
          <select
            id="adherence-select"
            value={adherenceReported}
            onChange={(e) => setAdherenceReported(e.target.value as AdherenceStatus)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          >
            <option value="taken">Taken as prescribed by doctor</option>
            <option value="partial">Partially taken / missed some doses</option>
            <option value="missed">Missed / ran out of supply</option>
          </select>
        </div>
        <div>
          <label htmlFor="measurement-notes" className="block text-xs font-medium text-slate-700">
            {t.notesLabel}
          </label>
          <input
            id="measurement-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Morning check after rest, transport barrier"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 pt-1">
        <p className="text-xs text-slate-500">
          Readings are logged for care-team coordination and trend review.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {submitting ? 'Saving...' : t.submitMeasurement}
        </button>
      </div>
    </form>
  );
};
