import React from 'react';
import { Task, Project, User } from '../types';
import { CheckSquare, FolderKanban, Calendar, Clock, Edit2, Trash2, Check } from './icons';
import { ModalShell, ModalBody, ModalFooter } from './Modals';
import { Avatar, Badge, Button, PriorityBadge, StatusBadge, cleanName } from './ui';

interface TaskDetailModalProps {
  isOpen: boolean;
  task: Task | null;
  onClose: () => void;
  project?: Project;
  assignee?: User;
  onEditTask?: (task: Task) => void;
  onDeleteTask?: (taskId: number) => void;
  onUpdateStatus?: (taskId: number, newStatus: 'Pending' | 'In Progress' | 'Completed') => void;
  canEdit?: boolean;
}

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-4">
    <dt className="text-sm font-medium text-slate-500">{label}</dt>
    <dd className="min-w-0 text-sm text-slate-900">{children}</dd>
  </div>
);

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  isOpen,
  task,
  onClose,
  project,
  assignee,
  onEditTask,
  onDeleteTask,
  onUpdateStatus,
  canEdit = true,
}) => {
  if (!isOpen || !task) return null;

  // Deadline calculation
  const deadlineDate = new Date(task.deadline);
  const now = new Date();
  const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays < 0 && task.status !== 'Completed';

  const assigneeName = task.assignee_name || (assignee ? assignee.name : '');
  const assigneeEmail = task.assignee_email || (assignee ? assignee.email : '');
  const projectTitle = task.project_title || (project ? project.title : `Project #${task.project_id}`);

  return (
    <ModalShell
      onClose={onClose}
      icon={CheckSquare}
      size="lg"
      title={task.title}
      meta={
        <>
          <span className="text-sm text-slate-500">Task #{task.id}</span>
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {isOverdue && <Badge color="error">Overdue</Badge>}
        </>
      }
    >
      <ModalBody className="space-y-6">
        {/* Description */}
        <p className="text-sm whitespace-pre-line text-slate-600">{task.description}</p>

        {/* Status switcher */}
        {onUpdateStatus && (
          <div>
            <div className="mb-2 text-sm font-medium text-slate-700">Status</div>
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-300 shadow-xs">
              {(['Pending', 'In Progress', 'Completed'] as const).map((st, i) => {
                const active = task.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateStatus(task.id, st)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                      i > 0 ? 'border-l border-slate-300' : ''
                    } ${active ? 'bg-slate-50 text-slate-800' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  >
                    {active && <Check className="h-4 w-4 text-indigo-600" />}
                    {st}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Details */}
        <dl className="divide-y divide-slate-200 border-y border-slate-200">
          <DetailRow label="Project">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="font-medium">{projectTitle}</span>
            </div>
            {project && (
              <div className="mt-1 text-sm text-slate-500">
                {project.start_date} – {project.end_date} · {project.status} · {project.progress_percentage}% complete
              </div>
            )}
          </DetailRow>

          <DetailRow label="Assignee">
            {assigneeName ? (
              <div className="flex items-center gap-3">
                <Avatar name={assigneeName} size="sm" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{cleanName(assigneeName)}</div>
                  {assigneeEmail && <div className="truncate text-sm text-slate-500">{assigneeEmail}</div>}
                </div>
              </div>
            ) : (
              <span className="text-slate-500">Unassigned</span>
            )}
          </DetailRow>

          <DetailRow label="Due date">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="font-medium">{task.deadline}</span>
              <span className="text-sm">
                {task.status === 'Completed' ? (
                  <span className="text-emerald-700">· Completed</span>
                ) : isOverdue ? (
                  <span className="text-rose-700">· Overdue by {Math.abs(diffDays)} days</span>
                ) : (
                  <span className="text-slate-500">· {diffDays} days left</span>
                )}
              </span>
            </div>
          </DetailRow>

          <DetailRow label="Created">
            <span className="text-slate-600">{task.created_at || '—'}</span>
          </DetailRow>

          <DetailRow label="Last updated">
            <div className="flex items-center gap-2 text-slate-600">
              <Clock className="h-4 w-4 shrink-0 text-slate-400" />
              {task.updated_at || task.created_at || '—'}
            </div>
          </DetailRow>
        </dl>
      </ModalBody>

      <ModalFooter bordered>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            {canEdit && onDeleteTask && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDeleteTask(task.id);
                }}
                className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-800"
              >
                <Trash2 className="h-5 w-5" />
                Delete
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex">
            <Button variant="secondary" onClick={onClose} className={canEdit && onEditTask ? '' : 'col-span-2'}>
              Close
            </Button>
            {canEdit && onEditTask && (
              <Button
                variant="primary"
                icon={Edit2}
                onClick={() => {
                  onClose();
                  onEditTask(task);
                }}
              >
                Edit task
              </Button>
            )}
          </div>
        </div>
      </ModalFooter>
    </ModalShell>
  );
};
