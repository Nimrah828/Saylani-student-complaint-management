import { Link, useLocation } from 'react-router-dom';
import { Moon, Sun, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { BrandMark } from './BrandMark';
import { useTheme } from '../context/ThemeContext';
import { useApp } from '../context/AppContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { user } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Overview', to: '/' },
    { label: 'About', to: '/about' },
    { label: 'Track', to: '/track' },
    { label: 'Register', to: '/register' },
  ];

  const primaryTo = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'trainer'
        ? '/trainer'
        : '/student'
    : '/login';
  const primaryLabel = user ? 'Open Dashboard' : 'Sign In';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-smit-600 dark:hover:text-smit-400 ${
                    active
                      ? 'text-smit-600 dark:text-smit-400 underline underline-offset-8 decoration-2'
                      : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <Link
              to={primaryTo}
              className="px-4 py-2 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 dark:bg-smit-500 dark:hover:bg-smit-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {primaryLabel}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-3">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-smit-600 dark:hover:text-smit-400"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex items-center gap-3 border-t border-slate-200 dark:border-slate-800">
              <Link
                to={primaryTo}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2.5 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 rounded-md"
              >
                {primaryLabel}
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                aria-label="Toggle color theme"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandMark compact />
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Saylani Mass IT Training Program · Complaint Intake, Tracking & Resolution Portal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Link to="/about" className="hover:text-smit-600 dark:hover:text-smit-400">About SCMS</Link>
            <Link to="/track" className="hover:text-smit-600 dark:hover:text-smit-400">Track Complaint</Link>
            <Link to="/login" className="hover:text-smit-600 dark:hover:text-smit-400">Portal Sign In</Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-smit-600 dark:hover:text-smit-400 whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
