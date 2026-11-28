import React, { useState } from 'react';
import { User, Project, Task, ReportSummary, SystemSetting } from '../types';
import {
  Users,
  FolderKanban,
  CheckSquare,
  Clock,
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  ChevronRight,
} from '../components/icons';
import { DashboardChartsSection, PieChartItem, BarGraphItem } from '../components/DashboardCharts';
import { DashboardDataTable } from '../components/DashboardDataTable';
import { MetricDetailModal, MetricDetailType } from '../components/MetricDetailModal';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { TaskDetailModal } from '../components/TaskDetailModal';
import { SettingsView } from './SettingsView';
import {
  PageHeader,
  Card,
  MetricCard,
  Badge,
  BadgeColor,
  StatusBadge,
  Button,
  Avatar,
  cleanName,
  Tabs,
  EmptyState,
  inputClass,
  thClass,
  tdClass,
  theadClass,
} from '../components/ui';

interface AdminDashboardViewProps {
  users: User[];
  projects: Project[];
  tasks: Task[];
  summary: ReportSummary;
  settings?: SystemSetting[];
  activeSection: 'dashboard' | 'users' | 'projects' | 'settings';
  currentUser?: User;
  onLogout?: () => void;
  onAddUser: () => void;
  onEditUser: (user: User) => void;
  onDeleteUser: (user: User) => void;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onUpdateTaskStatus?: (taskId: number, newStatus: 'Pending' | 'In Progress' | 'Completed') => Promise<void>;
  onSaveSettings?: (settings: SystemSetting[]) => Promise<void>;
  onNavigateSection?: (section: 'dashboard' | 'users' | 'projects' | 'settings') => void;
  successMessage?: string;
}

const ROLE_INFO: Record<string, { label: string; color: BadgeColor }> = {
  ADMIN: { label: 'Administrator', color: 'brand' },
  PROJECT_MANAGER: { label: 'Project manager', color: 'blue' },
  TEAM_MEMBER: { label: 'Team member', color: 'gray' },
};

const firstName = (name?: string) =>
  (name ? cleanName(name) : '')
    .split(/\s+/)
    .filter((w) => !/^(dr|mr|ms|mrs)\.?$/i.test(w))[0] || '';

