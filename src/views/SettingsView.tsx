import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { useTheme } from '../context/ThemeContext';
import { LogOut, CheckCircle2, AlertCircle, Eye, EyeOff } from '../components/icons';
import { PageHeader, Button, Avatar, Badge, Field, inputClass, cleanName } from '../components/ui';

interface SettingsViewProps {
  currentUser: User;
  onLogout: () => void;
  onUpdatePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
  onSavePreferences?: (preferences: {
    theme: 'light' | 'dark';
    taskNotifications: boolean;
    projectNotifications: boolean;
    emailNotifications: boolean;
  }) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  onLogout,
  onUpdatePassword,
  onSavePreferences,
}) => {
  // Theme from ThemeContext
  const { mode, activePresetId, setMode, selectPreset, presets } = useTheme();

  // 2. Notification Settings
  const [taskNotifications, setTaskNotifications] = useState<boolean>(() => {
    const saved = localStorage.getItem('notif_tasks');
    return saved !== null ? saved === 'true' : true;
  });

  const [projectNotifications, setProjectNotifications] = useState<boolean>(() => {
    const saved = localStorage.getItem('notif_projects');
    return saved !== null ? saved === 'true' : true;
  });

  const [emailNotifications, setEmailNotifications] = useState<boolean>(() => {
    const saved = localStorage.getItem('notif_email');
    return saved !== null ? saved === 'true' : false;
  });

  // 3. Account / Password Management
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status feedback
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);

  // Handle Save General Changes
  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');

    try {
      localStorage.setItem('app_theme', mode);
      localStorage.setItem('notif_tasks', String(taskNotifications));
      localStorage.setItem('notif_projects', String(projectNotifications));
      localStorage.setItem('notif_email', String(emailNotifications));

      if (onSavePreferences) {
        onSavePreferences({
          theme: mode,
          taskNotifications,
          projectNotifications,
          emailNotifications,
        });
      }

      setSuccessMessage('Settings saved successfully.');
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  // Handle Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!newPassword.trim()) {
      setErrorMessage('Please enter a new password.');
      return;
    }

    if (newPassword.length < 4) {
      setErrorMessage('New password must be at least 4 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirm password do not match.');
      return;
    }

    setPasswordUpdating(true);
    try {
      if (onUpdatePassword) {
        await onUpdatePassword(currentPassword, newPassword);
      } else {
        // Fallback profile endpoint call
        const token = localStorage.getItem('opmt_session_token');
        const res = await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            name: currentUser.name,
            email: currentUser.email,
            password: newPassword,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update password.');
      }

      setSuccessMessage('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to change password.');
    } finally {
      setPasswordUpdating(false);
    }
  };

  const resetNotifications = () => {
    const read = (key: string, fallback: boolean) => {
      const saved = localStorage.getItem(key);
      return saved !== null ? saved === 'true' : fallback;
    };
    setTaskNotifications(read('notif_tasks', true));
    setProjectNotifications(read('notif_projects', true));
    setEmailNotifications(read('notif_email', false));
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage notifications, your password and your session." />

      {successMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-25 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-300 bg-rose-25 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveAll}>
        {/* Notifications */}
        <SettingsSection title="Notifications" description="Choose which updates you want to be notified about.">
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-xs">
            <ToggleRow
              label="Task updates"
              description="When tasks are created, updated or completed."
              checked={taskNotifications}
              onChange={setTaskNotifications}
            />
            <ToggleRow
              label="Project updates"
              description="Milestones, deadline changes and reviews."
              checked={projectNotifications}
              onChange={setProjectNotifications}
            />
            <ToggleRow
              label="Email digest"
              description="A daily summary and urgent alerts by email."
              checked={emailNotifications}
              onChange={setEmailNotifications}
            />
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="secondary" onClick={resetNotifications}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </SettingsSection>

        {/* Password */}
        <SettingsSection title="Password" description="Use at least 4 characters. You’ll stay signed in after changing it.">
          <div className="space-y-5">
            <PasswordField
              label="Current password"
              value={currentPassword}
              onChange={setCurrentPassword}
              show={showCurrentPassword}
              onToggle={() => setShowCurrentPassword(!showCurrentPassword)}
              autoComplete="current-password"
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <PasswordField
                label="New password"
                value={newPassword}
                onChange={setNewPassword}
                show={showNewPassword}
                onToggle={() => setShowNewPassword(!showNewPassword)}
                autoComplete="new-password"
              />
              <PasswordField
                label="Confirm new password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                show={showConfirmPassword}
                onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
                autoComplete="new-password"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button
              variant="primary"
              onClick={handleChangePassword}
              disabled={passwordUpdating || !newPassword}
            >
              {passwordUpdating ? 'Updating…' : 'Update password'}
            </Button>
          </div>
        </SettingsSection>

        {/* Session */}
        <SettingsSection title="Session" description="Log out of this device.">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={currentUser.name} size="md" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">{cleanName(currentUser.name)}</span>
                  <Badge color="brand">{ROLE_LABEL[currentUser.role] ?? currentUser.role}</Badge>
                </div>
                <div className="truncate text-sm text-slate-600">{currentUser.email}</div>
              </div>
            </div>
            <Button variant="secondary" icon={LogOut} onClick={onLogout} className="shrink-0">
              Log out
            </Button>
          </div>
        </SettingsSection>
      </form>
    </div>
  );
};

/* ---------- Local layout helpers ---------- */

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Administrator',
  PROJECT_MANAGER: 'Project manager',
  TEAM_MEMBER: 'Team member',
};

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

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label className="flex cursor-pointer items-start justify-between gap-4 p-4">
    <span className="min-w-0">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <span className="block text-sm text-slate-600">{description}</span>
    </span>
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="h-5 w-9 rounded-full bg-slate-100 ring-1 ring-slate-200 ring-inset transition-colors peer-checked:bg-indigo-600 peer-checked:ring-indigo-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500" />
      <span className="pointer-events-none absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
    </span>
  </label>
);

const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete?: string;
}> = ({ label, value, onChange, show, onToggle, autoComplete }) => (
  <Field label={label}>
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        
        autoComplete={autoComplete}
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
