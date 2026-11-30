import React, { useState } from 'react';
import {
  Activity,
  Brain,
  CheckCircle2,
  Home,
  Search,
  Sparkles,
} from 'lucide-react';
import { MeasurementForm } from '../components/MeasurementForm';
import {
  CareStatusLabel,
  FollowUpStatusLabel,
  PriorityBadge,
  TrendFlagSeverityTag,
} from '../components/StatusLabel';
import { TrendCharts } from '../components/TrendCharts';
import { api } from '../lib/api';
import type {
  ClinicalThresholds,
  LanguageCode,
  PatientDetailBundle,
  PatientOverviewRow,
  PriorityLevel,
  PriorityResult,
} from '../shared/types';

interface ChwWorkspaceProps {
  token: string;
  subRoute: 'dashboard' | 'patients' | 'queue';
  patients: PatientOverviewRow[];
  selectedBundle: PatientDetailBundle | null;
  thresholds: ClinicalThresholds;
  language: LanguageCode;
  loading: boolean;
  onSelectPatient: (patientId: number) => void;
  onBundleUpdated: (updated: PatientDetailBundle) => void;
  onRefreshPatients: () => Promise<void>;
  onNavigate: (path: string) => void;
}

export const ChwWorkspace: React.FC<ChwWorkspaceProps> = ({
  token,
  subRoute,
  patients,
  selectedBundle,
  thresholds,
  language,
  loading,
  onSelectPatient,
  onBundleUpdated,
  onRefreshPatients,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');
  const [runningAi, setRunningAi] = useState(false);
  const [runningBatch, setRunningBatch] = useState(false);
  const [latestAiResult, setLatestAiResult] = useState<PriorityResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Outreach form state
  const [outreachChannel, setOutreachChannel] = useState<'home_visit' | 'phone_call' | 'clinic_visit'>('home_visit');
  const [outreachStatus, setOutreachStatus] = useState<'completed' | 'escalated' | 'pending'>('completed');
  const [outreachOutcome, setOutreachOutcome] = useState('');
  const [outreachSaving, setOutreachSaving] = useState(false);
  const [outreachFeedback, setOutreachFeedback] = useState<string | null>(null);

  const dueTodayCount = patients.filter((p) => p.followUpTask?.status === 'due_today').length;
  const overdueCount = patients.filter((p) => p.followUpTask?.status === 'overdue').length;
  const missingDataCount = patients.filter(
    (p) =>
      p.daysSinceLastMeasurement === null ||
      p.daysSinceLastMeasurement > thresholds.missingDataDays
  ).length;
  const completedCount = patients.filter((p) => p.followUpTask?.status === 'completed').length;

  // Household grouping
  const households = Array.from(
    patients.reduce((map, row) => {
      const list = map.get(row.patient.householdId) ?? [];
      list.push(row);
      map.set(row.patient.householdId, list);
      return map;
    }, new Map<string, PatientOverviewRow[]>())
  );

  const filteredPatients = patients.filter((row) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      row.patient.fullName.toLowerCase().includes(q) ||
      row.patient.patientCode.toLowerCase().includes(q) ||
      row.patient.villageWard.toLowerCase().includes(q) ||
      row.patient.householdId.toLowerCase().includes(q);
    const matchesPriority =
      priorityFilter === 'all' || row.followUpTask?.priorityLevel === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  const sortedQueue = [...filteredPatients].sort(
    (a, b) => (b.followUpTask?.priorityScore ?? 0) - (a.followUpTask?.priorityScore ?? 0)
  );

  const handleRunPrioritization = async (patientId: number) => {
    setAiError(null);
    setRunningAi(true);
    try {
      const res = await api.runPatientPrioritization(token, patientId);
      setLatestAiResult(res.priorityResult);
      onBundleUpdated(res.bundle);
      await onRefreshPatients();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run AI prioritization.');
    } finally {
      setRunningAi(false);
    }
  };

  const handleBatchPrioritize = async () => {
    setRunningBatch(true);
    setAiError(null);
    try {
      await api.runBatchPrioritization(token);
      await onRefreshPatients();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Batch prioritization failed.');
    } finally {
      setRunningBatch(false);
    }
  };

  const handleRecordOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle || !selectedBundle.followUpTasks[0]) return;
    setOutreachSaving(true);
    setOutreachFeedback(null);
    try {
      const res = await api.recordOutreachOutcome(token, selectedBundle.followUpTasks[0].id, {
        status: outreachStatus,
        outreachChannel,
        outreachOutcome: outreachOutcome.trim(),
      });
      onBundleUpdated(res.bundle);
      await onRefreshPatients();
      setOutreachFeedback('Outreach outcome saved to patient record and audit log.');
      setOutreachOutcome('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to save outreach outcome.');
    } finally {
      setOutreachSaving(false);
    }
  };

  if (subRoute === 'dashboard') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              ASHA / ANM Care Continuity Dashboard
            </h2>
            <p className="text-xs text-slate-500">
              Cohort follow-up readiness, overdue alerts, and household overview
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/chw/queue')}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              Open AI Priority Queue
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/chw/patients')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Manage Patients
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">Follow-Ups Due Today</p>
            <p className="font-mono-tabular text-2xl font-bold text-amber-700">{dueTodayCount}</p>
            <p className="text-xs text-slate-500">Outreach scheduled today</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">Overdue Follow-Ups</p>
            <p className="font-mono-tabular text-2xl font-bold text-red-700">{overdueCount}</p>
            <p className="text-xs text-slate-500">Missed target follow-up date</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">Missing Measurement Alerts</p>
            <p className="font-mono-tabular text-2xl font-bold text-slate-900">{missingDataCount}</p>
            <p className="text-xs text-slate-500">&gt;{thresholds.missingDataDays} days since last check</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">Completed Outreach</p>
            <p className="font-mono-tabular text-2xl font-bold text-emerald-700">{completedCount}</p>
            <p className="text-xs text-slate-500">Of {patients.length} cohort patients</p>
          </div>
        </div>

        {/* Household Overview + Priority Snapshot */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">Household-Level Overview</h3>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500">
                {households.length} households
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {households.slice(0, 7).map(([hhId, members]) => (
                <div key={hhId} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono-tabular text-xs font-semibold text-slate-900">
                      {hhId} · {members[0].patient.villageWard}
                    </p>
                    <p className="text-xs text-slate-600">
                      Members: {members.map((m) => m.patient.fullName).join(', ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {members.map((m) => (
                      <button
                        key={m.patient.id}
                        type="button"
                        onClick={() => {
                          onSelectPatient(m.patient.id);
                          onNavigate('/chw/patients');
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
                      >
                        Open {m.patient.patientCode}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Top Outreach Queue</h3>
              <button
                type="button"
                onClick={() => onNavigate('/chw/queue')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                View All
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {sortedQueue.slice(0, 5).map((row) => (
                <div key={row.patient.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {row.patient.fullName}
                    </p>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      {row.patient.patientCode} ·{' '}
                      {row.daysSinceLastMeasurement !== null
                        ? `${row.daysSinceLastMeasurement}d since check`
                        : 'No checks'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {row.followUpTask && (
                      <PriorityBadge
                        level={row.followUpTask.priorityLevel}
                        score={row.followUpTask.priorityScore}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPatient(row.patient.id);
                        onNavigate('/chw/patients');
                      }}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (subRoute === 'queue') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              AI Follow-Up Priority Queue
            </h2>
            <p className="text-xs text-slate-600">
              Experimental ranking based on measurement gap, missed visits, follow-up history, and
              reported access barriers. Not a clinical diagnosis.
            </p>
          </div>
          <button
            type="button"
            disabled={runningBatch}
            onClick={handleBatchPrioritize}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Brain className="h-4 w-4" aria-hidden="true" />
            {runningBatch ? 'Recalculating...' : 'Recalculate AI Priorities (Batch)'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by patient name, ID, or ward..."
              aria-label="Filter priority queue"
              className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
            {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={priorityFilter === lvl}
                onClick={() => setPriorityFilter(lvl)}
                className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  priorityFilter === lvl
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {sortedQueue.map((row) => {
            const task = row.followUpTask;
            return (
              <div
                key={row.patient.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                      {row.patient.patientCode}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900">
                      {row.patient.fullName}
                    </h3>
                    {task && <PriorityBadge level={task.priorityLevel} score={task.priorityScore} />}
                    {task && <FollowUpStatusLabel status={task.status} />}
                  </div>
                  <p className="text-xs text-slate-600">
                    {row.patient.conditions} · {row.patient.villageWard} · Household {row.patient.householdId} ·{' '}
                    Latest BP:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      {row.latestBp ? `${row.latestBp.systolic}/${row.latestBp.diastolic}` : 'None'}
                    </span>
                  </p>
                  {task && task.priorityReasons.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5">
                      {task.priorityReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                  {task?.outreachOutcome && (
                    <p className="text-xs font-medium text-teal-800">
                      Latest Outreach: {task.outreachOutcome}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPatient(row.patient.id);
                      onNavigate('/chw/patients');
                    }}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    Open Record &amp; Outreach
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // subRoute === 'patients': Patient Management List + Selected Patient Care Record
  const activeBundle = selectedBundle;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Patient Management &amp; Care Record
          </h2>
          <p className="text-xs text-slate-500">
            Select a patient to enter BP/glucose measurements, inspect trends, run AI
            prioritization, and log outreach outcomes.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5">
          <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient or ID..."
            aria-label="Search patients"
            className="text-xs text-slate-900 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Cohort List */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Synthetic Cohort ({filteredPatients.length})
            </span>
            <span className="text-xs text-slate-500">Click to open</span>
          </div>
          <div className="max-h-[680px] overflow-y-auto divide-y divide-slate-100">
            {loading && patients.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">Loading patients...</div>
            ) : (
              filteredPatients.map((row) => {
                const isSelected = activeBundle?.patient.id === row.patient.id;
                return (
                  <button
                    key={row.patient.id}
                    type="button"
                    onClick={() => {
                      setLatestAiResult(null);
                      setOutreachFeedback(null);
                      onSelectPatient(row.patient.id);
                    }}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {row.patient.fullName}
                      </span>
                      <span className="font-mono-tabular text-xs text-slate-500">
                        {row.patient.patientCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {row.patient.age}y · {row.patient.conditions}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {row.followUpTask && (
                        <PriorityBadge level={row.followUpTask.priorityLevel} />
                      )}
                      <span className="font-mono-tabular text-xs text-slate-500">
                        {row.latestBp ? `${row.latestBp.systolic}/${row.latestBp.diastolic}` : 'No BP'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Active Patient Record */}
        <div className="lg:col-span-8 space-y-6">
          {!activeBundle ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Select a patient from the list to view their care continuity record.
            </div>
          ) : (
            <>
              {/* Patient Header */}
              <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      {activeBundle.patient.patientCode} · Household {activeBundle.patient.householdId} ·{' '}
                      {activeBundle.patient.villageWard}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                      {activeBundle.patient.fullName} ({activeBundle.patient.age}y,{' '}
                      {activeBundle.patient.gender})
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Program: {activeBundle.patient.conditions} · Barriers:{' '}
                      {activeBundle.patient.barriersToCare.length > 0
                        ? activeBundle.patient.barriersToCare.join(', ')
                        : 'None reported'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CareStatusLabel status={activeBundle.patient.careStatus} />
                    {activeBundle.followUpTasks[0] && (
                      <PriorityBadge
                        level={activeBundle.followUpTasks[0].priorityLevel}
                        score={activeBundle.followUpTasks[0].priorityScore}
                      />
                    )}
                  </div>
                </div>

                {aiError && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {aiError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">AI Care-Continuity Scorer:</span>{' '}
                    Runs on measurement gap, missed visits, &amp; barriers (Experimental).
                  </div>
                  <button
                    type="button"
                    disabled={runningAi}
                    onClick={() => handleRunPrioritization(activeBundle.patient.id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {runningAi ? 'Running Model...' : 'Run AI Follow-Up Prioritization'}
                  </button>
                </div>

                {/* AI Result Explanation Box */}
                {(latestAiResult || activeBundle.followUpTasks[0]) && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        Priority Rationale
                      </span>
                      <PriorityBadge
                        level={
                          latestAiResult?.priorityLevel ??
                          activeBundle.followUpTasks[0].priorityLevel
                        }
                        score={
                          latestAiResult?.priorityScore ??
                          activeBundle.followUpTasks[0].priorityScore
                        }
                      />
                    </div>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {(
                        latestAiResult?.explanations ??
                        activeBundle.followUpTasks[0].priorityReasons
                      ).map((exp) => (
                        <li key={exp}>{exp}</li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-slate-500">
                      {activeBundle.latestPriority.experimentalNotice}
                    </p>
                  </div>
                )}
              </section>

              {/* Enter New Measurement */}
              <MeasurementForm
                token={token}
                patientId={activeBundle.patient.id}
                patientName={activeBundle.patient.fullName}
                language={language}
                onSuccess={(updated) => {
                  onBundleUpdated(updated);
                  onRefreshPatients();
                }}
              />

              {/* Trend Charts + Flags */}
              <TrendCharts measurements={activeBundle.measurements} thresholds={thresholds} />

              {activeBundle.trendAnalysis.flags.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    <h4 className="text-sm font-semibold text-slate-900">
                      Trend Analysis Flags
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {activeBundle.trendAnalysis.flags.map((flag) => (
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
                </section>
              )}

              {/* Record Outreach Outcome */}
              {activeBundle.followUpTasks[0] && (
                <form
                  onSubmit={handleRecordOutreach}
                  className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        Record Patient Outreach Outcome
                      </h4>
                      <p className="text-xs text-slate-500">
                        Updates follow-up queue status and logs patient notification
                      </p>
                    </div>
                    <FollowUpStatusLabel status={activeBundle.followUpTasks[0].status} />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="outreach-channel" className="block text-xs font-medium text-slate-700">
                        Outreach Channel
                      </label>
                      <select
                        id="outreach-channel"
                        value={outreachChannel}
                        onChange={(e) =>
                          setOutreachChannel(
                            e.target.value as 'home_visit' | 'phone_call' | 'clinic_visit'
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="home_visit">ASHA Home Visit</option>
                        <option value="phone_call">Phone Follow-Up</option>
                        <option value="clinic_visit">Sub-Centre / PHC Visit</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="outreach-status" className="block text-xs font-medium text-slate-700">
                        Updated Follow-Up Status
                      </label>
                      <select
                        id="outreach-status"
                        value={outreachStatus}
                        onChange={(e) =>
                          setOutreachStatus(
                            e.target.value as 'completed' | 'escalated' | 'pending'
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="completed">Completed</option>
                        <option value="escalated">Escalated for Clinician Review</option>
                        <option value="pending">Rescheduled / Pending</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="outreach-outcome" className="block text-xs font-medium text-slate-700">
                      Outreach Notes &amp; Barrier Resolution
                    </label>
                    <input
                      id="outreach-outcome"
                      type="text"
                      required
                      value={outreachOutcome}
                      onChange={(e) => setOutreachOutcome(e.target.value)}
                      placeholder="e.g., Home visit completed; patient reminded of PHC review date."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  {outreachFeedback && (
                    <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{outreachFeedback}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={outreachSaving || !outreachOutcome.trim()}
                      className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      {outreachSaving ? 'Saving...' : 'Save Outreach Outcome'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