/** Untitled-style search input with leading icon */
const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({
  value,
  onChange,
  placeholder,
}) => (
  <div className="relative w-full sm:max-w-xs">
    <Search className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${inputClass} py-2 pl-10`}
    />
  </div>
);

/** Small icon-only action button used in table rows */
const IconAction: React.FC<{
  label: string;
  onClick: () => void;
  icon: React.FC<{ className?: string }>;
  danger?: boolean;
}> = ({ label, onClick, icon: Icon, danger }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-50 ${
      danger ? 'hover:text-rose-600' : 'hover:text-slate-600'
    }`}
  >
    <Icon className="h-5 w-5" />
  </button>
);

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  users,
  projects,
  tasks,
  summary,
  settings,
  activeSection,
  currentUser,
  onLogout,
  onAddUser,
  onEditUser,
  onDeleteUser,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onUpdateTaskStatus,
  onSaveSettings,
  onNavigateSection,
  successMessage,
}) => {
  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');

  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('ALL');

  // Modal inspection state
  const [activeMetricDetail, setActiveMetricDetail] = useState<MetricDetailType | null>(null);
  const [selectedProjectDetail, setSelectedProjectDetail] = useState<Project | null>(null);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState<Task | null>(null);

  // Filtered Users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchesRole = userRoleFilter === 'ALL' || u.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });

  // Filtered Projects
  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(projectSearch.toLowerCase()) ||
      p.description.toLowerCase().includes(projectSearch.toLowerCase());
    const matchesStatus = projectStatusFilter === 'ALL' || p.status === projectStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // Chart data
  const statusData: PieChartItem[] = [
    { name: 'Completed', value: summary.completedTasks, color: '#17B26A' },
    { name: 'In Progress', value: summary.inProgressTasks, color: '#2E90FA' },
    { name: 'Pending', value: summary.pendingTasks, color: '#F79009' },
  ];

  const priorityData: PieChartItem[] = [
    { name: 'High', value: tasks.filter((t) => t.priority === 'High').length, color: '#F04438' },
    { name: 'Medium', value: tasks.filter((t) => t.priority === 'Medium').length, color: '#F79009' },
    { name: 'Low', value: tasks.filter((t) => t.priority === 'Low').length, color: '#98A2B3' },
  ];

  const barData: BarGraphItem[] = projects.map((p) => ({
    label: p.title.length > 14 ? p.title.substring(0, 12) + '...' : p.title,
    completed: p.completed_tasks,
    pendingOrTotal: p.total_tasks,
    rate: p.progress_percentage,
  }));

  const name = firstName(currentUser?.name);

  return (
    <div className="space-y-8">
      {/* Success notification */}
      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-25 p-4 text-sm text-emerald-700 shadow-xs"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* SECTION: DASHBOARD */}
      {activeSection === 'dashboard' && (
        <div className="space-y-8">
          <PageHeader
            title={name ? `Welcome back, ${name}` : 'Dashboard'}
            description="Here's an overview of projects, tasks and people across your workspace."
            actions={
              <>
                <Button variant="secondary" icon={Plus} onClick={onAddUser}>
                  Add user
                </Button>
                <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                  New project
                </Button>
              </>
            }
          />

          {/* Key metrics */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Total users"
                value={summary.totalUsers}
                icon={Users}
                hint="Across 3 roles"
                onClick={() => setActiveMetricDetail('total_users')}
              />
              <MetricCard
                label="Projects"
                value={summary.totalProjects}
                icon={FolderKanban}
                hint={`${summary.activeProjects} in progress`}
                onClick={() => setActiveMetricDetail('total_projects')}
              />
              <MetricCard
                label="Tasks"
                value={summary.totalTasks}
                icon={CheckSquare}
                hint={`${summary.overallProgressPercentage}% completed`}
                onClick={() => setActiveMetricDetail('total_tasks')}
              />
              <MetricCard
                label="Pending tasks"
                value={summary.pendingTasks}
                icon={Clock}
                hint="Not started yet"
                onClick={() => setActiveMetricDetail('pending_tasks')}
              />
            </div>

            {/* Secondary metrics */}
            <Card className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                { label: 'Active projects', value: summary.activeProjects, type: 'active_projects' as const },
                { label: 'Completed tasks', value: summary.completedTasks, type: 'completed_tasks' as const },
                { label: 'Team members', value: summary.totalTeamMembers, type: 'team_members' as const },
              ].map((m) => (
                <button
                  key={m.type}
                  type="button"
                  onClick={() => setActiveMetricDetail(m.type)}
                  className="group flex items-center justify-between gap-3 px-5 py-4 text-left transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-slate-50 sm:first:rounded-l-xl sm:first:rounded-tr-none sm:last:rounded-r-xl sm:last:rounded-bl-none"
                >
                  <span className="text-sm font-medium text-slate-600">{m.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-lg font-semibold text-slate-900">{m.value}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400 transition-colors group-hover:text-slate-600" />
                  </span>
                </button>
              ))}
            </Card>
          </div>

          <DashboardChartsSection
            statusData={statusData}
            priorityData={priorityData}
            barData={barData}
            completionRate={summary.overallProgressPercentage}
            totalTasks={summary.totalTasks}
            completedTasks={summary.completedTasks}
          />

          <DashboardDataTable
            tasks={tasks}
            projects={projects}
            users={users}
            onSelectTask={(task) => setSelectedTaskDetail(task)}
            onSelectProject={(project) => setSelectedProjectDetail(project)}
            onUpdateTaskStatus={onUpdateTaskStatus}
          />
        </div>
      )}

      {/* SECTION: USERS */}
      {activeSection === 'users' && (
        <div className="space-y-8">
          <PageHeader
            title="Users"
            description="Manage accounts and roles for everyone in your workspace."
            actions={
              <Button variant="primary" icon={Plus} onClick={onAddUser}>
                Add user
              </Button>
            }
          />

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">All users</h2>
                <Badge color="brand">{filteredUsers.length}</Badge>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <SearchInput value={userSearch} onChange={setUserSearch} placeholder="Search by name or email" />
              <Tabs
                tabs={[
                  { id: 'ALL', label: 'All' },
                  { id: 'ADMIN', label: 'Admins' },
                  { id: 'PROJECT_MANAGER', label: 'Managers' },
                  { id: 'TEAM_MEMBER', label: 'Members' },
                ]}
                value={userRoleFilter}
                onChange={setUserRoleFilter}
              />
            </div>

            {filteredUsers.length === 0 ? (
              <EmptyState icon={Users} title="No users found" description="Try a different search or role filter." />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className={theadClass}>
                    <tr>
                      <th className={thClass}>Name</th>
                      <th className={thClass}>Role</th>
                      <th className={thClass}>Joined</th>
                      <th className={`${thClass} text-right`}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredUsers.map((u) => {
                      const role = ROLE_INFO[u.role] ?? ROLE_INFO.TEAM_MEMBER;
                      return (
                        <tr key={u.id} className="transition-colors hover:bg-slate-50">
                          <td className={tdClass}>
                            <div className="flex items-center gap-3">
                              <Avatar name={u.name} size="md" />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-slate-900">{cleanName(u.name)}</div>
                                <div className="truncate text-slate-500">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className={tdClass}>
                            <Badge color={role.color}>{role.label}</Badge>
                          </td>
                          <td className={`${tdClass} whitespace-nowrap`}>
                            {(u.created_at || '2026-09-01').split(' ')[0]}
                          </td>
                          <td className={`${tdClass} text-right whitespace-nowrap`}>
                            <IconAction label="Edit user" icon={Edit2} onClick={() => onEditUser(u)} />
                            <IconAction label="Delete user" icon={Trash2} danger onClick={() => onDeleteUser(u)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SECTION: PROJECTS */}
      {activeSection === 'projects' && (
        <div className="space-y-8">
          <PageHeader
            title="Projects"
            description="Create, update and track every project and its progress."
            actions={
              <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                New project
              </Button>
            }
          />

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">All projects</h2>
                  <Badge color="brand">{filteredProjects.length}</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">Select a project to see its team and tasks.</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3 lg:flex-row lg:items-center lg:justify-between md:px-6">
              <SearchInput value={projectSearch} onChange={setProjectSearch} placeholder="Search projects" />
              <Tabs
                tabs={['ALL', 'Planning', 'In Progress', 'Completed', 'On Hold'].map((s) => ({
                  id: s,
                  label: s === 'ALL' ? 'All' : s,
                }))}
                value={projectStatusFilter}
                onChange={setProjectStatusFilter}
              />
            </div>

            {filteredProjects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects found"
                description="Try a different search or status filter."
                action={
                  <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                    New project
                  </Button>
                }
              />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[900px]">
                  <thead className={theadClass}>
                    <tr>
                      <th className={thClass}>Project</th>
                      <th className={thClass}>Manager</th>
                      <th className={thClass}>Timeline</th>
                      <th className={thClass}>Status</th>
                      <th className={thClass}>Progress</th>
                      <th className={`${thClass} text-right`}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredProjects.map((p) => (
                      <tr
                        key={p.id}
                        className="cursor-pointer transition-colors hover:bg-slate-50"
                        onClick={() => setSelectedProjectDetail(p)}
                      >
                        <td className={`${tdClass} max-w-[300px]`}>
                          <div className="font-medium text-slate-900">{p.title}</div>
                          <div className="line-clamp-1 text-slate-500">{p.description}</div>
                        </td>
                        <td className={tdClass}>
                          {p.manager_name ? (
                            <div className="flex items-center gap-3">
                              <Avatar name={p.manager_name} size="sm" />
                              <span className="whitespace-nowrap text-slate-900">{cleanName(p.manager_name)}</span>
                            </div>
                          ) : (
                            <span className="text-slate-500">Unassigned</span>
                          )}
                        </td>
                        <td className={`${tdClass} whitespace-nowrap`}>
                          {p.start_date} – {p.end_date}
                        </td>
                        <td className={tdClass}>
                          <StatusBadge status={p.status} />
                        </td>
                        <td className={tdClass}>
                          <div className="flex min-w-[160px] items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  p.progress_percentage >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, p.progress_percentage))}%` }}
                              />
                            </div>
                            <span className="w-10 text-right font-medium text-slate-700">{p.progress_percentage}%</span>
                          </div>
                          <div className="mt-1 text-slate-500">
                            {p.completed_tasks} of {p.total_tasks} tasks
                          </div>
                        </td>
                        <td
                          className={`${tdClass} text-right whitespace-nowrap`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <IconAction label="Edit project" icon={Edit2} onClick={() => onEditProject(p)} />
                          <IconAction label="Delete project" icon={Trash2} danger onClick={() => onDeleteProject(p)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SECTION: SETTINGS */}
      {activeSection === 'settings' && (
        <SettingsView
          currentUser={currentUser || { id: 1, name: 'Admin', email: 'admin@opmt.org', role: 'ADMIN' }}
          onLogout={onLogout || (() => {})}
        />
      )}

      {/* Metric detail modal */}
      <MetricDetailModal
        isOpen={activeMetricDetail !== null}
        type={activeMetricDetail}
        onClose={() => setActiveMetricDetail(null)}
        users={users}
        projects={projects}
        tasks={tasks}
        onNavigateToSection={(sec) => {
          if (onNavigateSection) {
            onNavigateSection(sec as any);
          }
        }}
      />

      {/* Project detail modal */}
      <ProjectDetailModal
        isOpen={selectedProjectDetail !== null}
        project={selectedProjectDetail}
        tasks={tasks}
        users={users}
        onClose={() => setSelectedProjectDetail(null)}
        onEdit={(p) => onEditProject(p)}
      />

      {/* Task detail modal */}
      <TaskDetailModal
        isOpen={selectedTaskDetail !== null}
        task={selectedTaskDetail}
        onClose={() => setSelectedTaskDetail(null)}
        project={projects.find((p) => p.id === selectedTaskDetail?.project_id)}
        assignee={users.find((u) => u.id === selectedTaskDetail?.assigned_to)}
        canEdit={false}
      />
    </div>
  );
};
