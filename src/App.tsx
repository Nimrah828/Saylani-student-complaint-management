import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { StudentPortal } from './pages/StudentPortal';
import { AdminPortal } from './pages/AdminPortal';
import { TrainerPortal } from './pages/TrainerPortal';
import { UserRole } from './types';

function RequireRole({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    const dest = user.role === 'admin' ? '/admin' : user.role === 'trainer' ? '/trainer' : '/student';
    return <Navigate to={dest} replace />;
  }
  return <>{children}</>;
}

function ToastBanner() {
  const { toast, clearToast } = useApp();
  if (!toast) return null;

  const tone =
    toast.kind === 'error'
      ? 'bg-rose-700 text-white'
      : toast.kind === 'info'
        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
        : 'bg-smit-green-600 text-white';

  const Icon = toast.kind === 'error' ? AlertCircle : toast.kind === 'info' ? Info : CheckCircle2;

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${tone}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{toast.message}</span>
      <button type="button" onClick={clearToast} aria-label="Dismiss notification" className="opacity-80 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Pages */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/track" element={<TrackComplaintPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Student Role-Protected Routes */}
            <Route
              path="/student/*"
              element={
                <RequireRole role="student">
                  <StudentPortal />
                </RequireRole>
              }
            />

            {/* Admin Role-Protected Routes */}
            <Route
              path="/admin/*"
              element={
                <RequireRole role="admin">
                  <AdminPortal />
                </RequireRole>
              }
            />

            {/* Trainer / Department Role-Protected Routes */}
            <Route
              path="/trainer/*"
              element={
                <RequireRole role="trainer">
                  <TrainerPortal />
                </RequireRole>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastBanner />
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
