import React from 'react';
import { Project, Task, User } from '../types';
import { FolderKanban, Calendar, CheckSquare } from './icons';
import { ProgressBar } from './ProgressBar';
import { ModalShell, ModalBody, ModalFooter } from './Modals';
import { Avatar, Badge, Button, EmptyState, StatusBadge, PriorityBadge, cleanName } from './ui';

interface ProjectDetailModalProps {
  isOpen: boolean;
  project: Project | null;
  tasks: Task[];
  users?: User[];
  onClose: () => void;
  onEdit?: (project: Project) => void;
  onSelectTask?: (task: Task) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  isOpen,
  project,
  tasks,
  users = [],
  onClose,
  onEdit,
  onSelectTask,
}) => {
  if (!isOpen || !project) return null;

  const projectTasks = tasks.filter((t) => t.project_id === project.id);
  const completedCount = projectTasks.filter((t) => t.status === 'Completed').length;
  const inProgressCount = projectTasks.filter((t) => t.status === 'In Progress').length;
  const pendingCount = projectTasks.filter((t) => t.status === 'Pending').length;
  const totalTasks = projectTasks.length;

  const calculatedPercentage =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  // Project Manager details
  const managerUser = users.find((u) => u.id === project.manager_id);
  const managerName = project.manager_name || managerUser?.name || 'Unassigned';
  const managerEmail = project.manager_email || managerUser?.email || '';

  // Unique assignees working on this project (team members + any other assigned staff)
  const assigneeIds = Array.from(new Set(projectTasks.map((t) => t.assigned_to).filter((id) => Boolean(id) && id > 0)));
  
  // Build detailed roster of people working on this project
  const projectContributors = assigneeIds.map((userId) => {
    const user = users.find((u) => u.id === userId);
    const userTasks = projectTasks.filter((t) => t.assigned_to === userId);
    const userCompleted = userTasks.filter((t) => t.status === 'Completed').length;
    const userInProgress = userTasks.filter((t) => t.status === 'In Progress').length;
    const userPending = userTasks.filter((t) => t.status === 'Pending').length;
    const userProgress = userTasks.length > 0 ? Math.round((userCompleted / userTasks.length) * 100) : 0;
    
    // Fallback info from tasks if user is not in users list
    const fallbackName = userTasks[0]?.assignee_name || `Member #${userId}`;
    const fallbackEmail = userTasks[0]?.assignee_email || '';
    const role = user?.role || 'TEAM_MEMBER';

    return {
      id: userId,
      name: user?.name || fallbackName,
      email: user?.email || fallbackEmail,
      role,
      tasks: userTasks,
      totalTasks: userTasks.length,
      completedTasks: userCompleted,
      inProgressTasks: userInProgress,
      pendingTasks: userPending,
      progressPercentage: userProgress,
    };
  });

  const roleLabel = (role: string) =>
    role === 'ADMIN' ? 'Administrator' : role === 'PROJECT_MANAGER' ? 'Project manager' : 'Team member';

  return (
    <ModalShell
      onClose={onClose}
      icon={FolderKanban}
      size="lg"
      title={project.title}
      meta={
        <>
          <span className="text-sm text-slate-500">Project #{project.id}</span>
          <StatusBadge status={project.status} />
        </>
      }
    >
      <ModalBody className="space-y-6">
        <p className="text-sm whitespace-pre-line text-slate-600">{project.description || 'No description provided.'}</p>

        {/* Progress */}
        <div className="rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-slate-700">Overall progress</span>
            <span className="text-2xl font-semibold text-slate-900">{calculatedPercentage}%</span>
          </div>
          <ProgressBar percentage={calculatedPercentage} showLabel={false} size="md" className="mt-3" />
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {completedCount} completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {inProgressCount} in progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {pendingCount} pending
            </span>
          </div>
          <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
            Calculated as completed ÷ total tasks × 100 = ({completedCount} / {totalTasks}) × 100
          </p>
        </div>

        {/* Key facts */}
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-slate-500">Project manager</dt>
            <dd className="mt-2 flex items-center gap-3">
              <Avatar name={managerName} size="sm" />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-900">{cleanName(managerName)}</div>
                <div className="truncate text-sm text-slate-500">{managerEmail || 'No email on record'}</div>
              </div>
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Timeline</dt>
            <dd className="mt-2 flex items-center gap-2 text-sm text-slate-900">
              <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
              <span>
                {project.start_date || 'N/A'} – {project.end_date || 'No deadline'}
              </span>
            </dd>
          </div>
        </dl>

        {/* People */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900">
            Team <span className="font-normal text-slate-500">({projectContributors.length + (project.manager_id ? 1 : 0)})</span>
          </h3>
          <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
            <li className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={managerName} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900">{cleanName(managerName)}</div>
                  <div className="truncate text-sm text-slate-500">Oversees {totalTasks} tasks</div>
                </div>
              </div>
              <Badge color="brand">Project manager</Badge>
            </li>

            {projectContributors.length === 0 ? (
              <li className="px-4 py-4 text-center text-sm text-slate-500">No one is assigned to tasks in this project yet.</li>
            ) : (
              projectContributors.map((contributor) => (
                <li key={contributor.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={contributor.name} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">{cleanName(contributor.name)}</span>
                        <Badge color="gray">{roleLabel(contributor.role)}</Badge>
                      </div>
                      <div className="truncate text-sm text-slate-500">
                        {contributor.completedTasks} of {contributor.totalTasks} tasks done
                        {contributor.inProgressTasks > 0 && ` · ${contributor.inProgressTasks} in progress`}
                      </div>
                    </div>
                  </div>
                  <div className="flex w-full items-center gap-3 sm:w-40">
                    <ProgressBar percentage={contributor.progressPercentage} showLabel={false} size="sm" />
                    <span className="w-10 shrink-0 text-right text-sm font-medium text-slate-700">
                      {contributor.progressPercentage}%
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Tasks */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900">
            Tasks <span className="font-normal text-slate-500">({projectTasks.length})</span>
          </h3>
          {projectTasks.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300">
              <EmptyState icon={CheckSquare} title="No tasks yet" description="Tasks created for this project will appear here." />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {projectTasks.map((task) => (
                <li
                  key={task.id}
                  onClick={() => onSelectTask && onSelectTask(task)}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    onSelectTask ? 'cursor-pointer transition-colors hover:bg-slate-50' : ''
                  }`}
                  title={onSelectTask ? 'View task details' : undefined}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{task.title}</div>
                    <div className="truncate text-sm text-slate-500">
                      {task.assignee_name ? cleanName(task.assignee_name) : 'Unassigned'} · Due {task.deadline}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden sm:block">
                      <PriorityBadge priority={task.priority} />
                    </span>
                    <StatusBadge status={task.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </ModalBody>

      <ModalFooter bordered>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {onEdit && (
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onEdit(project);
              }}
            >
              Edit project
            </Button>
          )}
        </div>
      </ModalFooter>
    </ModalShell>
  );
};
