import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info } from 'lucide-react';
import type { CareStatus, FollowUpStatus, PriorityLevel } from '../shared/types';

export const PriorityBadge: React.FC<{ level: PriorityLevel; score?: number }> = ({
  level,
  score,
}) => {
  const config: Record<
    PriorityLevel,
    { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
  > = {
    high: {
      label: 'High Priority',
      colorClass: 'text-red-700 border-red-200 bg-red-50',
      Icon: AlertTriangle,
    },
    medium: {
      label: 'Medium Priority',
      colorClass: 'text-amber-800 border-amber-200 bg-amber-50',
      Icon: Clock,
    },
    low: {
      label: 'Low Priority',
      colorClass: 'text-emerald-800 border-emerald-200 bg-emerald-50',
      Icon: CheckCircle2,
    },
  };

  const { label, colorClass, Icon } = config[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {score !== undefined && (
        <span className="font-mono-tabular opacity-80">({score.toFixed(2)})</span>
      )}
    </span>
  );
};

export const CareStatusLabel: React.FC<{ status: CareStatus }> = ({ status }) => {
  const map: Record<CareStatus, { text: string; cls: string }> = {
    needs_review: { text: 'Needs Clinician Review', cls: 'text-red-700 border-red-200 bg-red-50' },
    referred: { text: 'Referred to PHC', cls: 'text-blue-800 border-blue-200 bg-blue-50' },
    active: { text: 'Active Monitoring', cls: 'text-teal-800 border-teal-200 bg-teal-50' },
    stabilized: { text: 'On Schedule', cls: 'text-emerald-800 border-emerald-200 bg-emerald-50' },
  };
  const item = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${item.cls}`}
    >
      {item.text}
    </span>
  );
};

export const FollowUpStatusLabel: React.FC<{ status: FollowUpStatus }> = ({ status }) => {
  const map: Record<FollowUpStatus, { text: string; cls: string }> = {
    overdue: { text: 'Overdue', cls: 'text-red-700 border-red-200 bg-red-50' },
    due_today: { text: 'Due Today', cls: 'text-amber-800 border-amber-200 bg-amber-50' },
    escalated: { text: 'Escalated', cls: 'text-red-700 border-red-200 bg-red-50' },
    pending: { text: 'Scheduled', cls: 'text-slate-700 border-slate-200 bg-slate-50' },
    completed: { text: 'Completed', cls: 'text-emerald-800 border-emerald-200 bg-emerald-50' },
  };
  const item = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${item.cls}`}
    >
      {item.text}
    </span>
  );
};

export const TrendFlagSeverityTag: React.FC<{
  severity: 'info' | 'attention' | 'urgent_review';
}> = ({ severity }) => {
  if (severity === 'urgent_review') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Clinician Review Flag
      </span>
    );
  }
  if (severity === 'attention') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
      Observation
    </span>
  );
};
