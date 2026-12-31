import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { api, extractApiError } from '../api/client';
import { useApp } from '../context/AppContext';
import { AuthUser } from '../types';

function AuthSplitShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const [imgErr, setImgErr] = useState(false);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-950">
      {/* Left Architectural Side Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-slate-900">
        {!imgErr && (
          <img
            src="/src/assets/images/auth_side_campus_1798143356389.jpg"
            alt="Saylani Mass IT Training campus corridor"
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/40" />
        <div className="relative z-10 flex flex-col justify-between p-10 text-white w-full">
          <Link to="/">
            <BrandMark onDark />
          </Link>
          <div className="space-y-4 max-w-sm">
            <h2 className="font-display text-2xl font-bold leading-snug">
              Transparent grievance resolution for students, faculty, and administration.
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              Every ticket is encrypted in transit, role-isolated by department, and tracked from initial submission through final resolution feedback.
            </p>
            <p className="text-xs text-slate-300/80 pt-2 border-t border-white/15">
              Saylani Mass IT Training Program · Enterprise Complaint Portal
            </p>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-10">
        <div className="w-full max-w-lg mx-auto space-y-6">
          <div className="lg:hidden mb-4">
            <Link to="/">
              <BrandMark />
            </Link>
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { config, setSession, showToast } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'claim' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('SCMS Administrator');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Forgot / Reset password 2-step state
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [resetNote, setResetNote] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const needsClaim = Boolean(config?.needsAdminClaim);

  const redirectByRole = (user: AuthUser) => {
    if (user.role === 'admin') navigate('/admin');
    else if (user.role === 'trainer') navigate('/trainer');
    else navigate('/student');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>('/auth/login', {
        email,
        password,
      });
      setSession(data.token, data.user);
      showToast(`Welcome back, ${data.user.fullName}.`);
      redirectByRole(data.user);
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in.'));
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>('/auth/claim-admin', {
        fullName,
        email: email || 'admin@saylani-scms.local',
        password,
      });
      setSession(data.token, data.user);
      showToast('Administrator account created and signed in.');
      navigate('/admin');
    } catch (err) {
      setError(extractApiError(err, 'Could not complete administrator setup.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const { data } = await api.post<{ message: string }>('/auth/forgot-password', {
        email: email.trim(),
        note: resetNote.trim(),
      });
      setInfoMsg(data.message);
      setForgotStep('verify');
    } catch (err) {
      setError(extractApiError(err, 'Could not submit reset request.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    if (!/^\d{6}$/.test(resetCode.trim())) {
      setError('Enter the 6-digit numeric reset code issued by an administrator.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post<{ message: string }>('/auth/reset-password', {
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      showToast(data.message || 'Password updated. You can now sign in.');
      setInfoMsg(data.message || 'Password updated. Please sign in with your new password.');
      setResetCode('');
      setResetNote('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPassword('');
      setForgotStep('request');
      setMode('login');
    } catch (err) {
      setError(extractApiError(err, 'Could not reset password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitShell
      title={
        mode === 'claim'
          ? 'First-run administrator setup'
          : mode === 'forgot'
            ? 'Reset your password'
            : 'Sign in to SCMS'
      }
      subtitle={
        mode === 'claim'
          ? 'No administrator password is configured yet. Create the primary admin login to manage campuses, trainers, and complaints.'
          : mode === 'forgot'
            ? 'Enter your registered email address to request account recovery.'
            : 'Access your Student, Trainer / Department, or Administrator portal.'
      }
    >
      {needsClaim && mode === 'login' && (
        <div className="p-4 rounded-lg border border-smit-200 dark:border-smit-700 bg-smit-50/70 dark:bg-smit-950/30 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-smit-600 dark:text-smit-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              First-time setup available
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Claim the primary Administrator account now with your own chosen email and password, or register below as a Student.
            </p>
            <button
              type="button"
              onClick={() => {
                setError('');
                setEmail('admin@saylani-scms.local');
                setPassword('');
                setMode('claim');
              }}
              className="font-semibold text-smit-700 dark:text-smit-300 underline underline-offset-4"
            >
              Set up Administrator login
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div className="p-3.5 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 text-sm text-blue-800 dark:text-blue-200">
          {infoMsg}
        </div>
      )}

      {mode === 'login' && (
        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMsg('');
                  setForgotStep('request');
                  setMode('forgot');
                }}
                className="text-xs font-medium text-smit-600 dark:text-smit-400 hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                id="login-pass"
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 dark:bg-smit-500 dark:hover:bg-smit-400 disabled:opacity-60 rounded-md transition-colors"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>

          <p className="text-center text-xs text-slate-600 dark:text-slate-400 pt-2">
            New Saylani student?{' '}
            <Link to="/register" className="font-semibold text-smit-600 dark:text-smit-400 hover:underline">
              Register account
            </Link>
            {' '}·{' '}
            <Link to="/track" className="hover:underline">
              Track complaint
            </Link>
          </p>
        </form>
      )}

      {mode === 'claim' && (
        <form onSubmit={handleClaimAdmin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="claim-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Administrator full name
            </label>
            <input
              id="claim-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="claim-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Administrator email
            </label>
            <input
              id="claim-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="claim-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Choose strong password (min 8 characters)
            </label>
            <div className="relative">
              <input
                id="claim-pass"
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md"
          >
            {loading ? 'Creating Administrator…' : 'Claim Administrator Account'}
          </button>
          <button
            type="button"
            onClick={() => setMode('login')}
            className="w-full text-xs text-slate-600 dark:text-slate-400 hover:underline"
          >
            Back to sign in
          </button>
        </form>
      )}

      {mode === 'forgot' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => { setError(''); setForgotStep('request'); }}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                forgotStep === 'request'
                  ? 'bg-white dark:bg-slate-800 text-smit-700 dark:text-smit-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              1. Request Code
            </button>
            <button
              type="button"
              onClick={() => { setError(''); setForgotStep('verify'); }}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                forgotStep === 'verify'
                  ? 'bg-white dark:bg-slate-800 text-smit-700 dark:text-smit-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              2. Enter Code & Reset
            </button>
          </div>

          {forgotStep === 'request' ? (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Registered email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="forgot-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Optional verification note (Student ID / Campus)
                </label>
                <input
                  id="forgot-note"
                  type="text"
                  maxLength={240}
                  value={resetNote}
                  onChange={(e) => setResetNote(e.target.value)}
                  placeholder="e.g. SMIT-2026-B12-1042 · Bahadurabad"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                For account security, reset codes are never displayed publicly. Your request is routed to campus administration to issue a one-time 6-digit code valid for 15 minutes.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md transition-colors"
              >
                {loading ? 'Submitting…' : 'Request Password Reset'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Registered email address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reset-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  6-digit reset code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reset-new-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  New password (min 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="reset-new-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reset-confirm-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Confirm new password
                </label>
                <input
                  id="reset-confirm-pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md transition-colors"
              >
                {loading ? 'Updating password…' : 'Reset Password'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              setError('');
              setInfoMsg('');
              setMode('login');
            }}
            className="w-full text-xs text-slate-600 dark:text-slate-400 hover:underline"
          >
            Back to sign in
          </button>
        </div>
      )}
    </AuthSplitShell>
  );
}

export function RegisterPage() {
  const { config, setSession, showToast } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    studentId: '',
    campusId: '',
    courseName: '',
    batchNumber: 'Batch 12',
    classTiming: '',
    password: '',
    confirmPassword: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>('/auth/register', {
        fullName: form.fullName,
        email: form.email,
        mobileNumber: form.mobileNumber,
        studentId: form.studentId,
        campusId: form.campusId || config?.campuses[0]?.id || '',
        courseName: form.courseName || config?.courses[0] || '',
        batchNumber: form.batchNumber,
        classTiming: form.classTiming || config?.classTimings[0] || '',
        password: form.password,
      });
      setSession(data.token, data.user);
      showToast('Student account created successfully.');
      navigate('/student');
    } catch (err) {
      setError(extractApiError(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitShell
      title="Student / Member registration"
      subtitle="Enroll your Saylani Mass IT Training or organization member profile to submit and track complaints."
    >
      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              placeholder="e.g. Ali Hassan"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Student ID</label>
            <input
              type="text"
              required
              value={form.studentId}
              onChange={(e) => update('studentId', e.target.value)}
              placeholder="SMIT-2026-B12-1042"
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="student@email.com"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Mobile Number</label>
            <input
              type="tel"
              required
              value={form.mobileNumber}
              onChange={(e) => update('mobileNumber', e.target.value)}
              placeholder="0300-1234567"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Campus</label>
            <select
              required
              value={form.campusId}
              onChange={(e) => update('campusId', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Select campus</option>
              {(config?.campuses || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Course Name</label>
            <select
              required
              value={form.courseName}
              onChange={(e) => update('courseName', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Select course</option>
              {(config?.courses || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Batch Number</label>
            <input
              type="text"
              required
              value={form.batchNumber}
              onChange={(e) => update('batchNumber', e.target.value)}
              placeholder="e.g. Batch 12"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Class Timing</label>
            <select
              required
              value={form.classTiming}
              onChange={(e) => update('classTiming', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Select session schedule</option>
              {(config?.classTimings || []).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Password</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="Min 8 characters"
                className="w-full pl-3 pr-9 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Confirm Password</label>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={8}
              value={form.confirmPassword}
              onChange={(e) => update('confirmPassword', e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 text-sm font-medium text-white bg-smit-600 hover:bg-smit-700 disabled:opacity-60 rounded-md transition-colors"
        >
          {loading ? 'Creating account…' : 'Create Student Account'}
        </button>

        <p className="text-center text-xs text-slate-600 dark:text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-smit-600 dark:text-smit-400 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthSplitShell>
  );
}
