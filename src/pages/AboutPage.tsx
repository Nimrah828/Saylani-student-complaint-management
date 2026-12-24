import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Smartphone, Server, Shield, Bell, Building2 } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../context/AppContext';

export function AboutPage() {
  const { config } = useApp();
  const [imgErr, setImgErr] = useState(false);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
              About Saylani Complaint Management System
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
              Built for accountable academic governance across every IT training campus.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              SCMS replaces informal WhatsApp threads and unlogged paper registers with a single auditable platform covering trainer evaluations, classroom schedules, lab infrastructure, internet reliability, and student support services.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <Shield className="h-4 w-4 text-smit-600 dark:text-smit-400 mb-2" />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Confidential by Default</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Anonymous complaint protection hides personal identifiers from department views.</p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <Server className="h-4 w-4 text-smit-600 dark:text-smit-400 mb-2" />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Shared MERN Backend</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">One Express REST API serving both the web dashboards and the Expo mobile app.</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[280px]">
            <div className="h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
              {!imgErr ? (
                <img
                  src="/src/assets/images/about_campus_hall_1798143355773.jpg"
                  alt="Lecture hall at Saylani Mass IT Training Program"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Building2 className="h-10 w-10 text-smit-600" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Campuses & SLA Directory */}
        <section className="space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
              Participating Campuses & Departments
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Each department operates under a target SLA response window tracked in the administrative dashboard.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Campus Name</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4 text-right">Active Batches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {(config?.campuses || []).map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{c.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{c.code}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{c.city}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300">{c.activeBatches}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* React Native / Expo Mobile Companion Section */}
        <section id="mobile-app" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-smit-600 dark:text-smit-400">
                <Smartphone className="h-4 w-4" />
                <span>Mobile Companion Project (/mobile)</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
                React Native & Expo Integration
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                The repository includes a ready-to-run Expo mobile project under <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">/mobile</code> wired via Axios to this shared Express REST API with Expo push notification token registration.
              </p>
            </div>
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md whitespace-nowrap shrink-0"
            >
              Register Student Account
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-sm">
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">01. Axios API Client</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Located at <code className="font-mono">mobile/src/api/client.ts</code>. Reads <code className="font-mono">EXPO_PUBLIC_API_URL</code> and attaches the JWT Bearer token via request interceptor.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">02. Student Login & Intake</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Screens for Login, Register, Dashboard KPIs, Complaint Submission (with dynamic trainer fields), Ticket List, and Timeline Detail.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5 text-smit-600 dark:text-smit-400" />
                <span>03. Expo Push Notifications</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Registers device tokens via <code className="font-mono">POST /api/mobile/push-token</code> and receives real-time status dispatch from the server push service.
              </p>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-200 rounded-lg p-4 font-mono text-xs overflow-x-auto leading-relaxed">
            <p className="text-smit-400"># Launch the Expo mobile companion locally</p>
            <p>cd mobile && npm install</p>
            <p>EXPO_PUBLIC_API_URL=&quot;https://your-scms-server-url/api&quot; npx expo start</p>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
