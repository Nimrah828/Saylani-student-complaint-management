import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  ListChecks,
  Bell,
  Star,
  UserCircle,
  Search,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { DashboardLayout, NavEntry } from '../components/DashboardLayout';
import { ComplaintDetailView } from '../components/ComplaintDetailView';
import { NotificationsView } from '../components/NotificationsView';
import { ProfileSettingsView } from '../components/ProfileSettingsView';
import { StatusLabel, PriorityLabel, formatDate } from '../components/StatusLabel';
import { useApp } from '../context/AppContext';
import { api, extractApiError } from '../api/client';
import { ALL_PRIORITIES, ALL_STATUSES, ComplaintItem, FeedbackItem } from '../types';

function StudentHome() {
  const { user } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickId, setQuickId] = useState('');

  useEffect(() => {
    api
      .get<{ items: ComplaintItem[] }>('/complaints?pageSize=50')
      .then((res) => setItems(res.data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const total = items.length;
  const pending = items.filter((c) => ['Submitted', 'Under Review', 'Assigned', 'Reopened'].includes(c.status)).length;
  const inProgress = items.filter((c) => c.status === 'In Progress').length;
  const resolved = items.filter((c) => c.status === 'Resolved').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
            {user?.campusName || 'Saylani Mass IT Training'} · {user?.studentProfile?.courseName || 'Student'} ({user?.studentProfile?.batchNumber || '—'})
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1">
            Welcome back, {user?.fullName?.split(' ')[0]}
          </h1>
        </div>
        <Link
          to="/student/submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>Submit Complaint</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Submitted</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{total}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Review</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{pending}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-blue-700 dark:text-blue-400">{inProgress}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Resolved</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-smit-green-700 dark:text-smit-green-400">{resolved}</p>
        </div>
      </div>

      {/* Quick Tracking Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (quickId.trim()) navigate(`/student/complaints/${encodeURIComponent(quickId.trim())}`);
        }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex-1">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
            Quick track by ID
          </p>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickId}
              onChange={(e) => setQuickId(e.target.value)}
              placeholder="Enter tracking ID (e.g. SCMS-2026-0009)"
              className="w-full pl-9 pr-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>
        <button
          type="submit"
          className="sm:self-end px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md whitespace-nowrap"
        >
          Open Case
        </button>
      </form>

      {/* Recent Activity Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Recent complaints
          </h2>
          <Link to="/student/complaints" className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading your complaints…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              You have not submitted any complaints yet.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Need help with a class session, trainer, lab PC, or campus facility? File your first report.
            </p>
            <Link
              to="/student/submit"
              className="inline-block px-4 py-2 text-xs font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md"
            >
              Submit First Complaint
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Tracking ID</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {items.slice(0, 6).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                      <Link to={`/student/complaints/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                        {c.trackingId}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">{c.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{c.category}</td>
                    <td className="py-3 px-4"><PriorityLabel priority={c.priority} /></td>
                    <td className="py-3 px-4"><StatusLabel status={c.status} /></td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{formatDate(c.complaintDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SubmitComplaintView() {
  const { user, config, showToast, refreshNotifications } = useApp();
  const navigate = useNavigate();

  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [complaintDate, setComplaintDate] = useState(new Date().toISOString().slice(0, 10));
  const [preferredContactMethod, setPreferredContactMethod] = useState('Email');
  const [priority, setPriority] = useState('Medium');
  const [campusId, setCampusId] = useState(user?.campusId || user?.studentProfile?.campusId || '');
  const [courseName, setCourseName] = useState(user?.studentProfile?.courseName || '');
  const [batchNumber, setBatchNumber] = useState(user?.studentProfile?.batchNumber || 'Batch 12');
  const [classTiming, setClassTiming] = useState(user?.studentProfile?.classTiming || '');
  const [customTiming, setCustomTiming] = useState('');
  const [contactNumber, setContactNumber] = useState(user?.mobileNumber || '');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Trainer-specific conditional fields
  const [trainerUserId, setTrainerUserId] = useState('');
  const [trainerNameManual, setTrainerNameManual] = useState('');
  const [trainerCodeManual, setTrainerCodeManual] = useState('');
  const [classSession, setClassSession] = useState('');
  const [specificIssue, setSpecificIssue] = useState('');
  const [detailedExplanation, setDetailedExplanation] = useState('');

  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isTrainerRelated = Boolean(
    category && (config?.trainerCategories || []).includes(category)
  );

  const selectedTrainer = (config?.trainers || []).find((t) => t.id === trainerUserId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!category) {
      setError('Please select a complaint category.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('category', category);
      fd.append('description', description);
      fd.append('complaintDate', complaintDate);
      fd.append('preferredContactMethod', preferredContactMethod);
      fd.append('priority', priority);
      fd.append('campusId', campusId || config?.campuses[0]?.id || '');
      fd.append('courseName', courseName || config?.courses[0] || '');
      fd.append('batchNumber', batchNumber);
      fd.append(
        'classTiming',
        classTiming === 'Custom / Other Scheduled Session' && customTiming.trim()
          ? customTiming.trim()
          : classTiming || config?.classTimings[0] || ''
      );
      fd.append('contactNumber', contactNumber);
      fd.append('studentCode', user?.studentProfile?.studentId || '');
      fd.append('isAnonymous', String(isAnonymous));

      if (isTrainerRelated) {
        if (trainerUserId) fd.append('trainerUserId', trainerUserId);
        fd.append('trainerName', selectedTrainer?.fullName || trainerNameManual);
        fd.append('trainerCode', selectedTrainer?.trainerCode || trainerCodeManual);
        fd.append('classSession', classSession);
        fd.append('specificIssue', specificIssue);
        fd.append('detailedExplanation', detailedExplanation);
      }

      files.slice(0, 3).forEach((file) => fd.append('attachments', file));

      const { data } = await api.post<{ complaint: ComplaintItem }>('/complaints', fd);
      showToast(`Complaint submitted with tracking ID ${data.complaint.trackingId}`);
      void refreshNotifications();
      navigate(`/student/complaints/${data.complaint.id}`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to submit complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          Submit a complaint
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Provide clear session details so your campus administration can investigate and resolve the issue quickly.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Student Information */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Student information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Student Name</label>
              <input
                type="text"
                disabled
                value={user?.fullName || ''}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Student ID</label>
              <input
                type="text"
                disabled
                value={user?.studentProfile?.studentId || 'SMIT-STUDENT'}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Contact Number</label>
              <input
                type="tel"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Campus</label>
              <select
                required
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Select campus</option>
                {(config?.campuses || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Course</label>
              <select
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Select course</option>
                {(config?.courses || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Batch Number</label>
              <input
                type="text"
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Actual Class Timing / Schedule
              </label>
              <select
                required
                value={classTiming}
                onChange={(e) => setClassTiming(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Select class session timing</option>
                {(config?.classTimings || []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            {classTiming === 'Custom / Other Scheduled Session' && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Specify Exact Session Timing
                </label>
                <input
                  type="text"
                  required
                  value={customTiming}
                  onChange={(e) => setCustomTiming(e.target.value)}
                  placeholder="e.g. Mon / Wed · 11:30 AM – 01:30 PM"
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}
          </div>
        </section>

        {/* Complaint Details */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Complaint information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Complaint Category</label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Select category</option>
                {(config?.categories || []).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Complaint Date</label>
              <input
                type="date"
                required
                value={complaintDate}
                onChange={(e) => setComplaintDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Complaint Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the issue"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Complaint Description</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, lab/room number, dates, and impact on your learning…"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Preferred Contact Method</label>
              <select
                value={preferredContactMethod}
                onChange={(e) => setPreferredContactMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Email">Email</option>
                <option value="Mobile Call">Mobile Call</option>
                <option value="SMS / WhatsApp">SMS / WhatsApp</option>
                <option value="In-Portal Only">In-Portal Only</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Perceived Urgency</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Trainer-Related Section */}
          {isTrainerRelated && (
            <div className="p-5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Trainer & classroom session details
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Displayed because you selected a trainer-related category. Admin protects student confidentiality during review.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Select Trainer (if listed)</label>
                  <select
                    value={trainerUserId}
                    onChange={(e) => setTrainerUserId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Choose trainer or enter manually below</option>
                    {(config?.trainers || []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.trainerCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Class Session / Topic</label>
                  <input
                    type="text"
                    value={classSession}
                    onChange={(e) => setClassSession(e.target.value)}
                    placeholder="e.g. Session 12 – React Hooks"
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              {!trainerUserId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Trainer Name (Manual)</label>
                    <input
                      type="text"
                      value={trainerNameManual}
                      onChange={(e) => setTrainerNameManual(e.target.value)}
                      placeholder="Full name of trainer"
                      className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Trainer ID (Optional)</label>
                    <input
                      type="text"
                      value={trainerCodeManual}
                      onChange={(e) => setTrainerCodeManual(e.target.value)}
                      placeholder="e.g. SMIT-TR-105"
                      className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Specific Issue</label>
                <input
                  type="text"
                  value={specificIssue}
                  onChange={(e) => setSpecificIssue(e.target.value)}
                  placeholder="e.g. Repeated late arrival by 30+ minutes"
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Detailed Explanation</label>
                <textarea
                  rows={3}
                  value={detailedExplanation}
                  onChange={(e) => setDetailedExplanation(e.target.value)}
                  placeholder="Provide factual dates, times, or prior communication…"
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          )}

          {/* File Attachments */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Supporting Image or Document (up to 3 files, JPG/PNG/PDF/DOCX, max 5 MB each)
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:border-smit-600 text-xs text-slate-600 dark:text-slate-400">
              <Upload className="h-4 w-4" />
              <span>
                {files.length > 0
                  ? `${files.length} file(s) selected: ${files.map((f) => f.name).join(', ')}`
                  : 'Click to upload screenshots, photos, or notices'}
              </span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                className="hidden"
                onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
              />
            </label>
          </div>

          {config?.settings.allowAnonymousComplaints && (
            <label className="flex items-start gap-2.5 pt-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Submit anonymously</strong> — hides your name, student ID, and phone number from trainers and department staff while allowing administrators to track resolution.
              </span>
            </label>
          )}
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/student')}
            className="px-4 py-2.5 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
          >
            {submitting ? 'Submitting complaint…' : 'Submit Complaint'}
          </button>
        </div>
      </form>
    </div>
  );
}

function StudentComplaintsList() {
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: '50' });
      if (search.trim()) params.set('search', search.trim());
      if (status !== 'All') params.set('status', status);
      const { data } = await api.get<{ items: ComplaintItem[] }>(`/complaints?${params.toString()}`);
      setItems(data.items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">My complaints</h1>
        <Link to="/student/submit" className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md">
          New Complaint
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by tracking ID, title, or category…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="All">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading complaints…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No complaints match your filter.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Tracking ID</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                    <Link to={`/student/complaints/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                      {c.trackingId}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-medium max-w-xs truncate">{c.title}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{c.category}</td>
                  <td className="py-3 px-4"><PriorityLabel priority={c.priority} /></td>
                  <td className="py-3 px-4"><StatusLabel status={c.status} /></td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{formatDate(c.complaintDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function StudentFeedbackView() {
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [resolved, setResolved] = useState<ComplaintItem[]>([]);

  useEffect(() => {
    api.get<{ items: FeedbackItem[] }>('/feedback').then((r) => setFeedbacks(r.data.items)).catch(() => {});
    api.get<{ items: ComplaintItem[] }>('/complaints?status=Resolved&pageSize=50').then((r) => setResolved(r.data.items)).catch(() => {});
  }, []);

  const awaiting = resolved.filter((c) => !c.feedback);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">Feedback & ratings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Rate how effectively your resolved complaints were handled.</p>
      </div>

      {awaiting.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Awaiting your feedback</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {awaiting.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">{c.title}</p>
                  <p className="font-mono text-xs text-slate-500">{c.trackingId} · Resolved {formatDate(c.resolvedAt)}</p>
                </div>
                <Link to={`/student/complaints/${c.id}`} className="px-3 py-1.5 text-xs font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md whitespace-nowrap">
                  Submit Rating
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Submitted ratings</h2>
        {feedbacks.length === 0 ? (
          <p className="text-sm text-slate-500">You have not submitted feedback for any resolved complaints yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {feedbacks.map((f) => (
              <div key={f.id} className="py-4 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-xs font-medium text-smit-600 dark:text-smit-400">{f.trackingId}</p>
                  <span className="text-xs font-medium tabular-nums">{f.rating} / 5 · {f.resolutionSatisfaction}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200">{f.comments}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function StudentPortal() {
  const { unreadCount } = useApp();
  const navItems: NavEntry[] = [
    { label: 'Dashboard', to: '/student', icon: LayoutDashboard },
    { label: 'Submit Complaint', to: '/student/submit', icon: FilePlus2 },
    { label: 'My Complaints', to: '/student/complaints', icon: ListChecks },
    { label: 'Notifications', to: '/student/notifications', icon: Bell, badge: unreadCount },
    { label: 'Feedback', to: '/student/feedback', icon: Star },
    { label: 'Profile Settings', to: '/student/profile', icon: UserCircle },
  ];

  return (
    <DashboardLayout
      roleTitle="Student Portal"
      breadcrumb="Saylani SCMS / Student Workspace"
      navItems={navItems}
      notificationsPath="/student/notifications"
    >
      <Routes>
        <Route index element={<StudentHome />} />
        <Route path="submit" element={<SubmitComplaintView />} />
        <Route path="complaints" element={<StudentComplaintsList />} />
        <Route path="complaints/:id" element={<ComplaintDetailView backPath="/student/complaints" />} />
        <Route path="notifications" element={<NotificationsView basePath="/student/complaints" />} />
        <Route path="feedback" element={<StudentFeedbackView />} />
        <Route path="profile" element={<ProfileSettingsView />} />
      </Routes>
    </DashboardLayout>
  );
}
