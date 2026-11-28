import React, { useState } from 'react';
import { Project, Task, User, ReportSummary, MemberWorkload } from '../types';
import {
  FolderKanban,
  CheckSquare,
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Clock,
} from '../components/icons';
import {
  PageHeader,
  Card,
  CardHeader,
  MetricCard,
  Badge,
  StatusBadge,
  PriorityBadge,
  Button,
  Avatar,
  EmptyState,
  cleanName,
  inputClass,
  thClass,
  tdClass,
  theadClass,
} from '../components/ui';
import { ProgressBar } from '../components/ProgressBar';
import { DashboardChartsSection, PieChartItem, BarGraphItem } from '../components/DashboardCharts';
import { DashboardDataTable } from '../components/DashboardDataTable';
import { MetricDetailModal, MetricDetailType } from '../components/MetricDetailModal';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { TaskDetailModal } from '../components/TaskDetailModal';

interface ManagerDashboardViewProps {
  currentUserId: number;
  projects: Project[];
  tasks: Task[];
  teamMembers: User[];
  summary: ReportSummary;
  membersWorkload: MemberWorkload[];
  activeSection: 'dashboard' | 'projects' | 'tasks' | 'team';
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onCreateTask: (defaultProjectId?: number) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onUpdateTaskStatus: (taskId: number, status: 'Pending' | 'In Progress' | 'Completed') => Promise<void>;
  onNavigateSection?: (section: 'dashboard' | 'projects' | 'tasks' | 'team') => void;
  successMessage?: string;
}

