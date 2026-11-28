import React, { useEffect, useState } from 'react';
import { Task, Project, User, TaskStatus, TaskPriority } from '../types';
import {
  CheckSquare,
  Plus,
  Search,
  Edit2,
  Trash2,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  ArrowRight,
  TrendingUp,
  Layers,
  ChevronRight,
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
  Tabs,
  EmptyState,
  cleanName,
  inputClass,
  thClass,
  tdClass,
  theadClass,
} from '../components/ui';
import { ProgressBar } from '../components/ProgressBar';

export type TaskManagementSubTab = 'overview' | 'create' | 'manage' | 'edit' | 'total';

interface TaskManagementViewProps {
  tasks: Task[];
  projects: Project[];
  teamMembers: User[];
  currentUserId: number;
  userRole: string;
  initialSubTab?: TaskManagementSubTab;
  onCreateTask: (defaultProjectId?: number) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onUpdateTaskStatus: (taskId: number, newStatus: TaskStatus) => void;
  onSelectTaskDetail: (task: Task) => void;
}

export const TaskManagementView: React.FC<TaskManagementViewProps> = ({
  tasks,
  projects,
  teamMembers,
  currentUserId,
  userRole,
  initialSubTab = 'overview',
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onUpdateTaskStatus,
  onSelectTaskDetail,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<TaskManagementSubTab>(initialSubTab);

  // Follow sub-tab requests from the header's task menu while this page is open
  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);

  // Search & Filters for Manage & Total tabs
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [projectFilter, setProjectFilter] = useState<'ALL' | number>('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState<'ALL' | number>('ALL');

  // Filtered task catalog
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.project_title && t.project_title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.assignee_name && t.assignee_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
    const matchesProject = projectFilter === 'ALL' || t.project_id === projectFilter;
    const matchesAssignee = assigneeFilter === 'ALL' || t.assigned_to === assigneeFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesProject && matchesAssignee;
  });

  // KPI Calculations
  const totalTasksCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const pendingCount = tasks.filter((t) => t.status === 'Pending').length;
  const highPriorityCount = tasks.filter((t) => t.priority === 'High').length;
  const completionPercentage = totalTasksCount > 0 ? Math.round((completedCount / totalTasksCount) * 100) : 0;

  const canManage = userRole === 'ADMIN' || userRole === 'PROJECT_MANAGER';

  const selectClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-xs focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100';

  const subTabs: { id: TaskManagementSubTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    ...(canManage ? [{ id: 'create' as TaskManagementSubTab, label: 'Create' }] : []),
    { id: 'manage', label: 'Manage', count: filteredTasks.length },
    { id: 'edit', label: 'Edit' },
    { id: 'total', label: 'All tasks', count: totalTasksCount },
  ];

  const handleSubTab = (id: TaskManagementSubTab) => {
    setActiveSubTab(id);
    if (id === 'create' && canManage) onCreateTask();
  };

  const showFiltered = (status: 'ALL' | TaskStatus, priority?: TaskPriority) => {
    setStatusFilter(status);
    if (priority) setPriorityFilter(priority);
    setActiveSubTab('manage');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Tasks"
        description={
          canManage
            ? 'Create, assign and track every task across your projects.'
            : 'Track your work and keep task statuses up to date.'
        }
        actions={
          canManage && (
            <Button variant="primary" icon={Plus} onClick={() => onCreateTask()}>
              New task
            </Button>
          )
        }
      />

      <Tabs tabs={subTabs} value={activeSubTab} onChange={handleSubTab} />

      {/* 1. OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total tasks"
              value={totalTasksCount}
              icon={Layers}
              hint="Across all projects"
              onClick={() => {
                setStatusFilter('ALL');
                setActiveSubTab('total');
              }}
            />
            <MetricCard
              label="In progress"
              value={inProgressCount}
              icon={Clock}
              hint="Currently being worked on"
              onClick={() => showFiltered('In Progress')}
            />
            <MetricCard
              label="Pending"
              value={pendingCount}
              icon={AlertCircle}
              hint="Not started yet"
              onClick={() => showFiltered('Pending')}
            />
            <MetricCard
              label="High priority"
              value={highPriorityCount}
              icon={TrendingUp}
              hint="Need attention first"
              onClick={() => {
                setPriorityFilter('High');
                setActiveSubTab('manage');
              }}
            />
          </div>

          {/* Completion rate */}
          <Card padded>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Completion rate</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {completedCount} of {totalTasksCount} tasks completed
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-3xl font-semibold text-slate-900">{completionPercentage}%</span>
                <Button size="sm" icon={CheckCircle2} onClick={() => showFiltered('Completed')}>
                  View completed
                </Button>
              </div>
            </div>
            <div className="mt-5">
              <ProgressBar percentage={completionPercentage} showLabel={false} size="md" />
            </div>
          </Card>

          {/* Recent tasks */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Recent tasks</h2>
              <Button variant="link" iconRight={ArrowRight} onClick={() => setActiveSubTab('total')}>
                View all
              </Button>
            </div>
            {tasks.length === 0 ? (
              <Card>
                <TasksEmpty canManage={canManage} onCreate={() => onCreateTask()} />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {tasks.slice(0, 6).map((task) => (
                  <TaskCard key={task.id} task={task} onOpen={() => onSelectTaskDetail(task)} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. CREATE */}
      {activeSubTab === 'create' && (
        <Card className="mx-auto max-w-xl">
          {canManage ? (
            <EmptyState
              icon={Plus}
              title="Create a new task"
              description="Link it to a project, assign a team member and set the priority and deadline."
              action={
                <Button variant="primary" icon={Plus} onClick={() => onCreateTask()}>
                  Open task form
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={AlertCircle}
              title="You can't create tasks"
              description="Only administrators and project managers can create tasks. You can still update the status of tasks assigned to you."
            />
          )}
        </Card>
      )}

      {/* 3. MANAGE */}
      {activeSubTab === 'manage' && (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks, projects or people"
                className={`${inputClass} pl-10`}
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className={selectClass}>
                <option value="ALL">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)} className={selectClass}>
                <option value="ALL">All priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10))}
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
                          onClick={() => onSelectTaskDetail(t)}
                          className="text-left font-medium text-slate-900 hover:text-indigo-700"
                        >
                          {t.title}
                        </button>
                        <div className="line-clamp-1 text-sm text-slate-500">{t.project_title}</div>
                      </td>
                      <td className={tdClass}>
                        <AssigneeCell name={t.assignee_name} />
                      </td>
                      <td className={tdClass}>
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className={`${tdClass} whitespace-nowrap`}>{formatDate(t.deadline)}</td>
                      <td className={tdClass}>
                        <select
                          value={t.status}
                          onChange={(e) => onUpdateTaskStatus(t.id, e.target.value as TaskStatus)}
                          aria-label={`Status of ${t.title}`}
                          className="rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-3 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className={`${tdClass} whitespace-nowrap text-right`}>
                        <IconButton label="View details" onClick={() => onSelectTaskDetail(t)}>
                          <ArrowRight className="h-4 w-4" />
                        </IconButton>
                        {canManage && (
                          <>
                            <IconButton label="Edit task" onClick={() => onEditTask(t)}>
                              <Edit2 className="h-4 w-4" />
                            </IconButton>
                            <IconButton label="Delete task" danger onClick={() => onDeleteTask(t)}>
                              <Trash2 className="h-4 w-4" />
                            </IconButton>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-200 px-6 py-3 text-sm text-slate-500">
            Showing {filteredTasks.length} of {totalTasksCount} tasks
          </div>
        </Card>
      )}

      {/* 4. EDIT */}
      {activeSubTab === 'edit' && (
        <Card className="overflow-hidden">
          <CardHeader
            title="Edit tasks"
            description="Choose a task to change its title, assignee, priority, deadline or status."
          />
          {tasks.length === 0 ? (
            <TasksEmpty canManage={canManage} onCreate={() => onCreateTask()} />
          ) : (
            <ul className="divide-y divide-slate-200">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between md:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{task.title}</span>
                      <StatusBadge status={task.status} />
                    </div>
                    <div className="mt-0.5 truncate text-sm text-slate-500">
                      {task.project_title} · {task.assignee_name ? cleanName(task.assignee_name) : 'Unassigned'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button size="sm" onClick={() => onSelectTaskDetail(task)}>
                      View
                    </Button>
                    {canManage && (
                      <Button size="sm" variant="primary" icon={Edit2} onClick={() => onEditTask(task)}>
                        Edit
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* 5. ALL TASKS */}
      {activeSubTab === 'total' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">All tasks</h2>
              <Badge color="brand">{totalTasksCount}</Badge>
            </div>
            <span className="hidden text-sm text-slate-500 sm:inline">Select a task to see its details</span>
          </div>
          {tasks.length === 0 ? (
            <Card>
              <TasksEmpty canManage={canManage} onCreate={() => onCreateTask()} />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {tasks.map((t) => (
                <TaskCard key={t.id} task={t} onOpen={() => onSelectTaskDetail(t)} showMeta />
              ))}
            </div>
          )}
        </section>
      )}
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

const AssigneeCell: React.FC<{ name?: string }> = ({ name }) =>
  name ? (
    <div className="flex items-center gap-2.5">
      <Avatar name={name} size="xs" />
      <span className="whitespace-nowrap text-slate-700">{cleanName(name)}</span>
    </div>
  ) : (
    <span className="text-slate-400">Unassigned</span>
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

const TasksEmpty: React.FC<{ canManage: boolean; onCreate: () => void }> = ({ canManage, onCreate }) => (
  <EmptyState
    icon={CheckSquare}
    title="No tasks yet"
    description={canManage ? 'Create a task to get your team started.' : 'Tasks assigned to you will appear here.'}
    action={
      canManage ? (
        <Button variant="primary" icon={Plus} onClick={onCreate}>
          New task
        </Button>
      ) : undefined
    }
  />
);

const TaskCard: React.FC<{ task: Task; onOpen: () => void; showMeta?: boolean }> = ({ task, onOpen, showMeta }) => (
  <Card onClick={onOpen} className="group flex flex-col p-5">
    <div className="flex items-start justify-between gap-3">
      <h3 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-indigo-700">{task.title}</h3>
      <StatusBadge status={task.status} className="shrink-0" />
    </div>
    <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">{task.description}</p>
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 pt-4 text-sm text-slate-500">
      <span className={`flex min-w-0 items-center gap-1.5 ${showMeta ? 'w-full' : 'flex-1'}`}>
        <FolderKanban className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="truncate">{task.project_title || `Project #${task.project_id}`}</span>
      </span>
      {showMeta && (
        <>
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            {formatDate(task.deadline)}
          </span>
          <PriorityBadge priority={task.priority} />
        </>
      )}
      {showMeta && task.assignee_name && (
        <span className="flex w-full items-center gap-2">
          <Avatar name={task.assignee_name} size="xs" />
          <span className="truncate text-slate-700">{cleanName(task.assignee_name)}</span>
        </span>
      )}
      {!showMeta && (
        <span className="flex shrink-0 items-center gap-1 font-semibold text-indigo-700">
          Details
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </div>
  </Card>
);
