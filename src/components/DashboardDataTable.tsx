import React, { useState } from 'react';
import { Task, Project, User } from '../types';
import { Search, ChevronRight, CheckSquare, FolderKanban } from './icons';
import {
  Card,
  Badge,
  StatusBadge,
  PriorityBadge,
  Avatar,
  cleanName,
  Tabs,
  EmptyState,
  inputClass,
  thClass,
  tdClass,
  theadClass,
} from './ui';

interface DashboardDataTableProps {
  tasks: Task[];
  projects: Project[];
  users: User[];
  onSelectTask: (task: Task) => void;
  onSelectProject: (project: Project) => void;
  onUpdateTaskStatus?: (taskId: number, newStatus: 'Pending' | 'In Progress' | 'Completed') => Promise<void>;
}

const formatDate = (d?: string) => {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export const DashboardDataTable: React.FC<DashboardDataTableProps> = ({
  tasks,
  projects,
  users,
  onSelectTask,
  onSelectProject,
  onUpdateTaskStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'tasks' | 'projects'>('tasks');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Completed' | 'In Progress' | 'Pending'>('ALL');

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.assignee_name && t.assignee_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.project_title && t.project_title.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredProjects = projects.filter((p) => {
    return (
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.manager_name && p.manager_name.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  const shownCount = activeTab === 'tasks' ? Math.min(filteredTasks.length, 7) : filteredProjects.length;
  const totalCount = activeTab === 'tasks' ? tasks.length : projects.length;

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 md:flex-row md:items-start md:justify-between md:px-6">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{activeTab === 'tasks' ? 'Tasks' : 'Projects'}</h2>
            <Badge color="brand">
              {activeTab === 'tasks' ? `${filteredTasks.length} tasks` : `${filteredProjects.length} projects`}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">Select a row to see full details.</p>
        </div>
        <Tabs
          tabs={[
            { id: 'tasks', label: 'Tasks', count: tasks.length },
            { id: 'projects', label: 'Projects', count: projects.length },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 border-b border-slate-200 px-5 py-3 sm:flex-row sm:items-center md:px-6">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'tasks' ? 'Search tasks, people, projects' : 'Search projects'}
            className={`${inputClass} py-2 pl-10`}
          />
        </div>

        {activeTab === 'tasks' && (
          <Tabs
            tabs={(['ALL', 'Pending', 'In Progress', 'Completed'] as const).map((st) => ({
              id: st,
              label: st === 'ALL' ? 'All' : st,
            }))}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        )}
      </div>

      {/* Tasks table */}
      {activeTab === 'tasks' &&
        (filteredTasks.length === 0 ? (
          <EmptyState icon={CheckSquare} title="No tasks found" description="Try a different search or status filter." />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[880px]">
              <thead className={theadClass}>
                <tr>
                  <th className={thClass}>Task</th>
                  <th className={thClass}>Assignee</th>
                  <th className={thClass}>Priority</th>
                  <th className={thClass}>Due date</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTasks.slice(0, 7).map((task) => (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className={`${tdClass} min-w-[240px] max-w-[340px]`}>
                      <div className="font-medium text-slate-900">{task.title}</div>
                      <div className="truncate text-slate-500">{task.project_title || 'General'}</div>
                    </td>
                    <td className={tdClass}>
                      {task.assignee_name ? (
                        <div className="flex items-center gap-3">
                          <Avatar name={task.assignee_name} size="sm" />
                          <span className="whitespace-nowrap text-slate-900">{cleanName(task.assignee_name)}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">Unassigned</span>
                      )}
                    </td>
                    <td className={tdClass}>
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td className={`${tdClass} whitespace-nowrap`}>{formatDate(task.deadline)}</td>
                    <td className={tdClass}>
                      <StatusBadge status={task.status} />
                    </td>
                    <td className={`${tdClass} text-right`} onClick={(e) => e.stopPropagation()}>
                      {onUpdateTaskStatus ? (
                        <select
                          value={task.status}
                          onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as any)}
                          aria-label={`Change status of ${task.title}`}
                          className="cursor-pointer rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-3 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                        >
                          View
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {/* Projects table */}
      {activeTab === 'projects' &&
        (filteredProjects.length === 0 ? (
          <EmptyState icon={FolderKanban} title="No projects found" description="Try a different search term." />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className={theadClass}>
                <tr>
                  <th className={thClass}>Project</th>
                  <th className={thClass}>Manager</th>
                  <th className={thClass}>Due date</th>
                  <th className={thClass}>Progress</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredProjects.map((proj) => (
                  <tr
                    key={proj.id}
                    onClick={() => onSelectProject(proj)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className={`${tdClass} min-w-[220px] max-w-[320px]`}>
                      <div className="font-medium text-slate-900">{proj.title}</div>
                    </td>
                    <td className={tdClass}>
                      {proj.manager_name ? (
                        <div className="flex items-center gap-3">
                          <Avatar name={proj.manager_name} size="sm" />
                          <span className="whitespace-nowrap text-slate-900">{cleanName(proj.manager_name)}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">Unassigned</span>
                      )}
                    </td>
                    <td className={`${tdClass} whitespace-nowrap`}>{proj.end_date ? formatDate(proj.end_date) : 'Ongoing'}</td>
                    <td className={tdClass}>
                      <div className="flex min-w-[160px] items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${proj.progress_percentage}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-medium text-slate-700">{proj.progress_percentage}%</span>
                      </div>
                    </td>
                    <td className={tdClass}>
                      <StatusBadge status={proj.status} />
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProject(proj);
                        }}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                      >
                        View team
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {/* Footer */}
      <div className="border-t border-slate-200 px-5 py-3 text-sm text-slate-600 md:px-6">
        Showing {shownCount} of {totalCount} {activeTab}
      </div>
    </Card>
  );
};