export const ManagerDashboardView: React.FC<ManagerDashboardViewProps> = ({
  currentUserId,
  projects,
  tasks,
  teamMembers,
  summary,
  membersWorkload,
  activeSection,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onUpdateTaskStatus,
  onNavigateSection,
  successMessage,
}) => {
  // Filters
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState('ALL');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('ALL');
  const [taskProjectFilter, setTaskProjectFilter] = useState<number | 'ALL'>('ALL');

  const [projectSearch, setProjectSearch] = useState('');

  // Modal inspection state
  const [activeMetricDetail, setActiveMetricDetail] = useState<MetricDetailType | null>(null);
  const [selectedProjectDetail, setSelectedProjectDetail] = useState<Project | null>(null);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState<Task | null>(null);

  // Manager specific projects
  const myProjects = projects.filter((p) => p.manager_id === currentUserId || true); // View workspace projects

  // Filtered Tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(taskSearch.toLowerCase()) ||
      t.description.toLowerCase().includes(taskSearch.toLowerCase()) ||
      (t.assignee_name && t.assignee_name.toLowerCase().includes(taskSearch.toLowerCase()));
    const matchesStatus = taskStatusFilter === 'ALL' || t.status === taskStatusFilter;
    const matchesPriority = taskPriorityFilter === 'ALL' || t.priority === taskPriorityFilter;
    const matchesProject = taskProjectFilter === 'ALL' || t.project_id === taskProjectFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesProject;
  });

  // Chart telemetry data
  const statusData: PieChartItem[] = [
    { name: 'Completed', value: summary.completedTasks, color: '#17B26A' },
    { name: 'In Progress', value: summary.inProgressTasks, color: '#2E90FA' },
    { name: 'Pending', value: summary.pendingTasks, color: '#F79009' },
  ];

  const priorityData: PieChartItem[] = [
    { name: 'High', value: tasks.filter((t) => t.priority === 'High').length, color: '#F04438' },
    { name: 'Medium', value: tasks.filter((t) => t.priority === 'Medium').length, color: '#F79009' },
    { name: 'Low', value: tasks.filter((t) => t.priority === 'Low').length, color: '#667085' },
  ];

  const barData: BarGraphItem[] = myProjects.map((p) => ({
    label: p.title.length > 14 ? p.title.substring(0, 12) + '...' : p.title,
    completed: p.completed_tasks,
    pendingOrTotal: p.total_tasks,
    rate: p.progress_percentage,
  }));

  const selectClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-xs focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100';

  return (
    <div className="space-y-8">
      {successMessage && <SuccessAlert message={successMessage} />}

      {/* SECTION: DASHBOARD */}
      {activeSection === 'dashboard' && (
        <div className="space-y-8">
          <PageHeader
            title="Dashboard"
            description="Track deliverables, balance workload and keep deadlines on schedule."
            actions={
              <>
                <Button icon={Plus} onClick={() => onCreateTask()}>
                  New task
                </Button>
                <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                  New project
                </Button>
              </>
            }
          />

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Total projects"
                value={summary.totalProjects}
                icon={FolderKanban}
                hint={`${summary.completedProjects} completed`}
                onClick={() => setActiveMetricDetail('total_projects')}
              />
              <MetricCard
                label="Active projects"
                value={summary.activeProjects}
                icon={Clock}
                hint="Currently in progress"
                onClick={() => setActiveMetricDetail('active_projects')}
              />
              <MetricCard
                label="Total tasks"
                value={summary.totalTasks}
                icon={CheckSquare}
                hint={`${summary.inProgressTasks} in progress`}
                onClick={() => setActiveMetricDetail('total_tasks')}
              />
              <MetricCard
                label="Team members"
                value={teamMembers.length}
                icon={Users}
                hint="Available for assignment"
                onClick={() => setActiveMetricDetail('team_members')}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <MetricCard
                label="Completed tasks"
                value={summary.completedTasks}
                icon={CheckCircle2}
                trend={{ value: `${summary.overallProgressPercentage}%` }}
                hint="Share of all tasks delivered"
                onClick={() => setActiveMetricDetail('completed_tasks')}
              />
              <MetricCard
                label="Pending tasks"
                value={summary.pendingTasks}
                icon={AlertCircle}
                hint="Not started yet"
                onClick={() => setActiveMetricDetail('pending_tasks')}
              />
            </div>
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
            users={teamMembers}
            onSelectTask={(task) => setSelectedTaskDetail(task)}
            onSelectProject={(project) => setSelectedProjectDetail(project)}
            onUpdateTaskStatus={onUpdateTaskStatus}
          />
        </div>
      )}

      {/* SECTION: MY PROJECTS */}
      {activeSection === 'projects' && (
        <div className="space-y-8">
          <PageHeader
            title="My projects"
            description="Create projects, set timelines and assign work to your team."
            actions={
              <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                New project
              </Button>
            }
          />

          {myProjects.length === 0 ? (
            <Card>
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create your first project to start assigning tasks."
                action={
                  <Button variant="primary" icon={Plus} onClick={onCreateProject}>
                    New project
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myProjects.map((p) => (
                <Card key={p.id} onClick={() => setSelectedProjectDetail(p)} className="group flex flex-col">
                  <div className="flex-1 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-700">{p.title}</h3>
                        <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                          <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                          {formatDate(p.start_date)} – {formatDate(p.end_date)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <StatusBadge status={p.status} />
                        <IconButton label="Edit project" onClick={() => onEditProject(p)}>
                          <Edit2 className="h-4 w-4" />
                        </IconButton>
                        <IconButton label="Delete project" danger onClick={() => onDeleteProject(p)}>
                          <Trash2 className="h-4 w-4" />
                        </IconButton>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">{p.description}</p>
                    <div className="mt-5">
                      <ProgressBar
                        percentage={p.progress_percentage}
                        completedTasks={p.completed_tasks}
                        totalTasks={p.total_tasks}
                        size="sm"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
                    <span className="text-sm text-slate-500">{p.total_tasks} {p.total_tasks === 1 ? 'task' : 'tasks'}</span>
                    <Button
                      variant="link"
                      icon={Plus}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCreateTask(p.id);
                      }}
                    >
                      Add task
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION: TASK MANAGEMENT */}
      {activeSection === 'tasks' && (
        <div className="space-y-8">
          <PageHeader
            title="Tasks"
            description="Assign tasks, set priorities and deadlines, and track status."
            actions={
              <Button variant="primary" icon={Plus} onClick={() => onCreateTask()}>
                New task
              </Button>
            }
          />

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between md:px-6">
              <div className="relative w-full lg:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search tasks or assignees"
                  className={`${inputClass} pl-10`}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex">
                <select value={taskStatusFilter} onChange={(e) => setTaskStatusFilter(e.target.value)} className={selectClass}>
                  <option value="ALL">All statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
                <select value={taskPriorityFilter} onChange={(e) => setTaskPriorityFilter(e.target.value)} className={selectClass}>
                  <option value="ALL">All priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <select
                  value={taskProjectFilter}
                  onChange={(e) => setTaskProjectFilter(e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10))}
                  className={`${selectClass} lg:max-w-[220px]`}
                >
                  <option value="ALL">All projects</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px]">
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Task</th>
                      <th className={thClass}>Assignee</th>
                    <th className={thClass}>Priority</th>
                    <th className={thClass}>Deadline</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} text-right`}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState icon={Search} title="No tasks found" description="Try adjusting your search or filters." />
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((t) => (
                      <tr key={t.id} className="transition-colors hover:bg-slate-50">
                        <td className={`${tdClass} min-w-[260px]`}>
                          <button
                            type="button"
                            onClick={() => setSelectedTaskDetail(t)}
                            className="text-left font-medium text-slate-900 hover:text-indigo-700"
                          >
                            {t.title}
                          </button>
                          <div className="line-clamp-1 text-sm text-slate-500">{t.project_title}</div>
                        </td>
                          <td className={tdClass}>
                          {t.assignee_name ? (
                            <div className="flex items-center gap-2.5">
                              <Avatar name={t.assignee_name} size="xs" />
                              <span className="whitespace-nowrap text-slate-700">{cleanName(t.assignee_name)}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className={tdClass}>
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className={`${tdClass} whitespace-nowrap`}>{formatDate(t.deadline)}</td>
                        <td className={tdClass}>
                          <select
                            value={t.status}
                            onChange={(e) =>
                              onUpdateTaskStatus(t.id, e.target.value as 'Pending' | 'In Progress' | 'Completed')
                            }
                            aria-label={`Status of ${t.title}`}
                            className="rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-3 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </td>
                        <td className={`${tdClass} text-right whitespace-nowrap`}>
                          <IconButton label="Edit task" onClick={() => onEditTask(t)}>
                            <Edit2 className="h-4 w-4" />
                          </IconButton>
                          <IconButton label="Delete task" danger onClick={() => onDeleteTask(t)}>
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-200 px-6 py-3 text-sm text-slate-500">
              Showing {filteredTasks.length} of {tasks.length} tasks
            </div>
          </Card>
        </div>
      )}

      {/* SECTION: TEAM MEMBERS OVERVIEW */}
      {activeSection === 'team' && (
        <div className="space-y-8">
          <PageHeader title="Team" description="Workload and completion rate for each team member." />

          <Card className="overflow-hidden">
            <CardHeader
              title="Team members"
              badge={<Badge color="brand">{membersWorkload.length} members</Badge>}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Name</th>
                    <th className={`${thClass} text-center`}>Assigned</th>
                    <th className={`${thClass} text-center`}>Completed</th>
                    <th className={`${thClass} text-center`}>In progress</th>
                    <th className={`${thClass} text-center`}>Pending</th>
                    <th className={thClass}>Completion rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {membersWorkload.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState icon={Users} title="No team members" description="Team members will appear here once added." />
                      </td>
                    </tr>
                  ) : (
                    membersWorkload.map((m) => (
                      <tr key={m.id} className="transition-colors hover:bg-slate-50">
                        <td className={tdClass}>
                          <div className="flex items-center gap-3">
                            <Avatar name={m.name} size="md" />
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900">{cleanName(m.name)}</div>
                              <div className="truncate text-sm text-slate-500">{m.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className={`${tdClass} text-center font-medium text-slate-900`}>{m.total_tasks}</td>
                        <td className={`${tdClass} text-center`}>{m.completed_tasks}</td>
                        <td className={`${tdClass} text-center`}>{m.in_progress_tasks}</td>
                        <td className={`${tdClass} text-center`}>{m.pending_tasks}</td>
                        <td className={`${tdClass} w-[220px]`}>
                          <div className="flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-indigo-600"
                                style={{ width: `${Math.min(100, Math.max(0, m.completion_rate))}%` }}
                              />
                            </div>
                            <span className="w-10 text-right font-medium text-slate-700">{m.completion_rate}%</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Metric Detail Modal for statistics cards */}
      <MetricDetailModal
        isOpen={activeMetricDetail !== null}
        type={activeMetricDetail}
        onClose={() => setActiveMetricDetail(null)}
        users={teamMembers}
        projects={projects}
        tasks={tasks}
        onNavigateToSection={(sec) => {
          if (onNavigateSection) {
            onNavigateSection(sec as any);
          }
        }}
      />

      {/* Project Detail Modal */}
      <ProjectDetailModal
        isOpen={selectedProjectDetail !== null}
        project={selectedProjectDetail}
        tasks={tasks}
        users={teamMembers}
        onClose={() => setSelectedProjectDetail(null)}
        onEdit={(p) => onEditProject(p)}
      />

      {/* Task Detail Modal for Live Deliverables Table */}
      <TaskDetailModal
        isOpen={selectedTaskDetail !== null}
        task={selectedTaskDetail}
        onClose={() => setSelectedTaskDetail(null)}
        project={projects.find((p) => p.id === selectedTaskDetail?.project_id)}
        assignee={teamMembers.find((u) => u.id === selectedTaskDetail?.assigned_to)}
        onEditTask={(t) => onEditTask(t)}
        onDeleteTask={(id) => {
          const t = tasks.find((tk) => tk.id === id);
          if (t) onDeleteTask(t);
        }}
        onUpdateStatus={(id, st) => onUpdateTaskStatus(id, st)}
        canEdit={true}
      />
    </div>
  );
};

/* ---------- Local helpers ---------- */

const formatDate = (d: string) => {
  const date = new Date(`${d}T00:00:00`);
  return isNaN(date.getTime())
    ? d
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const SuccessAlert: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-25 p-4 shadow-xs">
    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
    <p className="text-sm font-medium text-emerald-700">{message}</p>
  </div>
);

const IconButton: React.FC<{ label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }> = ({
  label,
  onClick,
  danger,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-50 ${
      danger ? 'hover:text-rose-600' : 'hover:text-slate-600'
    }`}
  >
    {children}
  </button>
);
