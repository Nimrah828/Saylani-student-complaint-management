import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Paperclip,
  Download,
  Star,
  RotateCcw,
  AlertCircle,
  Lock,
  MessageSquare,
  Send,
} from 'lucide-react';
import { api, extractApiError, getAuthToken } from '../api/client';
import { useApp } from '../context/AppContext';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  ComplaintItem,
  ComplaintPriority,
  ComplaintStatus,
} from '../types';
import { StatusLabel, PriorityLabel, formatDate, formatDateTime } from './StatusLabel';
import { WorkflowTimeline } from './WorkflowTimeline';

export function ComplaintDetailView({ backPath }: { backPath: string }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, config, showToast, refreshNotifications } = useApp();

  const [complaint, setComplaint] = useState<ComplaintItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admin action form
  const [adminStatus, setAdminStatus] = useState<ComplaintStatus>('Under Review');
  const [adminPriority, setAdminPriority] = useState<ComplaintPriority>('Medium');
  const [assignedDeptId, setAssignedDeptId] = useState('');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [assignedTrainerId, setAssignedTrainerId] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [studentResponse, setStudentResponse] = useState('');
  const [resolutionDetails, setResolutionDetails] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  // Trainer / Admin investigation note
  const [noteText, setNoteText] = useState('');
  const [internalOnly, setInternalOnly] = useState(false);
  const [markInProgress, setMarkInProgress] = useState(false);
  const [markComplete, setMarkComplete] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  // Shared communication thread (comments)
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Student reopen & feedback
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [rating, setRating] = useState(5);
  const [satisfaction, setSatisfaction] = useState<'Very Satisfied' | 'Satisfied' | 'Neutral' | 'Dissatisfied'>('Very Satisfied');
  const [fbComments, setFbComments] = useState('');
  const [fbSuggestions, setFbSuggestions] = useState('');
  const [savingFb, setSavingFb] = useState(false);

  const loadComplaint = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<{ complaint: ComplaintItem }>(`/complaints/${encodeURIComponent(id)}`);
      const c = data.complaint;
      setComplaint(c);
      setAdminStatus(c.status);
      setAdminPriority(c.priority);
      setAssignedDeptId(c.assignedDepartmentId || '');
      setAssignedStaff(c.assignedStaffName || '');
      setAssignedTrainerId(c.trainerUserId || '');
      setAdminRemarks(c.adminRemarks || '');
      setStudentResponse(c.studentResponse || '');
      setResolutionDetails(c.resolutionDetails || '');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load complaint details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadComplaint();
  }, [loadComplaint]);

  const handleDownload = async (filename: string, originalName: string) => {
    try {
      const token = getAuthToken();
      const resp = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Download failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Could not download attachment.', 'error');
    }
  };

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setSavingAdmin(true);
    try {
      const { data } = await api.patch<{ complaint: ComplaintItem }>(
        `/complaints/${complaint.id}/admin`,
        {
          status: adminStatus,
          priority: adminPriority,
          assignedDepartmentId: assignedDeptId,
          assignedStaffName: assignedStaff,
          trainerUserId: assignedTrainerId,
          adminRemarks,
          studentResponse,
          resolutionDetails,
          statusNote,
        }
      );
      setComplaint(data.complaint);
      setStatusNote('');
      showToast('Complaint workflow updated.');
      void refreshNotifications();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint || !noteText.trim()) return;
    setSavingNote(true);
    try {
      const { data } = await api.post<{ complaint: ComplaintItem }>(
        `/complaints/${complaint.id}/investigation-note`,
        {
          message: noteText,
          internalOnly,
          markInProgress,
          markInvestigationComplete: markComplete,
        }
      );
      setComplaint(data.complaint);
      setNoteText('');
      setMarkInProgress(false);
      setMarkComplete(false);
      showToast('Investigation update posted.');
      void refreshNotifications();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const { data } = await api.post<{ complaint: ComplaintItem }>(
        `/complaints/${complaint.id}/comments`,
        { message: commentText.trim() }
      );
      setComplaint(data.complaint);
      setCommentText('');
      showToast('Comment posted to conversation thread.');
      void refreshNotifications();
    } catch (err) {
      showToast(extractApiError(err, 'Could not post comment.'), 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    try {
      const { data } = await api.post<{ complaint: ComplaintItem }>(
        `/complaints/${complaint.id}/reopen`,
        { reason: reopenReason }
      );
      setComplaint(data.complaint);
      setReopenOpen(false);
      setReopenReason('');
      showToast('Complaint reopened for further review.');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setSavingFb(true);
    try {
      await api.post(`/complaints/${complaint.id}/feedback`, {
        rating,
        resolutionSatisfaction: satisfaction,
        comments: fbComments,
        suggestions: fbSuggestions,
      });
      showToast('Thank you for rating the resolution.');
      await loadComplaint();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingFb(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
        <div className="flex items-start gap-2.5 p-4 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error || 'Complaint not found.'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to complaints</span>
        </button>
        <div className="flex items-center gap-4">
          <PriorityLabel priority={complaint.priority} />
          <StatusLabel status={complaint.status} />
        </div>
      </div>

      {/* Main Summary Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {complaint.trackingId} · Incident Date {formatDate(complaint.complaintDate)} · Submitted {formatDateTime(complaint.createdAt)}
            {complaint.isAnonymous ? ' · Anonymous submission' : ''}
            {complaint.isSample ? ' · Sample record' : ''}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            {complaint.title}
          </h1>
          <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
            {complaint.category}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Student</p>
            <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{complaint.studentName}</p>
            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{complaint.studentCode}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Campus & Course</p>
            <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{complaint.campusName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{complaint.courseName} · {complaint.batchNumber}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Class Schedule</p>
            <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{complaint.classTiming}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Contact: {complaint.preferredContactMethod}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Department</p>
            <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
              {complaint.assignedDepartmentName || 'Pending assignment'}
            </p>
            {complaint.assignedStaffName && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{complaint.assignedStaffName}</p>
            )}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Complaint description</p>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
            {complaint.description}
          </p>
        </div>

        {complaint.isTrainerRelated && (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Trainer Name & ID</p>
              <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {complaint.trainerName || 'Not specified'}
                {complaint.trainerCode ? ` (${complaint.trainerCode})` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Class Session</p>
              <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {complaint.classSession || 'Not specified'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Specific Issue</p>
              <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {complaint.specificIssue || '—'}
              </p>
            </div>
            {complaint.detailedExplanation && (
              <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">Detailed explanation</p>
                <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">{complaint.detailedExplanation}</p>
              </div>
            )}
          </div>
        )}

        {complaint.attachments.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Supporting attachments</p>
            <div className="flex flex-wrap gap-2">
              {complaint.attachments.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => void handleDownload(att.filename, att.originalName)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-smit-600"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span className="truncate max-w-[180px]">{att.originalName}</span>
                  <Download className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {(complaint.studentResponse || complaint.resolutionDetails || (user?.role !== 'student' && complaint.adminRemarks)) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            {complaint.studentResponse && (
              <div className="p-4 rounded-lg bg-smit-50/60 dark:bg-smit-950/25 border border-smit-200 dark:border-smit-900">
                <p className="text-xs font-semibold text-smit-700 dark:text-smit-300">Official response to student</p>
                <p className="text-sm text-slate-800 dark:text-slate-100 mt-1">{complaint.studentResponse}</p>
              </div>
            )}
            {complaint.resolutionDetails && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Resolution details</p>
                <p className="text-sm text-slate-800 dark:text-slate-100 mt-1">{complaint.resolutionDetails}</p>
              </div>
            )}
            {user?.role !== 'student' && complaint.adminRemarks && (
              <div className="md:col-span-2 p-4 rounded-lg bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Internal administrative remarks</span>
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-100 mt-1">{complaint.adminRemarks}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Progress Timeline */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
          Resolution timeline
        </h2>
        <WorkflowTimeline currentStatus={complaint.status} history={complaint.statusHistory} />
      </div>

      {/* Communication Thread (Student, Trainer & Admin) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-smit-600 dark:text-smit-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              Communication thread
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {(complaint.comments || []).length} message{(complaint.comments || []).length === 1 ? '' : 's'}
          </span>
        </div>

        {(complaint.comments || []).length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No messages yet. Use this thread to ask follow-up questions or share quick updates on this complaint.
          </p>
        ) : (
          <div className="space-y-3">
            {(complaint.comments || []).map((c) => {
              const isSelf = c.authorId === user?.id;
              return (
                <div
                  key={c.id}
                  className={`p-4 rounded-lg border space-y-1.5 ${
                    isSelf
                      ? 'bg-smit-50/70 dark:bg-smit-950/30 border-smit-200 dark:border-smit-800'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {c.authorName}
                      {isSelf ? ' (You)' : ''} · {c.authorRole.charAt(0).toUpperCase() + c.authorRole.slice(1)}
                    </span>
                    <span className="font-mono tabular-nums">{formatDateTime(c.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {c.message}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handlePostComment} className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <label htmlFor="complaint-comment-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Post a message on this complaint
          </label>
          <textarea
            id="complaint-comment-input"
            rows={2}
            required
            maxLength={2000}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a reply, clarification, or status follow-up…"
            className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Visible to the complainant, assigned staff, and administrators.
            </span>
            <button
              type="submit"
              disabled={postingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{postingComment ? 'Sending…' : 'Send Comment'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Investigation Notes (visible to all authorized roles; internal notes stripped by server for students) */}
      {(complaint.investigationNotes.length > 0 || user?.role === 'trainer' || user?.role === 'admin') && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Investigation updates
          </h2>

          {complaint.investigationNotes.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No investigation notes posted yet.</p>
          ) : (
            <div className="space-y-3">
              {complaint.investigationNotes.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {n.authorName} · {n.authorRole}
                      {n.internalOnly ? ' · Internal (Admin only)' : ''}
                    </span>
                    <span className="font-mono tabular-nums">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">{n.message}</p>
                </div>
              ))}
            </div>
          )}

          {(user?.role === 'trainer' || user?.role === 'admin') && (
            <form onSubmit={handleAddNote} className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Add investigation update / response to admin
              </label>
              <textarea
                rows={3}
                required
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Document findings, corrective actions, or schedule adjustments…"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={internalOnly}
                    onChange={(e) => setInternalOnly(e.target.checked)}
                  />
                  <span>Keep internal (visible to Admin only)</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={markInProgress}
                    onChange={(e) => setMarkInProgress(e.target.checked)}
                  />
                  <span>Set status to In Progress</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={markComplete}
                    onChange={(e) => setMarkComplete(e.target.checked)}
                  />
                  <span>Mark investigation completed</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingNote}
                className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
              >
                {savingNote ? 'Posting…' : 'Post Investigation Update'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Admin Controls Panel */}
      {user?.role === 'admin' && (
        <form
          onSubmit={handleAdminSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Administrative action & assignment
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Status</label>
              <select
                value={adminStatus}
                onChange={(e) => setAdminStatus(e.target.value as ComplaintStatus)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Priority</label>
              <select
                value={adminPriority}
                onChange={(e) => setAdminPriority(e.target.value as ComplaintPriority)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Department</label>
              <select
                value={assignedDeptId}
                onChange={(e) => setAssignedDeptId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Unassigned</option>
                {(config?.departments || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Assigned Trainer</label>
              <select
                value={assignedTrainerId}
                onChange={(e) => setAssignedTrainerId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">None</option>
                {(config?.trainers || []).map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName} ({t.trainerCode})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Assigned Staff Name</label>
              <input
                type="text"
                value={assignedStaff}
                onChange={(e) => setAssignedStaff(e.target.value)}
                placeholder="e.g. Dr. Imran Haider"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Timeline note for status change</label>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional note added to status log"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Internal Remarks (Hidden from student)</label>
              <textarea
                rows={3}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Response Sent to Student</label>
              <textarea
                rows={3}
                value={studentResponse}
                onChange={(e) => setStudentResponse(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Resolution / Rejection Explanation</label>
              <textarea
                rows={3}
                value={resolutionDetails}
                onChange={(e) => setResolutionDetails(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingAdmin}
              className="px-5 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
            >
              {savingAdmin ? 'Saving changes…' : 'Save Administrative Update'}
            </button>
          </div>
        </form>
      )}

      {/* Student Reopen & Feedback Section */}
      {user?.role === 'student' && (complaint.status === 'Resolved' || complaint.status === 'Rejected') && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              {complaint.status === 'Resolved' ? 'Resolution feedback' : 'Need further review?'}
            </h2>
            <button
              type="button"
              onClick={() => setReopenOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reopen Complaint</span>
            </button>
          </div>

          {reopenOpen && (
            <form onSubmit={handleReopen} className="space-y-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Explain why this complaint should be reopened
              </label>
              <textarea
                rows={2}
                required
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-md"
              >
                Confirm Reopen
              </button>
            </form>
          )}

          {complaint.status === 'Resolved' && complaint.feedback && (
            <div className="p-4 rounded-lg bg-smit-50/60 dark:bg-smit-950/25 border border-smit-200 dark:border-smit-900 space-y-1.5">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`h-4 w-4 ${
                      n <= complaint.feedback!.rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  {complaint.feedback.resolutionSatisfaction}
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{complaint.feedback.comments}</p>
            </div>
          )}

          {complaint.status === 'Resolved' && !complaint.feedback && (
            <form onSubmit={handleFeedback} className="space-y-4">
              <div className="flex flex-wrap items-center gap-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Satisfaction Rating</p>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className="p-1"
                        aria-label={`Rate ${n} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            n <= rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Resolution Satisfaction
                  </label>
                  <select
                    value={satisfaction}
                    onChange={(e) => setSatisfaction(e.target.value as typeof satisfaction)}
                    className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="Very Satisfied">Very Satisfied</option>
                    <option value="Satisfied">Satisfied</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Dissatisfied">Dissatisfied</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Comments</label>
                  <textarea
                    rows={3}
                    required
                    value={fbComments}
                    onChange={(e) => setFbComments(e.target.value)}
                    placeholder="Share how satisfied you are with the resolution…"
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Suggestions (Optional)</label>
                  <textarea
                    rows={3}
                    value={fbSuggestions}
                    onChange={(e) => setFbSuggestions(e.target.value)}
                    placeholder="How can we improve campus support?"
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingFb}
                className="px-5 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
              >
                {savingFb ? 'Submitting…' : 'Submit Feedback'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
