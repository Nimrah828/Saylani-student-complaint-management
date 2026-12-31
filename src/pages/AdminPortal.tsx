import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Users,
  GraduationCap,
  Building2,
  MapPin,
  BarChart3,
  Settings,
  ScrollText,
  Bell,
  Search,
  Download,
  FileDown,
  KeyRound,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { DashboardLayout, NavEntry } from '../components/DashboardLayout';
import { ComplaintDetailView } from '../components/ComplaintDetailView';
import { NotificationsView } from '../components/NotificationsView';
import { StatusLabel, PriorityLabel, formatDate, formatDateTime } from '../components/StatusLabel';
import { exportComplaintsToExcel, exportComplaintsToPDF } from '../components/ExportUtils';
import {
  AdminUsersView,
  AdminCampusesView,
  AdminDepartmentsView,
  AdminReportsView,
  AdminSettingsView,
  AdminAuditLogsView,
  AdminPasswordResetsView,
} from './AdminManagementViews';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  AnalyticsPayload,
  ComplaintItem,
} from '../types';

const PRIORITY_COLORS = ['#64748b', '#0068a5', '#d97706', '#dc2626'];

function AdminHome() {
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [recent, setRecent] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<AnalyticsPayload>('/analytics'),
      api.get<{ items: ComplaintItem[] }>('/complaints?pageSize=8'),
    ])
      .then(([aRes, cRes]) => {
        setAnalytics(aRes.data);
        setRecent(cRes.data.items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !analytics) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      </div>
    );
  }

  const s = analytics.summary;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
            Executive Governance Overview
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportComplaintsToExcel(recent)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => exportComplaintsToPDF(recent)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md text-white bg-smit-600 hover:bg-smit-700 whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* 8-metric executive summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y md:divide-y divide-slate-200 dark:divide-slate-800">
        {[
          { label: 'Total Complaints', value: s.totalComplaints, tone: '' },
          { label: 'Pending Review', value: s.pendingComplaints, tone: 'text-amber-700 dark:text-amber-400' },
          { label: 'In Progress', value: s.inProgressComplaints, tone: 'text-blue-700 dark:text-blue-400' },
          { label: 'Resolved', value: s.resolvedComplaints, tone: 'text-smit-green-700 dark:text-smit-green-400' },
          { label: 'Rejected', value: s.rejectedComplaints, tone: 'text-rose-700 dark:text-rose-400' },
          { label: 'Total Students', value: s.totalStudents, tone: '' },
          { label: 'Total Trainers', value: s.totalTrainers, tone: '' },
          { label: 'Campuses', value: s.totalCampuses, tone: '' },
        ].map((metric, idx) => (
          <div
            key={metric.label}
            className={`p-5 ${idx % 4 !== 0 ? 'md:border-l border-slate-200 dark:border-slate-800' : ''}`}
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</p>
            <p className={`mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums ${metric.tone}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-bold mb-1">Monthly complaint volume</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Submitted vs. resolved across the last 6 months</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="submitted" stroke="#0068a5" fill="#0068a5" fillOpacity={0.14} name="Submitted" />
                <Area type="monotone" dataKey="resolved" stroke="#78b833" fill="#78b833" fillOpacity={0.18} name="Resolved" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-bold mb-1">Priority overview</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Distribution by urgency level</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.byPriority} dataKey="count" nameKey="priority" innerRadius={48} outerRadius={80} paddingAngle={2}>
                  {analytics.byPriority.map((entry, idx) => (
                    <Cell key={entry.priority} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs pt-2">
            {analytics.byPriority.map((p, idx) => (
              <div key={p.priority} className="flex items-center justify-between px-2 py-1">
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PRIORITY_COLORS[idx] }} />
                  <span>{p.priority}</span>
                </span>
                <span className="font-mono tabular-nums font-medium">{p.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-bold mb-1">Campus-wise complaints</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Open vs. resolved cases per campus</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byCampus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="campus" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="open" stackId="a" fill="#d97706" name="Open" radius={[0, 0, 0, 0]} />
                <Bar dataKey="resolved" stackId="a" fill="#78b833" name="Resolved" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-bold mb-1">Top complaint categories</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Most frequent issues logged across batches</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byCategory.slice(0, 6)} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="category" type="category" width={135} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0068a5" name="Complaints" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Complaints & Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent complaints</h2>
            <Link to="/admin/complaints" className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline">
              Manage all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Campus</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {recent.slice(0, 6).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                      <Link to={`/admin/complaints/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                        {c.trackingId}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium max-w-[240px] truncate">{c.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {c.campusName.replace(' Campus', '')}
                    </td>
                    <td className="py-3 px-4"><PriorityLabel priority={c.priority} /></td>
                    <td className="py-3 px-4"><StatusLabel status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Latest activity</h2>
            <Link to="/admin/audit-logs" className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline">
              Audit log
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
            {analytics.recentActivities.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5 space-y-0.5">
                <p className="font-medium text-slate-800 dark:text-slate-200">{log.summary}</p>
                <p className="text-slate-500 dark:text-slate-400">
                  {log.actorName} · {formatDateTime(log.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminAllComplaints() {
  const { config } = useApp();
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [category, setCategory] = useState('All');
  const [campusId, setCampusId] = useState('All');
  const [trainerName, setTrainerName] = useState('');
  const [batch, setBatch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '12' });
      if (search.trim()) params.set('search', search.trim());
      if (status !== 'All') params.set('status', status);
      if (priority !== 'All') params.set('priority', priority);
      if (category !== 'All') params.set('category', category);
      if (campusId !== 'All') params.set('campusId', campusId);
      if (trainerName.trim()) params.set('trainerName', trainerName.trim());
      if (batch.trim()) params.set('batch', batch.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const { data } = await api.get<{
        items: ComplaintItem[];
        pagination: { page: number; total: number; totalPages: number };
      }>(`/complaints?${params.toString()}`);
      setItems(data.items);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [page, search, status, priority, category, campusId, trainerName, batch, dateFrom, dateTo]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetFilters = () => {
    setSearch('');
    setStatus('All');
    setPriority('All');
    setCategory('All');
    setCampusId('All');
    setTrainerName('');
    setBatch('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            All complaints
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {total} total records matching current filters.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportComplaintsToExcel(items)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => exportComplaintsToPDF(items)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md text-white bg-smit-600 hover:bg-smit-700"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="ID, Student, Title…"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">All Statuses</option>
            {ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">All Priorities</option>
            {ALL_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={campusId} onChange={(e) => { setCampusId(e.target.value); setPage(1); }} className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">All Campuses</option>
            {(config?.campuses || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">All Categories</option>
            {(config?.categories || []).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
          <input type="text" value={trainerName} onChange={(e) => { setTrainerName(e.target.value); setPage(1); }} placeholder="Filter by trainer name" className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input type="text" value={batch} onChange={(e) => { setBatch(e.target.value); setPage(1); }} placeholder="Batch (e.g. Batch 12)" className="px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <div className="flex gap-2">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" aria-label="From date" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" aria-label="To date" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={resetFilters} className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100">
            Reset filters
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading complaints…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No complaints matched your criteria.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Tracking ID</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Campus</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                    <Link to={`/admin/complaints/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                      {c.trackingId}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-medium max-w-[240px] truncate">{c.title}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {c.isAnonymous ? 'Anonymous' : c.studentName}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {c.campusName.replace(' Campus', '')}
                  </td>
                  <td className="py-3 px-4"><PriorityLabel priority={c.priority} /></td>
                  <td className="py-3 px-4"><StatusLabel status={c.status} /></td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{formatDate(c.complaintDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 tabular-nums">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40">Prev</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPortal() {
  const { unreadCount } = useApp();
  const navItems: NavEntry[] = [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
    { label: 'All Complaints', to: '/admin/complaints', icon: FileSpreadsheet },
    { label: 'Manage Students', to: '/admin/students', icon: GraduationCap },
    { label: 'Manage Trainers', to: '/admin/trainers', icon: Users },
    { label: 'Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Campuses', to: '/admin/campuses', icon: MapPin },
    { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
    { label: 'Notifications', to: '/admin/notifications', icon: Bell, badge: unreadCount },
    { label: 'Password Resets', to: '/admin/password-resets', icon: KeyRound },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ScrollText },
    { label: 'System Settings', to: '/admin/settings', icon: Settings },
  ];

  return (
    <DashboardLayout
      roleTitle="Administrator Panel"
      breadcrumb="Saylani SCMS / Administration Console"
      navItems={navItems}
      notificationsPath="/admin/notifications"
    >
      <Routes>
        <Route index element={<AdminHome />} />
        <Route path="complaints" element={<AdminAllComplaints />} />
        <Route path="complaints/:id" element={<ComplaintDetailView backPath="/admin/complaints" />} />
        <Route path="students" element={<AdminUsersView role="student" title="Manage students" />} />
        <Route path="trainers" element={<AdminUsersView role="trainer" title="Manage trainers & faculty" />} />
        <Route path="departments" element={<AdminDepartmentsView />} />
        <Route path="campuses" element={<AdminCampusesView />} />
        <Route path="reports" element={<AdminReportsView />} />
        <Route path="notifications" element={<NotificationsView basePath="/admin/complaints" />} />
        <Route path="password-resets" element={<AdminPasswordResetsView />} />
        <Route path="audit-logs" element={<AdminAuditLogsView />} />
        <Route path="settings" element={<AdminSettingsView />} />
      </Routes>
    </DashboardLayout>
  );
}
