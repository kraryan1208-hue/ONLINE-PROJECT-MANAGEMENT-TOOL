import React, { useState } from 'react';
import { Project, Task, User, MemberWorkload } from '../types';
import { FolderKanban, Users, TrendingUp, Search, CheckSquare } from '../components/icons';
import { MetricDetailModal, MetricDetailType } from '../components/MetricDetailModal';
import {
  PageHeader,
  Card,
  MetricCard,
  Badge,
  StatusBadge,
  Avatar,
  Tabs,
  EmptyState,
  inputClass,
  cleanName,
} from '../components/ui';

interface ProjectAllocationsViewProps {
  projects: Project[];
  tasks: Task[];
  users: User[];
  membersWorkload?: MemberWorkload[];
  onSelectProject: (project: Project) => void;
  onSelectTask: (task: Task) => void;
  onSelectMember?: (member: User) => void;
}

export const ProjectAllocationsView: React.FC<ProjectAllocationsViewProps> = ({
  projects,
  tasks,
  users,
  membersWorkload = [],
  onSelectProject,
  onSelectTask,
  onSelectMember,
}) => {
  const [viewMode, setViewMode] = useState<'by_project' | 'by_member'>('by_project');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | string>('ALL');
  const [activeMetricDetail, setActiveMetricDetail] = useState<MetricDetailType | null>(null);

  // Filter projects
  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.manager_name && p.manager_name.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate team members for each project
  const getProjectAllocations = (projectId: number) => {
    const projTasks = tasks.filter((t) => t.project_id === projectId);
    const assignedUserIds = Array.from(
      new Set(projTasks.map((t) => t.assigned_to).filter((id) => id > 0))
    );

    const membersOnProject = assignedUserIds.map((userId) => {
      const user = users.find((u) => u.id === userId);
      const userTasks = projTasks.filter((t) => t.assigned_to === userId);
      const completed = userTasks.filter((t) => t.status === 'Completed').length;
      const total = userTasks.length;
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        user: user || { id: userId, name: `User #${userId}`, email: '', role: 'TEAM_MEMBER' as const },
        tasks: userTasks,
        completedTasks: completed,
        totalTasks: total,
        progressPercentage: progress,
      };
    });

    return {
      tasks: projTasks,
      members: membersOnProject,
    };
  };

  // Get project allocations per team member
  const teamMembers = users.filter((u) => u.role === 'TEAM_MEMBER' || u.role === 'PROJECT_MANAGER');
  const filteredMembers = teamMembers.filter((m) => {
    return (
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const getMemberProjects = (userId: number) => {
    const userTasks = tasks.filter((t) => t.assigned_to === userId);
    const projIds = Array.from(new Set(userTasks.map((t) => t.project_id)));

    const projectsList = projIds.map((pId) => {
      const project = projects.find((p) => p.id === pId);
      const tasksInProj = userTasks.filter((t) => t.project_id === pId);
      const completed = tasksInProj.filter((t) => t.status === 'Completed').length;
      const total = tasksInProj.length;
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        project: project || {
          id: pId,
          title: `Project #${pId}`,
          description: '',
          start_date: '',
          end_date: '',
          status: 'In Progress' as const,
          manager_id: 0,
          total_tasks: total,
          completed_tasks: completed,
          in_progress_tasks: 0,
          pending_tasks: 0,
          progress_percentage: progress,
        },
        tasks: tasksInProj,
        completedTasks: completed,
        totalTasks: total,
        progressPercentage: progress,
      };
    });

    const totalAssigned = userTasks.length;
    const totalCompleted = userTasks.filter((t) => t.status === 'Completed').length;
    const overallRate = totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 100) : 0;

    return {
      totalTasks: totalAssigned,
      completedTasks: totalCompleted,
      overallProgress: overallRate,
      projects: projectsList,
      tasks: userTasks,
    };
  };

  // Overall Statistics
  const totalAllocatedTasks = tasks.filter((t) => t.assigned_to > 0).length;
  const activeWorkingMembers = new Set(tasks.map((t) => t.assigned_to).filter((id) => id > 0)).size;
  const overallCompletedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overallPercent = tasks.length > 0 ? Math.round((overallCompletedTasks / tasks.length) * 100) : 0;

  const ROLE_LABEL: Record<string, string> = {
    ADMIN: 'Administrator',
    PROJECT_MANAGER: 'Project manager',
    TEAM_MEMBER: 'Team member',
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Workload"
        description="See who is working on which project and how far along each person is."
        actions={
          <Tabs
            value={viewMode}
            onChange={(v) => setViewMode(v)}
            tabs={[
              { id: 'by_project', label: 'By project', count: projects.length },
              { id: 'by_member', label: 'By member', count: teamMembers.length },
            ]}
          />
        }
      />

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Projects"
          value={projects.length}
          icon={FolderKanban}
          hint="Being tracked"
          onClick={() => setActiveMetricDetail('total_projects')}
        />
        <MetricCard
          label="Active assignees"
          value={activeWorkingMembers}
          icon={Users}
          hint="People with assigned tasks"
          onClick={() => setActiveMetricDetail('active_assignees')}
        />
        <MetricCard
          label="Tasks"
          value={tasks.length}
          icon={CheckSquare}
          hint={`${totalAllocatedTasks} assigned · ${tasks.length - totalAllocatedTasks} unassigned`}
          onClick={() => setActiveMetricDetail('total_tasks')}
        />
        <MetricCard
          label="Overall progress"
          value={`${overallPercent}%`}
          icon={TrendingUp}
          hint={<Progress value={overallPercent} className="mt-2" />}
          onClick={() => setActiveMetricDetail('overall_progress')}
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={viewMode === 'by_project' ? 'Search projects or managers' : 'Search members'}
            className={`${inputClass} pl-10`}
          />
        </div>

        {viewMode === 'by_project' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${inputClass} sm:w-48`}
            aria-label="Filter by status"
          >
            <option value="ALL">All statuses</option>
            <option value="In Progress">In progress</option>
            <option value="Completed">Completed</option>
            <option value="Planning">Planning</option>
            <option value="On Hold">On hold</option>
          </select>
        )}
      </div>

      {/* BY PROJECT */}
      {viewMode === 'by_project' && (
        <div className="space-y-6">
          {filteredProjects.length === 0 ? (
            <Card>
              <EmptyState icon={FolderKanban} title="No projects found" description="Try a different search or status filter." />
            </Card>
          ) : (
            filteredProjects.map((project) => {
              const allocation = getProjectAllocations(project.id);

              return (
                <Card key={project.id} className="overflow-hidden">
                  {/* Header */}
                  <div className="flex flex-col gap-4 px-5 pt-5 md:flex-row md:items-start md:justify-between md:px-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project)}
                          className="text-left text-lg font-semibold text-slate-900 hover:text-indigo-700"
                        >
                          {project.title}
                        </button>
                        <StatusBadge status={project.status} />
                      </div>
                      {project.description && (
                        <p className="mt-1 line-clamp-2 max-w-3xl text-sm text-slate-600">{project.description}</p>
                      )}
                    </div>
                    <dl className="flex shrink-0 flex-wrap gap-x-6 gap-y-2 text-sm">
                      <div>
                        <dt className="text-slate-500">Manager</dt>
                        <dd className="font-medium text-slate-700">
                          {project.manager_name ? cleanName(project.manager_name) : 'Unassigned'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Timeline</dt>
                        <dd className="font-medium text-slate-700">
                          {project.start_date} – {project.end_date}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Progress */}
                  <div className="px-5 pt-5 md:px-6">
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">
                        {project.completed_tasks} of {project.total_tasks} tasks completed
                      </span>
                      <span className="text-slate-500">
                        {project.in_progress_tasks} in progress · {project.pending_tasks} pending
                      </span>
                    </div>
                    <Progress value={project.progress_percentage} showLabel />
                  </div>

                  {/* Members */}
                  <div className="mt-5 border-t border-slate-200 bg-slate-50/60 px-5 py-5 md:px-6">
                    <h4 className="mb-3 text-sm font-semibold text-slate-700">
                      Team members <span className="font-normal text-slate-500">({allocation.members.length})</span>
                    </h4>

                    {allocation.members.length === 0 ? (
                      <p className="text-sm text-slate-500">No one is assigned to tasks in this project yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {allocation.members.map((alloc) => (
                          <div key={alloc.user.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                            <button
                              type="button"
                              onClick={() => onSelectMember && onSelectMember(alloc.user)}
                              className="flex w-full min-w-0 items-center gap-3 text-left"
                            >
                              <Avatar name={alloc.user.name} size="md" />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-slate-900">
                                  {cleanName(alloc.user.name)}
                                </div>
                                <div className="truncate text-sm text-slate-500">{alloc.user.email}</div>
                              </div>
                            </button>

                            <div className="mt-4">
                              <div className="mb-1.5 text-sm text-slate-600">
                                {alloc.completedTasks} of {alloc.totalTasks} tasks done
                              </div>
                              <Progress value={alloc.progressPercentage} showLabel />
                            </div>

                            <ul className="mt-4 space-y-1 border-t border-slate-200 pt-3">
                              {alloc.tasks.map((t) => (
                                <TaskRow key={t.id} task={t} onClick={() => onSelectTask(t)} />
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* BY MEMBER */}
      {viewMode === 'by_member' && (
        <div className="space-y-6">
          {filteredMembers.length === 0 ? (
            <Card>
              <EmptyState icon={Users} title="No members found" description="Try a different search." />
            </Card>
          ) : (
            filteredMembers.map((member) => {
              const memData = getMemberProjects(member.id);

              return (
                <Card key={member.id} className="overflow-hidden">
                  <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={member.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-slate-900">{cleanName(member.name)}</h3>
                          <Badge color="gray">{ROLE_LABEL[member.role] ?? member.role}</Badge>
                        </div>
                        <div className="truncate text-sm text-slate-500">{member.email}</div>
                      </div>
                    </div>

                    <dl className="flex shrink-0 gap-6 text-sm">
                      <div>
                        <dt className="text-slate-500">Projects</dt>
                        <dd className="font-semibold text-slate-900">{memData.projects.length}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Tasks done</dt>
                        <dd className="font-semibold text-slate-900">
                          {memData.completedTasks} / {memData.totalTasks}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Completion</dt>
                        <dd className="font-semibold text-slate-900">{memData.overallProgress}%</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-5 md:px-6">
                    {memData.projects.length === 0 ? (
                      <p className="text-sm text-slate-500">No project tasks are assigned to this member.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {memData.projects.map((item) => (
                          <div key={item.project.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                            <button
                              type="button"
                              onClick={() => onSelectProject(item.project)}
                              className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-700"
                            >
                              {item.project.title}
                            </button>
                            <div className="mt-1 mb-3 text-sm text-slate-600">
                              {item.completedTasks} of {item.totalTasks} tasks done
                            </div>
                            <Progress value={item.progressPercentage} showLabel />

                            <ul className="mt-4 space-y-1 border-t border-slate-200 pt-3">
                              {item.tasks.map((task) => (
                                <TaskRow key={task.id} task={task} onClick={() => onSelectTask(task)} />
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      <MetricDetailModal
        isOpen={activeMetricDetail !== null}
        type={activeMetricDetail}
        onClose={() => setActiveMetricDetail(null)}
        users={users}
        projects={projects}
        tasks={tasks}
        onSelectProject={onSelectProject}
        onSelectTask={onSelectTask}
      />
    </div>
  );
};

/* ---------- Local helpers ---------- */

const Progress: React.FC<{ value: number; showLabel?: boolean; className?: string }> = ({
  value,
  showLabel = false,
  className = '',
}) => {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && <span className="w-10 text-right text-sm font-medium text-slate-700">{pct}%</span>}
    </div>
  );
};

const TaskRow: React.FC<{ task: Task; onClick: () => void }> = ({ task, onClick }) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
      title="View task details"
    >
      <span className="truncate text-sm text-slate-700">{task.title}</span>
      <StatusBadge status={task.status} />
    </button>
  </li>
);
