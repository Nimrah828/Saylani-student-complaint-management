import {
  CheckCircle2,
  Clock,
  Eye,
  FolderCheck,
  Loader2,
  RotateCcw,
  XCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
} from 'lucide-react';
import { ComplaintPriority, ComplaintStatus } from '../types';

/**
 * Unboxed semantic status and priority labels (zero-pill discipline, icon + text for accessibility).
 */
export function StatusLabel({ status }: { status: ComplaintStatus }) {
  const map: Record<
    ComplaintStatus,
    { icon: typeof Clock; className: string }
  > = {
    Submitted: { icon: Clock, className: 'text-slate-600 dark:text-slate-300' },
    'Under Review': { icon: Eye, className: 'text-blue-700 dark:text-blue-400' },
    Assigned: { icon: FolderCheck, className: 'text-indigo-700 dark:text-indigo-400' },
    'In Progress': { icon: Loader2, className: 'text-amber-700 dark:text-amber-400' },
    Resolved: { icon: CheckCircle2, className: 'text-smit-green-700 dark:text-smit-green-400' },
    Rejected: { icon: XCircle, className: 'text-rose-700 dark:text-rose-400' },
    Reopened: { icon: RotateCcw, className: 'text-orange-700 dark:text-orange-400' },
  };
  const cfg = map[status] || map.Submitted;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: ComplaintPriority }) {
  const map: Record<
    ComplaintPriority,
    { icon: typeof ArrowRight; className: string }
  > = {
    Low: { icon: ArrowDown, className: 'text-slate-500 dark:text-slate-400' },
    Medium: { icon: ArrowRight, className: 'text-blue-700 dark:text-blue-400' },
    High: { icon: ArrowUp, className: 'text-amber-700 dark:text-amber-400' },
    Critical: { icon: AlertTriangle, className: 'text-rose-700 dark:text-rose-400' },
  };
  const cfg = map[priority] || map.Medium;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${cfg.className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
