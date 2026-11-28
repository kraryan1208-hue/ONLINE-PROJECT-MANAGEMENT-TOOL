import React, { useEffect, useState } from 'react';
import { User, Project, Task } from '../types';
import {
  X,
  Users,
  FolderKanban,
  CheckSquare,
  Clock,
  CheckCircle2,
  Search,
  User as UserIcon,
  ChevronRight,
  TrendingUp,
} from './icons';
import { ProgressBar } from './ProgressBar';
import {
  Badge,
  BadgeColor,
  Button,
  Avatar,
  cleanName,
  StatusBadge,
  PriorityBadge,
  EmptyState,
  Tabs,
  inputClass,
} from './ui';

export type MetricDetailType =
  | 'total_users'
  | 'total_projects'
  | 'active_projects'
  | 'total_tasks'
  | 'completed_tasks'
  | 'pending_tasks'
  | 'team_members'
  | 'active_assignees'
  | 'overall_progress';

interface MetricDetailModalProps {
  isOpen: boolean;
  type: MetricDetailType | null;
  onClose: () => void;
  users: User[];
  projects: Project[];
  tasks: Task[];
  onNavigateToSection?: (section: 'users' | 'projects' | 'tasks' | 'team') => void;
  onSelectProject?: (project: Project) => void;
  onSelectTask?: (task: Task) => void;
}

const ROLE_INFO: Record<string, { label: string; color: BadgeColor }> = {
  ADMIN: { label: 'Admin', color: 'brand' },
  PROJECT_MANAGER: { label: 'Manager', color: 'blue' },
  TEAM_MEMBER: { label: 'Member', color: 'gray' },
};

