import { Check, Clock, RotateCcw, XCircle } from 'lucide-react';
import { ComplaintStatus, StatusHistoryEntry } from '../types';
import { formatDateTime } from './StatusLabel';

const STEPS: Array<{ key: ComplaintStatus; label: string }> = [
  { key: 'Submitted', label: 'Complaint Submitted' },
  { key: 'Under Review', label: 'Under Admin Review' },
  { key: 'Assigned', label: 'Assigned to Department' },
  { key: 'In Progress', label: 'Investigation in Progress' },
  { key: 'Resolved', label: 'Resolved' },
];

export function WorkflowTimeline({
  currentStatus,
  history,
}: {
  currentStatus: ComplaintStatus;
  history: StatusHistoryEntry[];
}) {
  const reachedSet = new Set(history.map((h) => h.status));
  const currentIndex = STEPS.findIndex((s) => s.key === currentStatus);
  const isRejected = currentStatus === 'Rejected';
  const isReopened = currentStatus === 'Reopened';

  return (
    <div className="space-y-6">
      {/* Visual 5-step progress track */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {STEPS.map((step, idx) => {
          const isCompleted =
            !isRejected &&
            !isReopened &&
            (idx < currentIndex || currentStatus === 'Resolved' || (currentIndex === -1 && reachedSet.has(step.key)));
          const isActive = step.key === currentStatus;

          return (
            <div
              key={step.key}
              className={`rounded-lg border p-3 transition-colors ${
                isActive
                  ? 'border-smit-600 bg-smit-50/80 dark:bg-smit-950/40 dark:border-smit-400'
                  : isCompleted
                    ? 'border-smit-green-200 bg-white dark:bg-slate-900 dark:border-smit-green-800'
                    : 'border-slate-200 bg-slate-50/70 dark:bg-slate-900/40 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  0{idx + 1}
                </span>
                {isCompleted ? (
                  <Check className="h-4 w-4 text-smit-green-600 dark:text-smit-green-400" />
                ) : isActive ? (
                  <Clock className="h-4 w-4 text-smit-green-600 dark:text-smit-green-400" />
                ) : (
                  <span className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-slate-600" />
                )}
              </div>
              <p
                className={`text-xs font-medium leading-snug ${
                  isActive || isCompleted
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {step.label}
              </p>
            </div>
          );
        })}
      </div>

      {isRejected && (
        <div className="flex items-start gap-3 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200">
          <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <p>This complaint was closed as Rejected. Review the official explanation below.</p>
        </div>
      )}

      {isReopened && (
        <div className="flex items-start gap-3 p-3.5 rounded-lg border border-orange-200 dark:border-orange-900 bg-orange-50/70 dark:bg-orange-950/30 text-sm text-orange-800 dark:text-orange-200">
          <RotateCcw className="h-4 w-4 mt-0.5 shrink-0" />
          <p>This complaint has been Reopened and returned to the administrative review queue.</p>
        </div>
      )}

      {/* Chronological Activity Log */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
          Status history log
        </h4>
        <ol className="space-y-3">
          {[...history].reverse().map((entry, idx) => (
            <li
              key={`${entry.timestamp}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {entry.status}
                  {entry.actorName && (
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      {' '}· {entry.actorName}
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{entry.note}</p>
              </div>
              <time className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                {formatDateTime(entry.timestamp)}
              </time>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
