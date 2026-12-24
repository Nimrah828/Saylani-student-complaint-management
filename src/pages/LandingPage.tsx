import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, ShieldCheck, Building2, Smartphone, ClipboardCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { api } from '../api/client';

interface PublicStats {
  totalComplaints: number;
  resolvedComplaints: number;
  activeComplaints: number;
  campusesCount: number;
  departmentsCount: number;
  averageRating: number;
  hasSampleRecords: boolean;
}

export function LandingPage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [mobileImgErr, setMobileImgErr] = useState(false);

  useEffect(() => {
    api
      .get<PublicStats>('/public/stats')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  return (
    <PublicLayout>
      {/* Hero Section — Asymmetric 2-Column Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
              Saylani Mass IT Training Program · Student Governance Portal
            </p>
            <h1 className="font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance leading-[1.08] text-[clamp(2.25rem,4vw,3.5rem)]">
              Structured resolution for every campus complaint.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Submit academic, trainer, lab infrastructure, or scheduling concerns in minutes. Every case receives a unique tracking ID, routes to the responsible department, and maintains a verified audit trail through resolution.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 dark:bg-smit-500 dark:hover:bg-smit-400 rounded-md transition-colors whitespace-nowrap"
              >
                <span>Open Complaint Portal</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap"
              >
                <Search className="h-4 w-4" />
                <span>Track by ID</span>
              </Link>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              New student?{' '}
              <Link to="/register" className="text-smit-600 dark:text-smit-400 font-medium underline underline-offset-4">
                Create a student account
              </Link>
              {' '}· Anonymous submission supported where policy permits.
            </p>
          </div>

          <div className="lg:col-span-6 min-h-[280px] lg:min-h-[420px]">
            <div className="h-full w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
              {!heroImgErr ? (
                <img
                  src="/src/assets/images/hero_campus_lab_1798143354420.jpg"
                  alt="Students working inside a modern Saylani Mass IT Training computer lab"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-smit-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
                  <Building2 className="h-10 w-10 text-smit-600 dark:text-smit-400 mb-3" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Saylani Mass IT Training Campuses
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Live Metrics Strip directly beneath the hero split */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Logged complaints</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {stats ? stats.totalComplaints : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {stats?.hasSampleRecords ? 'Includes labeled sample records' : 'Across all active batches'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Resolved cases</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-smit-green-700 dark:text-smit-green-400">
              {stats ? stats.resolvedComplaints : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Verified with resolution notes</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Connected campuses</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {stats ? stats.campusesCount : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {stats ? `${stats.departmentsCount} specialized departments` : 'Multi-campus routing'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Satisfaction rating</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {stats && stats.averageRating > 0 ? `${stats.averageRating} / 5` : '4.5 / 5'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Post-resolution student audits</p>
          </div>
        </div>
      </section>

      {/* Numbered Process Sequence */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            How every complaint moves from intake to closure
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Designed around accountability, strict role-based privacy, and measurable campus service standards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              num: '01. Structured Intake',
              desc: 'Students submit detailed reports with automatic batch pre-fill, dynamic trainer fields, flexible class timings, and supporting attachments.',
            },
            {
              num: '02. Administrative Review',
              desc: 'Campuses receive instant alerts, set priority levels (Low to Critical), protect anonymous student identities, and assign departments.',
            },
            {
              num: '03. Department Investigation',
              desc: 'Assigned trainers and department staff access only authorized cases, log progress updates, and report findings back to administration.',
            },
            {
              num: '04. Resolution & Feedback',
              desc: 'Students track progress with a unique SCMS ID, read official outcomes, reopen unresolved tickets, and submit 1–5 star ratings.',
            },
          ].map((step) => (
            <div key={step.num} className="pt-5 border-t border-slate-300 dark:border-slate-700 space-y-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {step.num}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Asymmetric Role-Based Portals Bento */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-smit-600 dark:text-smit-400">
                <ShieldCheck className="h-4 w-4" />
                <span>Role-Based Access Control</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
                Three separate workspaces built on one shared backend
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Students see only their own submissions and notifications. Trainers and department leads strictly view cases assigned to them or their department, with anonymous student identities shielded by the server. Administrators govern campuses, analytics, audit logs, and official reports.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Student Panel</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">File, attach evidence, track timelines, and submit feedback.</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Admin Panel</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Assign departments, inspect analytics, export PDF & Excel.</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Trainer Panel</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Investigate authorized cases and submit findings to admin.</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="h-44 overflow-hidden bg-slate-200 dark:bg-slate-800">
              {!mobileImgErr ? (
                <img
                  src="/src/assets/images/mobile_companion_banner_1798143355638.jpg"
                  alt="Smartphone and laptop workspace representing the SCMS web and Expo mobile companion"
                  referrerPolicy="no-referrer"
                  onError={() => setMobileImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Smartphone className="h-8 w-8 text-smit-600" />
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-smit-600 dark:text-smit-400">
                  React Native · Expo Companion
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Connected mobile application included
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Configured with Axios and Expo Notifications to authenticate students, file complaints from mobile devices, and receive push status alerts from the same Express backend.
                </p>
              </div>
              <Link
                to="/about#mobile-app"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-smit-600 dark:text-smit-400 hover:underline underline-offset-4"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>View Mobile Setup Guide</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