export const MetricDetailModal: React.FC<MetricDetailModalProps> = ({
  isOpen,
  type,
  onClose,
  users,
  projects,
  tasks,
  onNavigateToSection,
  onSelectProject,
  onSelectTask,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTag, setFilterTag] = useState<string>('ALL');

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !type) return null;

  let title = '';
  let subtitle = '';
  let count = 0;
  let Icon: React.FC<{ className?: string }> = Users;

  const completedTasksCount = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressTasksCount = tasks.filter((t) => t.status === 'In Progress').length;
  const pendingTasksCount = tasks.filter((t) => t.status === 'Pending').length;
  const overallPercentage = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;
  const activeAssigneesList = users.filter((u) => tasks.some((t) => t.assigned_to === u.id));

  switch (type) {
    case 'total_users':
      title = 'All users';
      subtitle = 'Every account in the workspace, across all roles.';
      count = users.length;
      Icon = Users;
      break;
    case 'total_projects':
      title = 'All projects';
      subtitle = 'Every project in the workspace.';
      count = projects.length;
      Icon = FolderKanban;
      break;
    case 'active_projects':
      title = 'Active projects';
      subtitle = 'Projects currently in progress.';
      count = projects.filter((p) => p.status === 'In Progress').length;
      Icon = TrendingUp;
      break;
    case 'total_tasks':
      title = 'All tasks';
      subtitle = 'Every task across all projects and team members.';
      count = tasks.length;
      Icon = CheckSquare;
      break;
    case 'completed_tasks':
      title = 'Completed tasks';
      subtitle = 'Tasks that have been finished.';
      count = completedTasksCount;
      Icon = CheckCircle2;
      break;
    case 'pending_tasks':
      title = 'Pending tasks';
      subtitle = 'Tasks that have not been started yet.';
      count = pendingTasksCount;
      Icon = Clock;
      break;
    case 'team_members':
      title = 'Team members';
      subtitle = 'Engineers and QA specialists working on tasks.';
      count = users.filter((u) => u.role === 'TEAM_MEMBER').length;
      Icon = UserIcon;
      break;
    case 'active_assignees':
      title = 'Active assignees';
      subtitle = 'People with at least one assigned task.';
      count = activeAssigneesList.length;
      Icon = Users;
      break;
    case 'overall_progress':
      title = 'Overall progress';
      subtitle = 'Completion is calculated as completed tasks ÷ total tasks × 100.';
      count = overallPercentage;
      Icon = CheckCircle2;
      break;
  }

  const filteredUsers = users.filter((u) => {
    if (type === 'team_members' && u.role !== 'TEAM_MEMBER') return false;
    if (type === 'active_assignees' && !tasks.some((t) => t.assigned_to === u.id)) return false;
    if (filterTag !== 'ALL' && u.role !== filterTag) return false;
    return (
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const filteredProjects = projects.filter((p) => {
    if (type === 'active_projects' && p.status !== 'In Progress') return false;
    if (filterTag !== 'ALL' && p.status !== filterTag) return false;
    return (
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.manager_name && p.manager_name.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  });

  const filteredTasks = tasks.filter((t) => {
    if (type === 'completed_tasks' && t.status !== 'Completed') return false;
    if (type === 'pending_tasks' && t.status !== 'Pending') return false;
    if (filterTag !== 'ALL' && t.status !== filterTag) return false;
    return (
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.assignee_name && t.assignee_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.project_title && t.project_title.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  });

  const isUserView = type === 'total_users' || type === 'team_members' || type === 'active_assignees';
  const isProjectView = type === 'total_projects' || type === 'active_projects';
  const isTaskView = type === 'total_tasks' || type === 'completed_tasks' || type === 'pending_tasks';
  const isOverallProgressView = type === 'overall_progress';

  const filterTabs: { id: string; label: string }[] | null =
    type === 'total_users'
      ? [
          { id: 'ALL', label: 'All' },
          { id: 'ADMIN', label: 'Admins' },
          { id: 'PROJECT_MANAGER', label: 'Managers' },
          { id: 'TEAM_MEMBER', label: 'Members' },
        ]
      : type === 'total_projects'
      ? ['ALL', 'In Progress', 'Completed', 'Planning'].map((s) => ({ id: s, label: s === 'ALL' ? 'All' : s }))
      : type === 'total_tasks'
      ? ['ALL', 'Pending', 'In Progress', 'Completed'].map((s) => ({ id: s, label: s === 'ALL' ? 'All' : s }))
      : null;

  const pct = (n: number) => (tasks.length > 0 ? Math.round((n / tasks.length) * 100) : 0);

  const rowClass =
    'flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors sm:flex-row sm:items-center sm:justify-between md:px-6';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="metric-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start gap-4 px-5 pt-6 pb-5 md:px-6">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 shadow-xs">
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="metric-modal-title" className="text-lg font-semibold text-slate-900">
                {title}
              </h3>
              <Badge color="brand">{isOverallProgressView ? `${count}%` : count}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Toolbar */}
        {!isOverallProgressView && (
          <div className="flex flex-col gap-3 border-y border-slate-200 px-5 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`${inputClass} py-2 pl-10`}
              />
            </div>
            {filterTabs && <Tabs tabs={filterTabs} value={filterTag} onChange={setFilterTag} />}
          </div>
        )}

        {/* Body */}
        <div className={`flex-1 overflow-y-auto ${isOverallProgressView ? 'border-t border-slate-200' : ''}`}>
          {/* USERS */}
          {isUserView &&
            (filteredUsers.length === 0 ? (
              <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {filteredUsers.map((u) => {
                  const userTasks = tasks.filter((t) => t.assigned_to === u.id);
                  const doneCount = userTasks.filter((t) => t.status === 'Completed').length;
                  const managedProjectsCount = projects.filter((p) => p.manager_id === u.id).length;
                  const role = ROLE_INFO[u.role] ?? ROLE_INFO.TEAM_MEMBER;

                  return (
                    <li key={u.id} className={rowClass}>
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={u.name} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">{cleanName(u.name)}</span>
                            <Badge color={role.color}>{role.label}</Badge>
                          </div>
                          <div className="truncate text-sm text-slate-500">{u.email}</div>
                        </div>
                      </div>
                      <div className="shrink-0 text-sm sm:text-right">
                        {u.role === 'PROJECT_MANAGER' && (
                          <>
                            <div className="font-medium text-slate-900">
                              {managedProjectsCount} {managedProjectsCount === 1 ? 'project' : 'projects'}
                            </div>
                            <div className="text-slate-500">Managing</div>
                          </>
                        )}
                        {u.role === 'TEAM_MEMBER' && (
                          <>
                            <div className="font-medium text-slate-900">
                              {doneCount} of {userTasks.length} completed
                            </div>
                            <div className="text-slate-500">
                              {userTasks.length > 0
                                ? `${Math.round((doneCount / userTasks.length) * 100)}% completion`
                                : 'No tasks assigned'}
                            </div>
                          </>
                        )}
                        {u.role === 'ADMIN' && (
                          <>
                            <div className="font-medium text-slate-900">Full access</div>
                            <div className="text-slate-500">Administrator</div>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ))}

          {/* PROJECTS */}
          {isProjectView &&
            (filteredProjects.length === 0 ? (
              <EmptyState icon={FolderKanban} title="No projects found" description="Try a different search or filter." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {filteredProjects.map((p) => {
                  const projectTasks = tasks.filter((t) => t.project_id === p.id);
                  const completed = projectTasks.filter((t) => t.status === 'Completed').length;
                  const inProgress = projectTasks.filter((t) => t.status === 'In Progress').length;
                  const pending = projectTasks.filter((t) => t.status === 'Pending').length;
                  const total = projectTasks.length;
                  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectProject) {
                            onSelectProject(p);
                            onClose();
                          }
                        }}
                        className={`${rowClass} hover:bg-slate-50 sm:flex-col sm:items-stretch`}
                      >
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{p.title}</span>
                              <StatusBadge status={p.status} />
                            </div>
                            <p className="mt-1 line-clamp-2 text-sm text-slate-600">{p.description}</p>
                          </div>
                          <div className="shrink-0 text-sm sm:text-right">
                            <div className="text-slate-900">{p.manager_name ? cleanName(p.manager_name) : 'Unassigned'}</div>
                            <div className="text-slate-500">
                              {p.start_date} – {p.end_date}
                            </div>
                          </div>
                        </div>
                        <ProgressBar percentage={percent} completedTasks={completed} totalTasks={total} size="sm" />
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                          <span>{completed} completed</span>
                          <span>{inProgress} in progress</span>
                          <span>{pending} pending</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ))}

          {/* TASKS */}
          {isTaskView &&
            (filteredTasks.length === 0 ? (
              <EmptyState icon={CheckSquare} title="No tasks found" description="Try a different search or filter." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {filteredTasks.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectTask) {
                          onSelectTask(t);
                          onClose();
                        }
                      }}
                      className={`${rowClass} hover:bg-slate-50`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                          <StatusBadge status={t.status} />
                          <PriorityBadge priority={t.priority} />
                        </div>
                        <p className="line-clamp-1 text-sm text-slate-600">{t.description}</p>
                        <div className="text-sm text-slate-500">
                          {t.project_title || 'General'} · Due {t.deadline}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {t.assignee_name ? (
                          <>
                            <Avatar name={t.assignee_name} size="sm" />
                            <span className="text-sm text-slate-700">{cleanName(t.assignee_name)}</span>
                          </>
                        ) : (
                          <span className="text-sm text-slate-500">Unassigned</span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            ))}

          {/* OVERALL PROGRESS */}
          {isOverallProgressView && (
            <div className="space-y-6 px-5 py-5 md:px-6">
              <div>
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-600">Overall completion</div>
                    <div className="mt-1 text-sm text-slate-500">
                      {completedTasksCount} of {tasks.length} tasks completed
                    </div>
                  </div>
                  <span className="text-3xl font-semibold text-slate-900">{overallPercentage}%</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-700"
                    style={{ width: `${overallPercentage}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[
                  { label: 'Completed', value: completedTasksCount, dot: 'bg-emerald-500' },
                  { label: 'In progress', value: inProgressTasksCount, dot: 'bg-blue-500' },
                  { label: 'Pending', value: pendingTasksCount, dot: 'bg-amber-500' },
                ].map((s) => (
                  <div key={s.label} className="p-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
                      <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                      {s.label}
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-slate-900">{s.value}</div>
                    <div className="text-sm text-slate-500">{pct(s.value)}% of all tasks</div>
                  </div>
                ))}
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900">By project</h4>
                <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {projects.map((p) => {
                    const pTasks = tasks.filter((t) => t.project_id === p.id);
                    const pDone = pTasks.filter((t) => t.status === 'Completed').length;
                    const pTotal = pTasks.length;
                    const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;

                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectProject) {
                              onSelectProject(p);
                              onClose();
                            }
                          }}
                          className="w-full space-y-2 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="truncate text-sm font-medium text-slate-900">{p.title}</span>
                            <span className="shrink-0 text-sm text-slate-600">
                              {pDone}/{pTotal} · {pPct}%
                            </span>
                          </div>
                          <ProgressBar percentage={pPct} size="sm" showLabel={false} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end md:px-6">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {onNavigateToSection && !isOverallProgressView && (
            <Button
              variant="primary"
              iconRight={ChevronRight}
              onClick={() => {
                if (isUserView) onNavigateToSection('users');
                else if (isProjectView) onNavigateToSection('projects');
                else if (isTaskView) onNavigateToSection('tasks');
                onClose();
              }}
            >
              {isUserView ? 'Manage users' : isProjectView ? 'Manage projects' : 'Manage tasks'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
