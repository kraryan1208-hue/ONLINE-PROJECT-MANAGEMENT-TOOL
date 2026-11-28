import React, { useState } from 'react';
import { User } from '../types';
import { CheckCircle2, AlertCircle, Eye, EyeOff } from '../components/icons';
import { PageHeader, Button, Avatar, Badge, Field, inputClass, cleanName } from '../components/ui';

interface ProfileViewProps {
  currentUser: User;
  onUpdateProfile: (name: string, email: string, password?: string) => Promise<void>;
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Administrator',
  PROJECT_MANAGER: 'Project manager',
  TEAM_MEMBER: 'Team member',
};

/** Untitled-style settings row: label column on the left, controls on the right. */
const SettingsSection: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({
  title,
  description,
  children,
}) => (
  <div className="flex flex-col gap-4 border-t border-slate-200 py-6 md:flex-row md:gap-8">
    <div className="md:w-[280px] md:shrink-0">
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
    </div>
    <div className="min-w-0 flex-1 md:max-w-xl">{children}</div>
  </div>
);

const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  placeholder?: string;
}> = ({ label, value, onChange, show, onToggle, placeholder }) => (
  <Field label={label}>
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        className={`${inputClass} pr-11`}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-600"
        title={show ? 'Hide password' : 'Show password'}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  </Field>
);

export const ProfileView: React.FC<ProfileViewProps> = ({ currentUser, onUpdateProfile }) => {
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and Email are required.');
      return;
    }

    if (password && password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onUpdateProfile(name.trim(), email.trim(), password ? password.trim() : undefined);
      setSuccess(true);
      setPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setName(currentUser.name);
    setEmail(currentUser.email);
    setPassword('');
    setConfirmPassword('');
    setError('');
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My profile" description="Update your personal details and password." />

      {/* Identity summary */}
      <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <Avatar name={currentUser.name} size="lg" />
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold text-slate-900">{cleanName(currentUser.name)}</div>
          <div className="truncate text-sm text-slate-600">{currentUser.email}</div>
        </div>
        <Badge color="brand" className="ml-auto">
          {ROLE_LABEL[currentUser.role] ?? currentUser.role}
        </Badge>
      </div>

      {success && (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-25 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>Your profile has been updated.</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-300 bg-rose-25 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <SettingsSection title="Personal info" description="Your name and the email you use to log in.">
          <div className="space-y-5">
            <Field label="Full name">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
            </Field>
            <Field label="Email address">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                required
              />
            </Field>
            <Field label="Role" hint="Roles are assigned by an administrator.">
              <input type="text" value={ROLE_LABEL[currentUser.role] ?? currentUser.role} disabled className={inputClass} />
            </Field>
          </div>
        </SettingsSection>

        <SettingsSection title="Password" description="Leave blank to keep your current password.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <PasswordField
              label="New password"
              value={password}
              onChange={setPassword}
              show={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
              
            />
            <PasswordField
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              show={showConfirmPassword}
              onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
              
            />
          </div>
        </SettingsSection>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
          <Button variant="secondary" onClick={handleCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </div>
  );
};
