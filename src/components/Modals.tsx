import React, { useState, useEffect } from 'react';
import { User, Project, Task, UserRole, ProjectStatus, TaskPriority, TaskStatus } from '../types';
import { X, AlertCircle, ChevronDown, Eye, EyeOff, Users, FolderKanban, CheckSquare, Trash2 } from './icons';
import { Button, Field, inputClass, cleanName } from './ui';

/* ==========================================================================
   MODAL SHELL (Untitled UI modal pattern) — shared by every modal in the app
   ========================================================================== */

type IconTone = 'brand' | 'error' | 'gray';

const featuredIconTone: Record<IconTone, string> = {
  brand: 'bg-indigo-100 text-indigo-600 ring-indigo-50',
  error: 'bg-rose-100 text-rose-600 ring-rose-50',
  gray: 'bg-slate-100 text-slate-600 ring-slate-50',
};

export const FeaturedIcon: React.FC<{ icon: React.FC<{ className?: string }>; tone?: IconTone }> = ({
  icon: Icon,
  tone = 'brand',
}) => (
  <span
    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-8 ${featuredIconTone[tone]}`}
  >
    <Icon className="h-6 w-6" />
  </span>
);

const sizeClass = {
  sm: 'sm:max-w-[400px]',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

interface ModalShellProps {
  onClose: () => void;
  icon?: React.FC<{ className?: string }>;
  iconTone?: IconTone;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** content placed next to the title, e.g. badges */
  meta?: React.ReactNode;
  size?: keyof typeof sizeClass;
  children: React.ReactNode;
}

/** Overlay + panel + header. Closes on Escape and on overlay click. */
export const ModalShell: React.FC<ModalShellProps> = ({
  onClose,
  icon,
  iconTone = 'brand',
  title,
  description,
  meta,
  size = 'md',
  children,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 backdrop-blur-sm sm:items-center sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl ${sizeClass[size]}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 rounded-lg p-2.5 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-500"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="shrink-0 px-4 pt-5 sm:px-6 sm:pt-6">
          {icon && (
            <div className="mb-4 pl-2 pt-2">
              <FeaturedIcon icon={icon} tone={iconTone} />
            </div>
          )}
          <div className="pr-10">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
        </div>

        {children}
      </div>
    </div>
  );
};

/** Scrollable modal body. */
export const ModalBody: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`min-h-0 flex-1 overflow-y-auto px-4 pt-5 sm:px-6 ${className ?? ''}`}>{children}</div>
);

/** Modal footer with actions. `bordered` adds a divider (for long, scrolling bodies). */
export const ModalFooter: React.FC<{ children: React.ReactNode; bordered?: boolean; spacious?: boolean }> = ({
  children,
  bordered = false,
  spacious = false,
}) => (
  <div
    className={`shrink-0 px-4 sm:px-6 ${
      bordered ? 'mt-6 border-t border-slate-200 py-4' : `${spacious ? 'pt-8' : 'pt-6'} pb-4 sm:pb-6`
    }`}
  >
    {children}
  </div>
);

const ErrorAlert: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-start gap-3 rounded-lg border border-rose-300 bg-rose-25 p-3 text-sm text-rose-700">
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
    <span>{message}</span>
  </div>
);

const selectClass = `${inputClass} appearance-none pr-10`;

/** Native select with an Untitled-style chevron. */
const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ children, className, ...rest }) => (
  <div className="relative">
    <select {...rest} className={className ?? selectClass}>
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
  </div>
);

const FormActions: React.FC<{ onCancel: () => void; loading: boolean; submitLabel: string }> = ({
  onCancel,
  loading,
  submitLabel,
}) => (
  <div className="grid grid-cols-2 gap-3">
    <Button variant="secondary" size="md" onClick={onCancel} className="w-full">
      Cancel
    </Button>
    <Button variant="primary" size="md" type="submit" disabled={loading} className="w-full">
      {loading ? 'Saving…' : submitLabel}
    </Button>
  </div>
);

/* ==========================================================================
   USER MODAL (Add / Edit)
   ========================================================================== */

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: { name: string; email: string; password?: string; role: UserRole }) => Promise<void>;
  initialUser?: User | null;
}

export const UserModal: React.FC<UserModalProps> = ({ isOpen, onClose, onSave, initialUser }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('TEAM_MEMBER');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialUser) {
      setName(initialUser.name);
      setEmail(initialUser.email);
      setRole(initialUser.role);
      setPassword('');
    } else {
      setName('');
      setEmail('');
      setPassword('member123');
      setRole('TEAM_MEMBER');
    }
    setError('');
  }, [initialUser, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.');
      return;
    }
    if (!initialUser && !password.trim()) {
      setError('Password is required for new users.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onSave({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: password ? password.trim() : undefined,
        role,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save user.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      icon={Users}
      title={initialUser ? 'Edit user' : 'Add user'}
      description={
        initialUser ? 'Update this person’s details and role.' : 'Create an account and choose what they can access.'
      }
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          {error && <ErrorAlert message={error} />}

          <Field label="Full name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vikram Singh"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Password" hint={initialUser ? 'Leave blank to keep the current password.' : undefined}>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={initialUser ? '••••••••' : 'Enter a password'}
                className={`${inputClass} pr-11`}
                required={!initialUser}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-600"
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={selectClass}>
              <option value="TEAM_MEMBER">Team member — view and update tasks</option>
              <option value="PROJECT_MANAGER">Project manager — manage projects, assign tasks</option>
              <option value="ADMIN">Administrator — full user and system control</option>
            </Select>
          </Field>
        </ModalBody>

        <ModalFooter>
          <FormActions onCancel={onClose} loading={loading} submitLabel={initialUser ? 'Save changes' : 'Add user'} />
        </ModalFooter>
      </form>
    </ModalShell>
  );
};

/* ==========================================================================
   PROJECT MODAL (Create / Edit)
   ========================================================================== */

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (projectData: {
    title: string;
    description: string;
    start_date: string;
    end_date: string;
    status: ProjectStatus;
    manager_id?: number;
  }) => Promise<void>;
  initialProject?: Project | null;
  managers: User[];
  isAdmin: boolean;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialProject,
  managers,
  isAdmin,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Planning');
  const [managerId, setManagerId] = useState<number>(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialProject) {
      setTitle(initialProject.title);
      setDescription(initialProject.description);
      setStartDate(initialProject.start_date);
      setEndDate(initialProject.end_date);
      setStatus(initialProject.status);
      setManagerId(initialProject.manager_id);
    } else {
      setTitle('');
      setDescription('');
      setStartDate(new Date().toISOString().substring(0, 10));
      const inTwoMonths = new Date();
      inTwoMonths.setMonth(inTwoMonths.getMonth() + 2);
      setEndDate(inTwoMonths.toISOString().substring(0, 10));
      setStatus('Planning');
      setManagerId(managers[0]?.id || 0);
    }
    setError('');
  }, [initialProject, isOpen, managers]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !startDate || !endDate) {
      setError('Please fill in every field.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onSave({
        title: title.trim(),
        description: description.trim(),
        start_date: startDate,
        end_date: endDate,
        status,
        manager_id: managerId > 0 ? managerId : undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save project.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      icon={FolderKanban}
      title={initialProject ? 'Edit project' : 'Create project'}
      description={initialProject ? 'Update the project details and timeline.' : 'Set up a new project and its timeline.'}
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          {error && <ErrorAlert message={error} />}

          <Field label="Project name">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Smart Campus Navigation App"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Description">
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this project about? Goals and scope…"
              className={`${inputClass} resize-none`}
              required
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Start date">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
                required
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className={selectClass}
              >
                <option value="Planning">Planning</option>
                <option value="In Progress">In progress</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On hold</option>
              </Select>
            </Field>

            {isAdmin && (
              <Field label="Project manager">
                <Select
                  value={managerId}
                  onChange={(e) => setManagerId(parseInt(e.target.value, 10))}
                  className={selectClass}
                >
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {cleanName(m.name)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        </ModalBody>

        <ModalFooter>
          <FormActions
            onCancel={onClose}
            loading={loading}
            submitLabel={initialProject ? 'Save changes' : 'Create project'}
          />
        </ModalFooter>
      </form>
    </ModalShell>
  );
};

/* ==========================================================================
   TASK MODAL (Create / Edit)
   ========================================================================== */

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (taskData: {
    title: string;
    description: string;
    project_id: number;
    assigned_to: number;
    priority: TaskPriority;
    deadline: string;
    status: TaskStatus;
  }) => Promise<void>;
  initialTask?: Task | null;
  projects: Project[];
  teamMembers: User[];
  defaultProjectId?: number;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTask,
  projects,
  teamMembers,
  defaultProjectId,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<number>(0);
  const [assignedTo, setAssignedTo] = useState<number>(0);
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description);
      setProjectId(initialTask.project_id);
      setAssignedTo(initialTask.assigned_to);
      setPriority(initialTask.priority);
      setDeadline(initialTask.deadline);
      setStatus(initialTask.status);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId || projects[0]?.id || 0);
      setAssignedTo(teamMembers[0]?.id || 0);
      setPriority('Medium');
      const inTwoWeeks = new Date();
      inTwoWeeks.setDate(inTwoWeeks.getDate() + 14);
      setDeadline(inTwoWeeks.toISOString().substring(0, 10));
      setStatus('Pending');
    }
    setError('');
  }, [initialTask, isOpen, projects, teamMembers, defaultProjectId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !projectId || !deadline) {
      setError('Title, description, project and due date are required.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await onSave({
        title: title.trim(),
        description: description.trim(),
        project_id: projectId,
        assigned_to: assignedTo,
        priority,
        deadline,
        status,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save task.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      icon={CheckSquare}
      title={initialTask ? 'Edit task' : 'Create task'}
      description={initialTask ? 'Update the task details and assignment.' : 'Add a task to a project and assign it to a team member.'}
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          {error && <ErrorAlert message={error} />}

          <Field label="Title">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement session filter"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Description">
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Steps, acceptance criteria and details…"
              className={`${inputClass} resize-none`}
              required
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Project">
              <Select
                value={projectId}
                onChange={(e) => setProjectId(parseInt(e.target.value, 10))}
                className={selectClass}
                required
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Assignee">
              <Select
                value={assignedTo}
                onChange={(e) => setAssignedTo(parseInt(e.target.value, 10))}
                className={selectClass}
              >
                <option value={0}>Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {cleanName(m.name)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Priority">
              <Select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={selectClass}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </Select>
            </Field>

            <Field label="Due date">
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={inputClass}
                required
              />
            </Field>

            <Field label="Status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className={selectClass}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In progress</option>
                <option value="Completed">Completed</option>
              </Select>
            </Field>
          </div>
        </ModalBody>

        <ModalFooter>
          <FormActions onCancel={onClose} loading={loading} submitLabel={initialTask ? 'Save changes' : 'Create task'} />
        </ModalFooter>
      </form>
    </ModalShell>
  );
};

/* ==========================================================================
   CONFIRM DELETE MODAL
   ========================================================================== */

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title,
  message,
  onConfirm,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    try {
      setLoading(true);
      await onConfirm();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} icon={Trash2} iconTone="error" size="sm" title={title} description={message}>
      <ModalFooter spacious>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose} className="w-full">
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={loading} className="w-full">
            {loading ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </ModalFooter>
    </ModalShell>
  );
};
