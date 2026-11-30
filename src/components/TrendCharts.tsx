import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClinicalThresholds, HealthMeasurement } from '../shared/types';
import { DEFAULT_CLINICAL_THRESHOLDS } from '../shared/aiEngine';

interface TrendChartsProps {
  measurements: HealthMeasurement[];
  thresholds?: ClinicalThresholds;
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export const TrendCharts: React.FC<TrendChartsProps> = ({
  measurements,
  thresholds = DEFAULT_CLINICAL_THRESHOLDS,
}) => {
  const sorted = [...measurements].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
  );

  const bpData = sorted
    .filter((m) => m.measurementType === 'bp' && m.systolic !== null && m.diastolic !== null)
    .map((m) => ({
      date: formatShortDate(m.measuredAt),
      systolic: m.systolic,
      diastolic: m.diastolic,
      pulse: m.pulse,
    }));

  const glucoseData = sorted
    .filter((m) => m.measurementType === 'glucose' && m.glucoseMgDl !== null)
    .map((m) => ({
      date: formatShortDate(m.measuredAt),
      glucose: m.glucoseMgDl,
      context: m.glucoseContext ?? 'random',
    }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Blood Pressure Trend (mmHg)
            </h3>
            <p className="text-xs text-slate-500">
              Dashed guide shows configurable facility review threshold ({thresholds.bpElevatedSystolic}/{thresholds.bpElevatedDiastolic} mmHg)
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">
            {bpData.length} checks
          </span>
        </div>

        {bpData.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            No blood pressure readings recorded yet.
          </div>
        ) : (
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bpData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[55, 200]} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine
                  y={thresholds.bpElevatedSystolic}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  y={thresholds.bpUrgentSystolic}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="systolic"
                  name="Systolic (mmHg)"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0F766E' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  name="Diastolic (mmHg)"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#1D4ED8' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Blood Glucose Trend (mg/dL)
            </h3>
            <p className="text-xs text-slate-500">
              Dashed guides show fasting ({thresholds.glucoseFastingHigh}) &amp; post-meal ({thresholds.glucosePostMealHigh}) review flags
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">
            {glucoseData.length} checks
          </span>
        </div>

        {glucoseData.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            No blood glucose readings recorded for this patient yet.
          </div>
        ) : (
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={glucoseData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[50, 280]} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine
                  y={thresholds.glucoseFastingHigh}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  y={thresholds.glucosePostMealHigh}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="glucose"
                  name="Glucose (mg/dL)"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#1D4ED8' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
};
