import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  KeyRound,
  Upload,
  Download,
  FileDown,
  Star,
  Copy,
  Check,
  Database,
} from 'lucide-react';
import { api, extractApiError, getAuthToken } from '../api/client';
import { useApp } from '../context/AppContext';
import {
  AnalyticsPayload,
  AuditLogItem,
  AuthUser,
  CampusSummary,
  ComplaintItem,
  DepartmentSummary,
  FeedbackItem,
  PasswordResetRequestItem,
} from '../types';
import { formatDateTime } from '../components/StatusLabel';
import { exportComplaintsToExcel, exportComplaintsToPDF } from '../components/ExportUtils';

export function AdminUsersView({ role, title }: { role: 'student' | 'trainer'; title: string }) {
  const { config, showToast, refreshConfig } = useApp();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddTrainer, setShowAddTrainer] = useState(false);

  const [newTrainer, setNewTrainer] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    trainerCode: '',
    departmentId: '',
    campusId: '',
    specialization: '',
    password: '',
  });

  const [resetTarget, setResetTarget] = useState<AuthUser | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ items: AuthUser[] }>(`/admin/users?role=${role}`);
      setUsers(data.items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleStatus = async (u: AuthUser) => {
    try {
      await api.patch(`/admin/users/${u.id}/status`, { isActive: !u.isActive });
      showToast(`${u.fullName} is now ${!u.isActive ? 'active' : 'deactivated'}.`);
      void load();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleCreateTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/trainers', {
        ...newTrainer,
        departmentId: newTrainer.departmentId || config?.departments[0]?.id || '',
        campusId: newTrainer.campusId || config?.campuses[0]?.id || '',
      });
      showToast('Trainer account created.');
      setShowAddTrainer(false);
      setNewTrainer({
        fullName: '',
        email: '',
        mobileNumber: '',
        trainerCode: '',
        departmentId: '',
        campusId: '',
        specialization: '',
        password: '',
      });
      void load();
      void refreshConfig();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await api.post(`/admin/users/${resetTarget.id}/reset-password`, { newPassword });
      showToast(`Password updated for ${resetTarget.fullName}.`);
      setResetTarget(null);
      setNewPassword('');
      void load();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">{title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {users.length} account(s) registered. Assign passwords for sample profiles to test role login.
          </p>
        </div>
        {role === 'trainer' && (
          <button
            type="button"
            onClick={() => setShowAddTrainer((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md"
          >
            <Plus className="h-4 w-4" />
            <span>Add Trainer</span>
          </button>
        )}
      </div>

      {showAddTrainer && (
        <form onSubmit={handleCreateTrainer} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold">New Trainer / Department Staff</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required placeholder="Full Name" value={newTrainer.fullName} onChange={(e) => setNewTrainer((p) => ({ ...p, fullName: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input required type="email" placeholder="Email Address" value={newTrainer.email} onChange={(e) => setNewTrainer((p) => ({ ...p, email: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input required placeholder="Trainer Code (e.g. SMIT-TR-205)" value={newTrainer.trainerCode} onChange={(e) => setNewTrainer((p) => ({ ...p, trainerCode: e.target.value }))} className="px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input placeholder="Mobile Number" value={newTrainer.mobileNumber} onChange={(e) => setNewTrainer((p) => ({ ...p, mobileNumber: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={newTrainer.campusId} onChange={(e) => setNewTrainer((p) => ({ ...p, campusId: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {(config?.campuses || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={newTrainer.departmentId} onChange={(e) => setNewTrainer((p) => ({ ...p, departmentId: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {(config?.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input placeholder="Specialization" value={newTrainer.specialization} onChange={(e) => setNewTrainer((p) => ({ ...p, specialization: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 sm:col-span-2" />
            <input required minLength={8} type="password" placeholder="Initial Password (min 8)" value={newTrainer.password} onChange={(e) => setNewTrainer((p) => ({ ...p, password: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md">
            Create Trainer Account
          </button>
        </form>
      )}

      {resetTarget && (
        <form onSubmit={handleResetPassword} className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 space-y-1">
            <p className="text-xs font-semibold">Set new password for {resetTarget.fullName} ({resetTarget.email})</p>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex gap-2 sm:self-end">
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-smit-600 rounded-md">Save</button>
            <button type="button" onClick={() => setResetTarget(null)} className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-md">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading accounts…</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">{role === 'trainer' ? 'Trainer Code' : 'Student ID'}</th>
                <th className="py-3 px-4">Campus</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium">{u.fullName}{u.isSample ? <span className="ml-1.5 text-[11px] font-normal text-slate-400">(sample)</span> : null}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{u.email}</td>
                  <td className="py-3 px-4 font-mono text-xs">{role === 'trainer' ? u.trainerProfile?.trainerCode : u.studentProfile?.studentId}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">{u.campusName}</td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span className={u.isActive ? 'text-smit-green-700 dark:text-smit-green-400' : 'text-rose-700 dark:text-rose-400'}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => { setResetTarget(u); setNewPassword(''); }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Set Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(u)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminCampusesView() {
  const { showToast, refreshConfig } = useApp();
  const [campuses, setCampuses] = useState<CampusSummary[]>([]);
  const [form, setForm] = useState({ name: '', code: '', city: '', headOfCampus: '', activeBatches: '4' });

  const load = useCallback(async () => {
    const { data } = await api.get<{ items: CampusSummary[] }>('/admin/campuses');
    setCampuses(data.items);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/campuses', { ...form, activeBatches: Number(form.activeBatches) });
      setForm({ name: '', code: '', city: '', headOfCampus: '', activeBatches: '4' });
      showToast('Campus added.');
      void load();
      void refreshConfig();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/campuses/${id}`);
      showToast('Campus removed.');
      void load();
      void refreshConfig();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Manage campuses</h1>
      <form onSubmit={handleAdd} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <input required placeholder="Campus Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="lg:col-span-2 px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <input required placeholder="Code (e.g. ISB-G10)" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} className="px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <input required placeholder="City" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <input type="number" min={0} placeholder="Batches" value={form.activeBatches} onChange={(e) => setForm((p) => ({ ...p, activeBatches: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md">Add Campus</button>
      </form>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Campus</th>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">City</th>
              <th className="py-3 px-4 text-right">Batches</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {campuses.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-medium">{c.name}</td>
                <td className="py-3 px-4 font-mono text-xs">{c.code}</td>
                <td className="py-3 px-4 text-xs">{c.city}</td>
                <td className="py-3 px-4 text-right tabular-nums">{c.activeBatches}</td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => void handleDelete(c.id)} className="text-rose-600 hover:text-rose-800" aria-label={`Remove ${c.name}`}>
                    <Trash2 className="h-4 w-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminDepartmentsView() {
  const { showToast, refreshConfig } = useApp();
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [form, setForm] = useState({ name: '', code: '', headName: '', slaHours: '48', description: '' });

  const load = useCallback(async () => {
    const { data } = await api.get<{ items: DepartmentSummary[] }>('/admin/departments');
    setDepartments(data.items);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/departments', { ...form, slaHours: Number(form.slaHours) });
      setForm({ name: '', code: '', headName: '', slaHours: '48', description: '' });
      showToast('Department added.');
      void load();
      void refreshConfig();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/departments/${id}`);
      showToast('Department removed.');
      void load();
      void refreshConfig();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Manage departments</h1>
      <form onSubmit={handleAdd} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input required placeholder="Department Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="lg:col-span-2 px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <input required placeholder="Code (e.g. QA-01)" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} className="px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <input type="number" min={1} placeholder="SLA Hours" value={form.slaHours} onChange={(e) => setForm((p) => ({ ...p, slaHours: e.target.value }))} className="px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md">Add Department</button>
      </form>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Head</th>
              <th className="py-3 px-4 text-right">SLA (hrs)</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {departments.map((d) => (
              <tr key={d.id}>
                <td className="py-3 px-4 font-medium">{d.name}</td>
                <td className="py-3 px-4 font-mono text-xs">{d.code}</td>
                <td className="py-3 px-4 text-xs">{d.headName || '—'}</td>
                <td className="py-3 px-4 text-right tabular-nums">{d.slaHours}</td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => void handleDelete(d.id)} className="text-rose-600 hover:text-rose-800" aria-label={`Remove ${d.name}`}>
                    <Trash2 className="h-4 w-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsView() {
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [allComplaints, setAllComplaints] = useState<ComplaintItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<AnalyticsPayload>('/analytics'),
      api.get<{ items: ComplaintItem[] }>('/complaints?pageSize=100'),
      api.get<{ items: FeedbackItem[] }>('/feedback'),
    ])
      .then(([aRes, cRes, fRes]) => {
        setAnalytics(aRes.data);
        setAllComplaints(cRes.data.items);
        setFeedbacks(fRes.data.items);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Reports & feedback analytics</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Export complete institutional records in Excel or PDF format.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => exportComplaintsToExcel(allComplaints)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Excel</span>
          </button>
          <button
            type="button"
            onClick={() => exportComplaintsToPDF(allComplaints)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md text-white bg-smit-600 hover:bg-smit-700"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Trainer-Related Statistics */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Trainer-related complaints summary</h2>
        {!analytics || analytics.byTrainer.length === 0 ? (
          <p className="text-sm text-slate-500">No trainer-related complaints logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-3">Trainer</th>
                  <th className="py-2.5 px-3 text-right">Total Complaints</th>
                  <th className="py-2.5 px-3 text-right">Resolved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.byTrainer.map((t) => (
                  <tr key={t.trainer}>
                    <td className="py-2.5 px-3 font-medium">{t.trainer}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{t.total}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-smit-green-700 dark:text-smit-green-400">{t.resolved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Feedback Analytics */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Student resolution feedback</h2>
          <span className="text-sm font-semibold tabular-nums inline-flex items-center gap-1.5">
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
            <span>{analytics?.summary.averageRating || 0} / 5 avg ({feedbacks.length} reviews)</span>
          </span>
        </div>
        {feedbacks.length === 0 ? (
          <p className="text-sm text-slate-500">No student feedback submitted yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {feedbacks.map((f) => (
              <div key={f.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium text-smit-600 dark:text-smit-400">{f.trackingId} · {f.studentName}</span>
                  <span className="tabular-nums font-medium">{f.rating}/5 · {f.resolutionSatisfaction}</span>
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

export function AdminSettingsView() {
  const { config, refreshConfig, showToast } = useApp();
  const [portalTitle, setPortalTitle] = useState(config?.settings.portalTitle || 'Saylani Complaint Management System');
  const [allowAnonymous, setAllowAnonymous] = useState(Boolean(config?.settings.allowAnonymousComplaints));
  const [allowReg, setAllowReg] = useState(Boolean(config?.settings.allowStudentRegistration));
  const [defaultSlaHours, setDefaultSlaHours] = useState(String(config?.settings.defaultSlaHours || 48));
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoreSummary, setRestoreSummary] = useState<{
    complaints: number;
    users: number;
    campuses: number;
    departments: number;
  } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/admin/settings', {
        portalTitle,
        allowAnonymousComplaints: allowAnonymous,
        allowStudentRegistration: allowReg,
        defaultSlaHours: Number(defaultSlaHours),
      });
      await refreshConfig();
      showToast('System settings saved.');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      await api.post('/admin/settings/logo', fd);
      await refreshConfig();
      showToast('Official logo updated across all portals.');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    try {
      await api.delete('/admin/settings/logo');
      await refreshConfig();
      showToast('Custom logo removed.');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const token = getAuthToken();
      const resp = await fetch('/api/admin/backup', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Backup download failed.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `scms-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Full database backup downloaded.');
    } catch {
      showToast('Could not download backup file.', 'error');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleRestoreBackup = async (file: File | null) => {
    if (!file) return;
    setRestoringBackup(true);
    setRestoreSummary(null);
    try {
      const fd = new FormData();
      fd.append('backup', file);
      const { data } = await api.post<{
        ok: boolean;
        counts: { complaints: number; users: number; campuses: number; departments: number };
      }>('/admin/backup/restore', fd);
      setRestoreSummary(data.counts);
      await refreshConfig();
      showToast(`Backup restored: ${data.counts.complaints} complaints loaded.`);
    } catch (err) {
      showToast(extractApiError(err, 'Could not restore backup file.'), 'error');
    } finally {
      setRestoringBackup(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-2xl font-bold">System settings</h1>

      {/* Official Saylani Logo Upload Slot */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-bold">Official organization logo</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Upload the authorized Saylani Welfare International Trust logo asset (PNG, JPG, WebP, or SVG, max 2 MB). It will automatically appear on the landing page, login/registration screens, sidebar, and header.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <img
            src={config?.settings.logoUrl || '/assets/aistudio/images__1__e3bb5b6e.png'}
            alt="Current Official SMIT Logo"
            referrerPolicy="no-referrer"
            className="h-14 w-[170px] object-cover object-center rounded border border-slate-200 dark:border-slate-700 bg-white"
          />
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploadingLogo ? 'Uploading…' : 'Upload Replacement Logo'}</span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg"
              className="hidden"
              onChange={(e) => void handleLogoUpload(e.target.files?.[0] || null)}
            />
          </label>
          {config?.settings.logoUrl && (
            <button
              type="button"
              onClick={() => void handleRemoveLogo()}
              className="px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900 rounded-md"
            >
              Reset to Default Logo
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Portal policies</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium">Portal Title</label>
            <input type="text" value={portalTitle} onChange={(e) => setPortalTitle(e.target.value)} className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium">Default SLA Response (hours)</label>
            <input type="number" min={1} max={720} value={defaultSlaHours} onChange={(e) => setDefaultSlaHours(e.target.value)} className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
        </div>
        <div className="space-y-2.5 text-sm">
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={allowAnonymous} onChange={(e) => setAllowAnonymous(e.target.checked)} />
            <span>Allow students to file anonymous complaints</span>
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={allowReg} onChange={(e) => setAllowReg(e.target.checked)} />
            <span>Allow self-service student registration</span>
          </label>
        </div>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md">
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </form>

      {/* Permanent Database & Backup / Restore */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Database className="h-5 w-5 text-smit-600 dark:text-smit-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Database storage &amp; backup recovery
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Current engine:{' '}
              <strong className={config?.mongoConnected ? 'text-smit-green-700 dark:text-smit-green-400' : 'text-amber-700 dark:text-amber-400'}>
                {config?.mongoConnected
                  ? 'MongoDB Atlas connected (permanent cloud storage)'
                  : 'Local preview disk (.data/scms-db.json) — temporary across container restarts'}
              </strong>
            </p>
          </div>
        </div>

        {!config?.mongoConnected && (
          <div className="p-4 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
            <p className="font-semibold">To ensure complaints never reset after inactivity or restarts:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Create a free cluster at MongoDB Atlas (mongodb.com/atlas) and copy your connection URI.</li>
              <li>Open the hosting <strong>Secrets / Environment Variables</strong> panel and add <code className="font-mono">MONGODB_URI</code> (plus a fixed <code className="font-mono">JWT_SECRET</code>).</li>
              <li>Restart the app — all complaints, comments, users, and audit logs will persist permanently in MongoDB.</li>
            </ol>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={downloadingBackup}
            onClick={() => void handleDownloadBackup()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingBackup ? 'Exporting…' : 'Download Full Backup (.json)'}</span>
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{restoringBackup ? 'Restoring…' : 'Restore Backup (.json)'}</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.target.value = '';
                void handleRestoreBackup(file);
              }}
            />
          </label>
        </div>

        {restoreSummary && (
          <p className="text-xs font-medium text-smit-green-700 dark:text-smit-green-400">
            Restored {restoreSummary.complaints} complaints, {restoreSummary.users} users, {restoreSummary.campuses} campuses, and {restoreSummary.departments} departments.
          </p>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          Email notifications (SMTP):{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {config?.settings.smtpConfigured ? 'Configured' : 'Not configured — add SMTP_HOST, SMTP_USER, SMTP_PASS in Secrets'}
          </strong>
        </p>
      </div>
    </div>
  );
}

export function AdminAuditLogsView() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  useEffect(() => {
    api.get<{ items: AuditLogItem[] }>('/admin/audit-logs').then((r) => setLogs(r.data.items)).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Audit logs</h1>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">{l.actorName} ({l.actorRole})</td>
                <td className="py-3 px-4 font-mono text-xs text-smit-600 dark:text-smit-400 whitespace-nowrap">{l.action}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminPasswordResetsView() {
  const { showToast } = useApp();
  const [items, setItems] = useState<PasswordResetRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<{ email: string; code: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ items: PasswordResetRequestItem[] }>('/admin/password-resets');
      setItems(data.items);
    } catch (err) {
      showToast(extractApiError(err, 'Could not load password reset requests.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleIssueCode = async (req: PasswordResetRequestItem) => {
    setIssuingId(req.id);
    setCopied(false);
    try {
      const { data } = await api.post<{ id: string; email: string; code: string; expiresAt: string }>(
        `/admin/password-resets/${req.id}/issue-code`
      );
      setIssuedCode({ email: data.email, code: data.code, expiresAt: data.expiresAt });
      showToast(`One-time reset code issued for ${data.email}.`);
      void load();
    } catch (err) {
      showToast(extractApiError(err, 'Could not issue reset code.'), 'error');
    } finally {
      setIssuingId(null);
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      await api.delete(`/admin/password-resets/${id}`);
      showToast('Password reset request dismissed.');
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      showToast(extractApiError(err, 'Could not dismiss request.'), 'error');
    }
  };

  const handleCopyCode = async () => {
    if (!issuedCode) return;
    try {
      await navigator.clipboard.writeText(issuedCode.code);
      setCopied(true);
      showToast('6-digit code copied to clipboard.');
    } catch {
      showToast('Select and copy the code manually.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          Password reset requests
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Verify the user&apos;s identity, then issue a one-time 6-digit code valid for 15 minutes.
        </p>
      </div>

      {issuedCode && (
        <div className="p-5 rounded-xl border border-smit-green-300 dark:border-smit-green-800 bg-smit-green-50/70 dark:bg-smit-green-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-smit-green-800 dark:text-smit-green-300">
              One-time reset code generated (shown once)
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200">
              Account: <span className="font-medium">{issuedCode.email}</span> · Expires{' '}
              <span className="font-mono text-xs">{formatDateTime(issuedCode.expiresAt)}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-2xl font-bold tracking-[0.25em] text-slate-900 dark:text-slate-50 px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              {issuedCode.code}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading reset requests…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No pending password reset requests.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Note</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Requested</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {items.map((req) => (
                <tr key={req.id}>
                  <td className="py-3 px-4 font-medium whitespace-nowrap">{req.email}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {req.userName ? `${req.userName} · ${req.userRole}` : 'Unmatched email'}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-[220px] truncate">
                    {req.note || '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                    <span
                      className={
                        req.status === 'completed'
                          ? 'text-smit-green-700 dark:text-smit-green-400'
                          : req.status === 'code_issued'
                            ? 'text-smit-600 dark:text-smit-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {req.status === 'code_issued'
                        ? 'Code Issued'
                        : req.status === 'completed'
                          ? 'Completed'
                          : 'Pending'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                    {formatDateTime(req.requestedAt)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                    {req.userId && req.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={issuingId === req.id}
                        onClick={() => void handleIssueCode(req)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline disabled:opacity-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>{issuingId === req.id ? 'Issuing…' : req.status === 'code_issued' ? 'Reissue Code' : 'Issue Code'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDismiss(req.id)}
                      className="text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      Dismiss
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
