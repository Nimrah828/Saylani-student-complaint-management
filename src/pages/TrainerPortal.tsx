import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  MessageSquareText,
  Bell,
  UserCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { DashboardLayout, NavEntry } from '../components/DashboardLayout';
import { ComplaintDetailView } from '../components/ComplaintDetailView';
import { NotificationsView } from '../components/NotificationsView';
import { ProfileSettingsView } from '../components/ProfileSettingsView';
import { StatusLabel, PriorityLabel, formatDate } from '../components/StatusLabel';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';
import { ALL_STATUSES, ComplaintItem } from '../types';

function TrainerHome() {
  const { user } = useApp();
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ items: ComplaintItem[] }>('/complaints?pageSize=50')
      .then((res) => setItems(res.data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const assigned = items.length;
  const inProgress = items.filter((c) => c.status === 'In Progress').length;
  const resolved = items.filter((c) => c.status === 'Resolved').length;
  const needsAction = items.filter((c) => ['Assigned', 'Under Review', 'Reopened'].includes(c.status)).length;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
          {user?.departmentName || 'Department'} · {user?.campusName || 'Campus'}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1">
          Trainer & Department Panel
        </h1>
      </div>

      <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
        <ShieldCheck className="h-4 w-4 text-smit-600 dark:text-smit-400 mt-0.5 shrink-0" />
        <p>
          Access is strictly scoped to complaints assigned directly to you or your authorized department ({user?.departmentName || 'Unassigned'}). Anonymous student identities are automatically redacted by the server.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Cases</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{assigned}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Awaiting Update</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{needsAction}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">In Investigation</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-blue-700 dark:text-blue-400">{inProgress}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Resolved</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-smit-green-700 dark:text-smit-green-400">{resolved}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Assigned queue</h2>
          <Link to="/trainer/assigned" className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline">
            View all assigned
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading assigned cases…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No complaints are currently assigned to you or your department.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Tracking ID</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Batch / Timing</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {items.slice(0, 8).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                      <Link to={`/trainer/assigned/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                        {c.trackingId}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium max-w-xs truncate">{c.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">{c.batchNumber} · {c.courseName}</td>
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

function AssignedList({ onlyWithNotes = false }: { onlyWithNotes?: boolean }) {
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
      setItems(
        onlyWithNotes
          ? data.items.filter((c) => c.investigationNotes.length > 0 || c.status === 'In Progress')
          : data.items
      );
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [search, status, onlyWithNotes]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          {onlyWithNotes ? 'Investigation updates' : 'Assigned complaints'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Click any case to review student/batch context and post investigation updates to administration.
        </p>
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
          <div className="p-10 text-center text-sm text-slate-500">No assigned complaints found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Tracking ID</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                    <Link to={`/trainer/assigned/${c.id}`} className="text-smit-600 dark:text-smit-400 hover:underline font-medium">
                      {c.trackingId}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-medium max-w-xs truncate">{c.title}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{c.studentName}</td>
                  <td className="py-3 px-4"><PriorityLabel priority={c.priority} /></td>
                  <td className="py-3 px-4"><StatusLabel status={c.status} /></td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{c.investigationNotes.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function TrainerPortal() {
  const { unreadCount } = useApp();
  const navItems: NavEntry[] = [
    { label: 'Dashboard', to: '/trainer', icon: LayoutDashboard },
    { label: 'Assigned Complaints', to: '/trainer/assigned', icon: ClipboardList },
    { label: 'Investigation Updates', to: '/trainer/updates', icon: MessageSquareText },
    { label: 'Notifications', to: '/trainer/notifications', icon: Bell, badge: unreadCount },
    { label: 'Profile', to: '/trainer/profile', icon: UserCircle },
  ];

  return (
    <DashboardLayout
      roleTitle="Trainer / Department Panel"
      breadcrumb="Saylani SCMS / Department Workspace"
      navItems={navItems}
      notificationsPath="/trainer/notifications"
    >
      <Routes>
        <Route index element={<TrainerHome />} />
        <Route path="assigned" element={<AssignedList />} />
        <Route path="assigned/:id" element={<ComplaintDetailView backPath="/trainer/assigned" />} />
        <Route path="updates" element={<AssignedList onlyWithNotes />} />
        <Route path="notifications" element={<NotificationsView basePath="/trainer/assigned" />} />
        <Route path="profile" element={<ProfileSettingsView />} />
      </Routes>
    </DashboardLayout>
  );
}
