import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateTime } from './StatusLabel';

export function NotificationsView({ basePath }: { basePath: string }) {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useApp();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            Notifications
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'You are all caught up'} · In-app notification center ready for email and Expo push dispatch.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-2">
          <Bell className="h-8 w-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No notifications yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Complaint submissions, assignments, status updates, and resolutions will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.isRead ? 'bg-smit-50/40 dark:bg-smit-950/15' : ''
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {n.title}
                  {!n.isRead && (
                    <span className="ml-2 text-xs font-normal text-smit-600 dark:text-smit-400">· New</span>
                  )}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {formatDateTime(n.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {n.complaintId && (
                  <Link
                    to={`${basePath}/${n.complaintId}`}
                    onClick={() => {
                      if (!n.isRead) void markNotificationRead(n.id);
                    }}
                    className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline"
                  >
                    View case
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
