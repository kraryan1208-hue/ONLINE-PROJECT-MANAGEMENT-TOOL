import React, { useEffect, useState } from 'react';
import {
  User as UserIcon,
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Shield,
} from '../components/icons';
import { UserRole } from '../types';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister?: (name: string, email: string, password: string, role: UserRole) => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, onRegister }) => {
  const [authMode, setAuthMode] = useState<'signin' | 'register' | 'forgot'>('signin');
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);
  const [registerRole, setRegisterRole] = useState<UserRole>('TEAM_MEMBER');

  // Forgot password fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  // Show a notice when the backend runs on built-in demo data (no database configured)
  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDemoMode(d?.database === 'demo'))
      .catch(() => {});
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please provide both email/ID and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');
      await onLogin(email.trim(), password.trim());
    } catch (err: any) {
      setError(err.message || 'Invalid login credentials. Please verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerName.trim() || !registerEmail.trim() || !registerPassword.trim() || !registerConfirmPassword.trim()) {
      setError('Please fill all required fields to create your ID & Password.');
      return;
    }

    if (registerPassword !== registerConfirmPassword) {
      setError('Passwords do not match. Please verify your confirm password.');
      return;
    }

    if (!onRegister) {
      setError('Registration handler is not configured.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');
      await onRegister(
        registerName.trim(),
        registerEmail.trim().toLowerCase(),
        registerPassword.trim(),
        registerRole
      );
    } catch (err: any) {
      setError(err.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !resetPassword.trim() || !resetConfirmPassword.trim()) {
      setError('Please fill in your email and new password.');
      return;
    }

    if (resetPassword !== resetConfirmPassword) {
      setError('New passwords do not match. Please verify your confirm password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMsg('');

      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail.trim().toLowerCase(),
          newPassword: resetPassword.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      setSuccessMsg('Password updated successfully! Please sign in with your new password.');
      setEmail(resetEmail.trim().toLowerCase());
      setPassword(resetPassword.trim());
      setResetPassword('');
      setResetConfirmPassword('');
      setAuthMode('signin');
    } catch (err: any) {
      setError(err.message || 'Failed to reset password. Please check your email.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (mode: 'signin' | 'register' | 'forgot') => {
    setAuthMode(mode);
    setError('');
    setSuccessMsg('');
  };

  const demoAccounts = [
    { label: 'Admin', email: 'admin@example.com', pass: 'admin123', icon: Shield },
    { label: 'Manager', email: 'manager@example.com', pass: 'manager123', icon: Briefcase },
    { label: 'Member', email: 'member@example.com', pass: 'member123', icon: UserIcon },
  ];

  const heading = {
    signin: { title: 'Log in to your account', sub: 'Welcome back! Please enter your details.' },
    register: { title: 'Create an account', sub: 'Get access to projects, tasks and dashboards.' },
    forgot: { title: 'Reset your password', sub: 'Enter your registered email and choose a new password.' },
  }[authMode];

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      {/* Form column */}
      <div className="flex min-h-screen flex-col px-4 py-8 sm:px-8 lg:px-16">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 shadow-xs">
            <Layers className="h-[18px] w-[18px] text-white" />
          </div>
          <span className="text-[15px] font-semibold text-slate-900">OPMT</span>
        </div>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[360px]">
            <h1 className="text-3xl font-semibold text-slate-900">{heading.title}</h1>
            <p className="mt-3 text-base text-slate-600">{heading.sub}</p>

            {demoMode && (
              <div className="mt-6 rounded-lg border border-indigo-200 bg-indigo-25 p-3 text-sm text-indigo-800">
                <p className="font-semibold">Demo mode</p>
                <p className="mt-1 text-indigo-700">
                  Pick a demo account below and sign in. Changes you make are for testing and reset after a while.
                </p>
              </div>
            )}

            {authMode !== 'forgot' && (
              <div className="mt-8 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                {(['signin', 'register'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchMode(m)}
                    className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                      authMode === m ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {m === 'signin' ? 'Log in' : 'Sign up'}
                  </button>
                ))}
              </div>
            )}

            {successMsg && (
              <div className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-25 p-3 text-sm text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div className="mt-6 flex items-start gap-3 rounded-lg border border-rose-300 bg-rose-25 p-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* SIGN IN */}
            {authMode === 'signin' && (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5">
                <Field label="Email">
                  <TextInput
                    type="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="Enter your email"
                    autoComplete="email"
                  />
                </Field>

                <Field label="Password">
                  <PasswordInput
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggle={() => setShowPassword(!showPassword)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </Field>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      switchMode('forgot');
                    }}
                    className="text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                  >
                    Forgot password?
                  </button>
                </div>

                <PrimaryButton loading={loading} loadingText="Signing in…">
                  Sign in
                </PrimaryButton>

                <div className="pt-2">
                  <div className="relative flex items-center">
                    <div className="flex-1 border-t border-slate-200" />
                    <span className="px-3 text-sm text-slate-500">Try a demo account</span>
                    <div className="flex-1 border-t border-slate-200" />
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {demoAccounts.map((d) => {
                      const active = email === d.email;
                      return (
                        <button
                          key={d.email}
                          type="button"
                          onClick={() => {
                            setEmail(d.email);
                            setPassword(d.pass);
                            setError('');
                          }}
                          aria-pressed={active}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm font-semibold shadow-xs transition-colors ${
                            active
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <d.icon className={`h-4 w-4 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </form>
            )}

            {/* REGISTER */}
            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-5">
                <Field label="Full name">
                  <TextInput value={registerName} onChange={setRegisterName} placeholder="Enter your name" autoComplete="name" />
                </Field>
                <Field label="Email">
                  <TextInput
                    type="email"
                    value={registerEmail}
                    onChange={setRegisterEmail}
                    placeholder="Enter your email"
                    autoComplete="email"
                  />
                </Field>
                <Field label="Password">
                  <PasswordInput
                    value={registerPassword}
                    onChange={setRegisterPassword}
                    show={showRegisterPassword}
                    onToggle={() => setShowRegisterPassword(!showRegisterPassword)}
                    placeholder="Create a password"
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Confirm password">
                  <PasswordInput
                    value={registerConfirmPassword}
                    onChange={setRegisterConfirmPassword}
                    show={showRegisterConfirmPassword}
                    onToggle={() => setShowRegisterConfirmPassword(!showRegisterConfirmPassword)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Role">
                  <select
                    value={registerRole}
                    onChange={(e) => setRegisterRole(e.target.value as UserRole)}
                    className={inputClass}
                  >
                    <option value="TEAM_MEMBER">Team member — view and update tasks</option>
                    <option value="PROJECT_MANAGER">Project manager — create projects, assign tasks</option>
                    <option value="ADMIN">Administrator — full user and system control</option>
                  </select>
                </Field>

                <PrimaryButton loading={loading} loadingText="Creating account…">
                  Create account
                </PrimaryButton>
              </form>
            )}

            {/* FORGOT PASSWORD */}
            {authMode === 'forgot' && (
              <form onSubmit={handleResetPasswordSubmit} className="mt-8 space-y-5">
                <Field label="Email">
                  <TextInput
                    type="email"
                    value={resetEmail}
                    onChange={setResetEmail}
                    placeholder="Enter your email"
                    autoComplete="email"
                  />
                </Field>
                <Field label="New password">
                  <PasswordInput
                    value={resetPassword}
                    onChange={setResetPassword}
                    show={showResetPassword}
                    onToggle={() => setShowResetPassword(!showResetPassword)}
                    placeholder="Enter a new password"
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Confirm new password">
                  <PasswordInput
                    value={resetConfirmPassword}
                    onChange={setResetConfirmPassword}
                    show={showResetConfirmPassword}
                    onToggle={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                    placeholder="Re-enter the new password"
                    autoComplete="new-password"
                  />
                </Field>

                <PrimaryButton loading={loading} loadingText="Updating password…">
                  Reset password
                </PrimaryButton>

                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="mx-auto flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to log in
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-500">© {new Date().getFullYear()} Online Project Management Tool</p>
      </div>

      {/* Showcase column */}
      <div className="relative hidden overflow-hidden bg-indigo-950 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse at 30% 40%, black 30%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 30% 40%, black 30%, transparent 75%)',
          }}
        />
        <div className="relative max-w-lg">
          <h2 className="text-4xl leading-tight font-semibold text-white">
            Plan, assign and deliver every project in one place.
          </h2>
          <p className="mt-5 text-lg text-indigo-200">
            Role-based workspaces for administrators, project managers and team members, with progress
            calculated live from real task data.
          </p>

          {/* Product preview card */}
          <div className="mt-12 rounded-xl border border-white/10 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">Online Shopping Portal Redesign</div>
                <div className="mt-0.5 text-sm text-slate-500">4 tasks · Due 30 Nov</div>
              </div>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-blue-200 ring-inset">
                In progress
              </span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-2/3 rounded-full bg-indigo-600" />
              </div>
              <span className="text-sm font-medium text-slate-700">67%</span>
            </div>
            <ul className="mt-4 space-y-2.5 border-t border-slate-200 pt-4">
              {[
                ['Implement user authentication', true],
                ['Design responsive shopping cart', true],
                ['Integrate payment gateway', false],
              ].map(([t, done]) => (
                <li key={t as string} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full ${
                      done ? 'bg-emerald-500 text-white' : 'border border-slate-300'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" />}
                  </span>
                  <span className={done ? 'text-slate-500 line-through' : 'text-slate-700'}>{t as string}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- Form primitives (Untitled UI input style) ---------- */

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-xs placeholder:text-slate-500 transition-shadow focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100 sm:text-sm';

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    {children}
  </label>
);

const TextInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}> = ({ value, onChange, type = 'text', placeholder, autoComplete }) => (
  <input
    type={type}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    autoComplete={autoComplete}
    className={inputClass}
    required
  />
);

const PasswordInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  placeholder?: string;
  autoComplete?: string;
}> = ({ value, onChange, show, onToggle, placeholder, autoComplete }) => (
  <div className="relative">
    <input
      type={show ? 'text' : 'password'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoComplete={autoComplete}
      className={`${inputClass} pr-11`}
      required
    />
    <button
      type="button"
      onClick={onToggle}
      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-600"
      aria-label={show ? 'Hide password' : 'Show password'}
      title={show ? 'Hide password' : 'Show password'}
    >
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  </div>
);

const PrimaryButton: React.FC<{ loading: boolean; loadingText: string; children: React.ReactNode }> = ({
  loading,
  loadingText,
  children,
}) => (
  <button
    type="submit"
    disabled={loading}
    className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-600 bg-indigo-600 px-4 py-2.5 text-base font-semibold text-white shadow-xs transition-colors hover:border-indigo-700 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
  >
    {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
    {loading ? loadingText : children}
  </button>
);
