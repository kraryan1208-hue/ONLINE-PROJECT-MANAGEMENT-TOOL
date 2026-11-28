import React, { useState } from 'react';
import { Task, Project, User } from '../types';
import {
  CheckSquare,
  Clock,
  AlertCircle,
  Calendar,
  CheckCircle2,
  FolderKanban,
  ArrowRight,
} from '../components/icons';
import {
  PageHeader,
  Card,
  MetricCard,
  Badge,
  StatusBadge,
  PriorityBadge,
  EmptyState,
  cleanName,
} from '../components/ui';
import { ProgressBar } from '../components/ProgressBar';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { TaskDetailModal } from '../components/TaskDetailModal';
import { DashboardChartsSection, PieChartItem, BarGraphItem } from '../components/DashboardCharts';
import { DashboardDataTable } from '../components/DashboardDataTable';

interface MemberDashboardViewProps {
  currentUser: User;
  tasks: Task[];
  projects: Project[];
  users?: User[];
  onUpdateStatus: (taskId: number, newStatus: 'Pending' | 'In Progress' | 'Completed') => Promise<void>;
  successMessage?: string;
  activeSection: 'dashboard' | 'tasks' | 'projects';
}

export const MemberDashboardView: React.FC<MemberDashboardViewProps> = ({
  currentUser,
  tasks,
  projects,
  users = [],
  onUpdateStatus,
  successMessage,
  activeSection,
}) => {
  const [selectedProjectDetail, setSelectedProjectDetail] = useState<Project | null>(null);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState<Task | null>(null);

  // Tasks assigned to current team member
  const myTasks = tasks.filter((t) => t.assigned_to === currentUser.id);

  const totalAssigned = myTasks.length;
  const pendingCount = myTasks.filter((t) => t.status === 'Pending').length;
  const inProgressCount = myTasks.filter((t) => t.status === 'In Progress').length;
  const completedCount = myTasks.filter((t) => t.status === 'Completed').length;
  const myCompletionRate = totalAssigned > 0 ? Math.round((completedCount / totalAssigned) * 100) : 0;

  // Projects relevant to member
  const relevantProjectIds = new Set(myTasks.map((t) => t.project_id));
  const myProjects = projects.filter((p) => relevantProjectIds.has(p.id) || true);

  // Personal chart telemetry data
  const statusData: PieChartItem[] = [
    { name: 'Completed', value: completedCount, color: '#17B26A' },
    { name: 'In Progress', value: inProgressCount, color: '#2E90FA' },
    { name: 'Pending', value: pendingCount, color: '#F79009' },
  ];

  const priorityData: PieChartItem[] = [
    { name: 'High', value: myTasks.filter((t) => t.priority === 'High').length, color: '#F04438' },
    { name: 'Medium', value: myTasks.filter((t) => t.priority === 'Medium').length, color: '#F79009' },
    { name: 'Low', value: myTasks.filter((t) => t.priority === 'Low').length, color: '#667085' },
  ];

  const barData: BarGraphItem[] = projects.map((p) => {
    const projTasks = myTasks.filter((t) => t.project_id === p.id);
    const doneTasks = projTasks.filter((t) => t.status === 'Completed').length;
    return {
      label: p.title.length > 14 ? p.title.substring(0, 12) + '...' : p.title,
      completed: doneTasks,
      pendingOrTotal: projTasks.length > 0 ? projTasks.length : p.total_tasks,
      rate: projTasks.length > 0 ? Math.round((doneTasks / projTasks.length) * 100) : p.progress_percentage,
    };
  });

  const firstName = cleanName(currentUser.name).split(' ')[0];

  return (
    <div className="space-y-8">
      {successMessage && <SuccessAlert message={successMessage} />}

      {/* DASHBOARD OR TASKS SECTION */}
      {(activeSection === 'dashboard' || activeSection === 'tasks') && (
        <div className="space-y-8">
          <PageHeader
            title={`Welcome back, ${firstName}`}
            description="Here's an overview of the tasks assigned to you."
            actions={
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2 shadow-xs">
                <span className="text-sm font-medium text-slate-600">Completion</span>
                <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-indigo-600" style={{ width: `${myCompletionRate}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900">{myCompletionRate}%</span>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Assigned tasks" value={totalAssigned} icon={CheckSquare} hint="Across all projects" />
            <MetricCard label="Pending" value={pendingCount} icon={AlertCircle} hint="Not started yet" />
            <MetricCard label="In progress" value={inProgressCount} icon={Clock} hint="Currently being worked on" />
            <MetricCard
              label="Completed"
              value={completedCount}
              icon={CheckCircle2}
              hint={`${myCompletionRate}% of your tasks`}
            />
          </div>

          <DashboardChartsSection
            statusData={statusData}
            priorityData={priorityData}
            barData={barData}
            completionRate={myCompletionRate}
            totalTasks={totalAssigned}
            completedTasks={completedCount}
          />

          <DashboardDataTable
            tasks={myTasks}
            projects={projects}
            users={users}
            onSelectTask={(task) => setSelectedTaskDetail(task)}
            onSelectProject={(project) => setSelectedProjectDetail(project)}
            onUpdateTaskStatus={onUpdateStatus}
          />

          {/* Task cards with quick status changes */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Quick update</h2>
                <p className="mt-1 text-sm text-slate-600">Change the status of your tasks in one click.</p>
              </div>
              <Badge color="gray">{myTasks.length} tasks</Badge>
            </div>

            {myTasks.length === 0 ? (
              <Card>
                <EmptyState
                  icon={CheckSquare}
                  title="No tasks assigned"
                  description="When a project manager assigns you a task, it will appear here."
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {myTasks.map((task) => (
                  <Card key={task.id} className="flex flex-col">
                    <div className="flex-1 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskDetail(task)}
                          className="min-w-0 text-left"
                        >
                          <h3 className="text-base font-semibold text-slate-900 hover:text-indigo-700">
                            {task.title}
                          </h3>
                        </button>
                        <StatusBadge status={task.status} className="shrink-0" />
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{task.description}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <FolderKanban className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate">{task.project_title}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                          {formatDate(task.deadline)}
                        </span>
                        <PriorityBadge priority={task.priority} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
                      <span className="text-sm font-medium text-slate-600">Status</span>
                      <StatusSegmented
                        value={task.status}
                        onChange={(st) => onUpdateStatus(task.id, st)}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MY PROJECTS SECTION */}
      {activeSection === 'projects' && (
        <div className="space-y-8">
          <PageHeader title="My projects" description="Projects you contribute to, with progress and deadlines." />

          {myProjects.length === 0 ? (
            <Card>
              <EmptyState icon={FolderKanban} title="No projects yet" description="Projects you are part of will appear here." />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myProjects.map((p) => (
                <Card key={p.id} onClick={() => setSelectedProjectDetail(p)} className="group flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-700">{p.title}</h3>
                    <StatusBadge status={p.status} className="shrink-0" />
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">{p.description}</p>
                  <div className="mt-5">
                    <ProgressBar
                      percentage={p.progress_percentage}
                      completedTasks={p.completed_tasks}
                      totalTasks={p.total_tasks}
                      size="sm"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      Due {formatDate(p.end_date)}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-indigo-700">
                      View details
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Project Details Modal */}
      <ProjectDetailModal
        isOpen={selectedProjectDetail !== null}
        project={selectedProjectDetail}
        tasks={tasks}
        users={users}
        onClose={() => setSelectedProjectDetail(null)}
      />

      {/* Task Details Modal */}
      <TaskDetailModal
        isOpen={selectedTaskDetail !== null}
        task={selectedTaskDetail}
        onClose={() => setSelectedTaskDetail(null)}
        project={projects.find((p) => p.id === selectedTaskDetail?.project_id)}
        assignee={users.find((u) => u.id === selectedTaskDetail?.assigned_to) || currentUser}
        onUpdateStatus={(id, st) => onUpdateStatus(id, st)}
        canEdit={false}
      />
    </div>
  );
};

/* ---------- Local helpers ---------- */

type TaskStatusValue = 'Pending' | 'In Progress' | 'Completed';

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

/** Untitled UI button group for switching a task's status. */
const StatusSegmented: React.FC<{ value: string; onChange: (s: TaskStatusValue) => void }> = ({ value, onChange }) => (
  <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 shadow-xs" role="group" aria-label="Task status">
    {(['Pending', 'In Progress', 'Completed'] as TaskStatusValue[]).map((st, i) => {
      const active = value === st;
      return (
        <button
          key={st}
          type="button"
          disabled={active}
          aria-pressed={active}
          onClick={() => onChange(st)}
          className={`px-3 py-1.5 text-sm font-semibold transition-colors ${i > 0 ? 'border-l border-slate-300' : ''} ${
            active ? 'cursor-default bg-slate-50 text-slate-800' : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800'
          }`}
        >
          {active && <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${dotFor(st)}`} />}
          {st}
        </button>
      );
    })}
  </div>
);

const dotFor = (st: string) =>
  st === 'Completed' ? 'bg-emerald-500' : st === 'In Progress' ? 'bg-blue-500' : 'bg-amber-500';
