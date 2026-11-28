import React, { useState } from 'react';
import { Project, ReportSummary, PieChartSlice, Task, User } from '../types';
import { DoughnutChart } from '../components/DoughnutChart';
import { MetricDetailModal, MetricDetailType } from '../components/MetricDetailModal';
import { FolderKanban, CheckSquare, CheckCircle2, TrendingUp, BarChart3 } from '../components/icons';
import {
  PageHeader,
  Card,
  CardHeader,
  MetricCard,
  StatusBadge,
  EmptyState,
  thClass,
  tdClass,
  theadClass,
} from '../components/ui';

interface ReportsViewProps {
  projects: Project[];
  summary: ReportSummary;
  pieData: PieChartSlice[];
  tasks?: Task[];
  users?: User[];
  onSelectProject?: (project: Project) => void;
  onSelectTask?: (task: Task) => void;
}

const numTh = 'px-3 py-3 text-center text-xs font-medium whitespace-nowrap text-slate-500';
const numTd = 'px-3 py-4 text-center text-sm text-slate-600';

/** Slim Untitled-style progress bar with a percentage label. */
const InlineProgress: React.FC<{ value: number }> = ({ value }) => {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 min-w-[80px] flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-10 text-right text-sm font-medium text-slate-700">{pct}%</span>
    </div>
  );
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  projects,
  summary,
  pieData,
  tasks = [],
  users = [],
  onSelectProject,
  onSelectTask,
}) => {
  const [activeMetricDetail, setActiveMetricDetail] = useState<MetricDetailType | null>(null);

  return (
    <div className="space-y-8">
      <PageHeader title="Reports" description="Progress across all projects, calculated from live task status." />

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total projects"
          value={summary.totalProjects}
          icon={FolderKanban}
          hint={`${summary.activeProjects} in progress · ${summary.completedProjects} completed`}
          onClick={() => setActiveMetricDetail('total_projects')}
        />
        <MetricCard
          label="Total tasks"
          value={summary.totalTasks}
          icon={CheckSquare}
          hint={`${summary.inProgressTasks} in progress · ${summary.pendingTasks} pending`}
          onClick={() => setActiveMetricDetail('total_tasks')}
        />
        <MetricCard
          label="Completed tasks"
          value={summary.completedTasks}
          icon={CheckCircle2}
          hint={`of ${summary.totalTasks} tasks`}
          onClick={() => setActiveMetricDetail('completed_tasks')}
        />
        <MetricCard
          label="Overall completion"
          value={`${summary.overallProgressPercentage}%`}
          icon={TrendingUp}
          hint={
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${summary.overallProgressPercentage}%` }}
              />
            </div>
          }
          onClick={() => setActiveMetricDetail('overall_progress')}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {/* Status breakdown */}
        <Card className="flex flex-col">
          <CardHeader title="Task status" description="Share of tasks by current status." />
          <div className="flex items-center justify-center p-6">
            <DoughnutChart data={pieData} size={220} strokeWidth={28} />
          </div>
        </Card>

        {/* Project progress table */}
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader
            title="Project progress"
            description="Select a project to see its details and tasks."
            badge={
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 ring-inset">
                {projects.length} projects
              </span>
            }
          />

          {projects.length === 0 ? (
            <EmptyState icon={BarChart3} title="No projects yet" description="Create a project to start tracking progress." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Project</th>
                    <th className={numTh}>Tasks</th>
                    <th className={numTh}>Done</th>
                    <th className={numTh}>In progress</th>
                    <th className={numTh}>Pending</th>
                    <th className="w-44 py-3 pr-6 pl-3 text-left text-xs font-medium whitespace-nowrap text-slate-500">Completion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {projects.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => onSelectProject && onSelectProject(p)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className={tdClass}>
                        <div className="min-w-[180px] font-medium text-slate-900">{p.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                          <span className="whitespace-nowrap">
                            {p.start_date} – {p.end_date}
                          </span>
                          <StatusBadge status={p.status} />
                        </div>
                      </td>
                      <td className={numTd}>{p.total_tasks}</td>
                      <td className={numTd}>{p.completed_tasks}</td>
                      <td className={numTd}>{p.in_progress_tasks}</td>
                      <td className={numTd}>{p.pending_tasks}</td>
                      <td className="py-4 pr-6 pl-3">
                        <InlineProgress value={p.progress_percentage} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-slate-200 px-6 py-3 text-sm text-slate-500">
            Completion = completed tasks ÷ total tasks.
          </div>
        </Card>
      </div>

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
