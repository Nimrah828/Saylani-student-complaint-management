import { useState } from 'react';
import { Search, AlertCircle } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { WorkflowTimeline } from '../components/WorkflowTimeline';
import { StatusLabel, PriorityLabel, formatDate } from '../components/StatusLabel';
import { api, extractApiError } from '../api/client';
import { ComplaintPriority, ComplaintStatus, StatusHistoryEntry } from '../types';

interface TrackedComplaint {
  trackingId: string;
  title: string;
  category: string;
  campusName: string;
  courseName: string;
  batchNumber: string;
  classTiming: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assignedDepartmentName: string;
  studentResponse: string | null;
  resolutionDetails: string | null;
  isAnonymous: boolean;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  statusHistory: StatusHistoryEntry[];
}

const SAMPLE_IDS = ['SCMS-2026-0001', 'SCMS-2026-0002', 'SCMS-2026-0003', 'SCMS-2026-0005'];

export function TrackComplaintPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TrackedComplaint | null>(null);

  const performLookup = async (idToTrack: string) => {
    const clean = idToTrack.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<TrackedComplaint>(`/public/track/${encodeURIComponent(clean)}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(extractApiError(err, 'Complaint not found.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Track complaint status
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enter your unique SCMS tracking number to view real-time progress, assigned department, and official responses. Personal contact details remain protected.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void performLookup(query);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. SCMS-2026-0001"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
          >
            {loading ? 'Searching…' : 'Track Status'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Try sample tracking IDs:</span>
          {SAMPLE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setQuery(id);
                void performLookup(id);
              }}
              className="font-mono px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-smit-600 hover:text-smit-600 dark:hover:text-smit-400 transition-colors"
            >
              {id}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-4 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {result.trackingId} · Filed {formatDate(result.createdAt)}
                  {result.isSample ? ' · Sample record' : ''}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  {result.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {result.category} · {result.campusName} · {result.courseName} ({result.batchNumber})
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <PriorityLabel priority={result.priority} />
                <StatusLabel status={result.status} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Department</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {result.assignedDepartmentName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Class Schedule</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {result.classTiming}
                </p>
              </div>
            </div>

            {(result.studentResponse || result.resolutionDetails) && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                {result.studentResponse && (
                  <div>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Official response</p>
                    <p className="text-sm text-slate-800 dark:text-slate-100 mt-0.5">{result.studentResponse}</p>
                  </div>
                )}
                {result.resolutionDetails && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-xs font-semibold text-smit-600 dark:text-smit-400">Resolution summary</p>
                    <p className="text-sm text-slate-800 dark:text-slate-100 mt-0.5">{result.resolutionDetails}</p>
                  </div>
                )}
              </div>
            )}

            <WorkflowTimeline currentStatus={result.status} history={result.statusHistory} />
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
