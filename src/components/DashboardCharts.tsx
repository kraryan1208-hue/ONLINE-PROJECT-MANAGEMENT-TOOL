import React, { useState } from 'react';
import { Card, Badge, Tabs } from './ui';

/* ==========================================================================
   1. DONUT CHART
   ========================================================================== */

export interface PieChartItem {
  name: string;
  value: number;
  color: string;
}

interface InteractivePieChartProps {
  title?: string;
  subtitle?: string;
  data: PieChartItem[];
  centerLabel?: string;
  size?: number;
}

export const InteractivePieChart: React.FC<InteractivePieChartProps> = ({
  title,
  subtitle,
  data,
  centerLabel = 'Total tasks',
  size = 200,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = data.reduce((acc, curr) => acc + curr.value, 0);

  const strokeWidth = 22;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  const body = (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-10">
      {/* Donut */}
      <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[-90deg]">
          <circle cx={center} cy={center} r={radius} fill="transparent" stroke="#F2F4F7" strokeWidth={strokeWidth} />
          {total > 0 &&
            data.map((slice, index) => {
              if (slice.value === 0) return null;
              const slicePercent = slice.value / total;
              const strokeDasharray = `${slicePercent * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedPercent * circumference;
              accumulatedPercent += slicePercent;
              const dimmed = hoveredIdx !== null && hoveredIdx !== index;

              return (
                <circle
                  key={index}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  opacity={dimmed ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                  onMouseEnter={() => setHoveredIdx(index)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold text-slate-900">
            {hoveredIdx !== null ? data[hoveredIdx].value : total}
          </span>
          <span className="text-sm text-slate-500">
            {hoveredIdx !== null ? data[hoveredIdx].name : centerLabel}
          </span>
        </div>
      </div>

      {/* Legend */}
      <ul className="w-full max-w-[220px] space-y-1">
        {data.map((slice, idx) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <li
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex cursor-default items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors ${
                hoveredIdx === idx ? 'bg-slate-50' : ''
              }`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
              <span className="flex-1 truncate text-slate-600">{slice.name}</span>
              <span className="font-medium text-slate-900">{slice.value}</span>
              <span className="w-10 text-right text-slate-500">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );

  if (!title) return body;

  return (
    <Card padded>
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {body}
    </Card>
  );
};

/* ==========================================================================
   2. BAR GRAPH (completed vs total per project)
   ========================================================================== */

export interface BarGraphItem {
  label: string;
  completed: number;
  pendingOrTotal: number;
  rate?: number;
}

interface InteractiveBarGraphProps {
  title: string;
  subtitle?: string;
  data: BarGraphItem[];
  /** render without the surrounding card (used when embedded in another card) */
  bare?: boolean;
}

export const InteractiveBarGraph: React.FC<InteractiveBarGraphProps> = ({ title, subtitle, data, bare = false }) => {
  const [activeBar, setActiveBar] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => Math.max(d.completed, d.pendingOrTotal)), 1);

  const body = (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className={bare ? 'text-sm font-semibold text-slate-900' : 'text-lg font-semibold text-slate-900'}>
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-600">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-600" />
            Completed
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-200" />
            Total
          </span>
        </div>
      </div>

      <div className="relative flex h-48 items-end gap-3 border-b border-slate-200 px-2 pt-6">
        <div className="pointer-events-none absolute inset-x-0 inset-y-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-b border-slate-100" />
          ))}
        </div>

        {data.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
            No project data yet.
          </div>
        ) : (
          data.map((item, idx) => {
            const completedHeight = Math.round((item.completed / maxVal) * 100);
            const totalHeight = Math.round((item.pendingOrTotal / maxVal) * 100);
            const isHovered = activeBar === idx;

            return (
              <div
                key={idx}
                onMouseEnter={() => setActiveBar(idx)}
                onMouseLeave={() => setActiveBar(null)}
                className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
              >
                {isHovered && (
                  <div className="pointer-events-none absolute -top-12 z-20 rounded-lg bg-slate-900 px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg">
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-slate-300">
                      {item.completed} of {item.pendingOrTotal} tasks · {item.rate ?? 0}%
                    </div>
                  </div>
                )}
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    style={{ height: `${Math.max(totalHeight, 4)}%` }}
                    className="w-3 rounded-t-sm bg-slate-200 transition-all duration-300 sm:w-4"
                  />
                  <div
                    style={{ height: `${Math.max(completedHeight, 2)}%` }}
                    className={`w-3 rounded-t-sm transition-all duration-300 sm:w-4 ${
                      isHovered ? 'bg-indigo-700' : 'bg-indigo-600'
                    }`}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-3 px-2 pt-2 text-xs text-slate-500">
        {data.map((item, idx) => (
          <div key={idx} className="flex-1 truncate text-center" title={item.label}>
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );

  if (bare) return body;
  return <Card padded>{body}</Card>;
};

/* ==========================================================================
   3. PROGRESS TREND (area graph)
   ========================================================================== */

interface VelocityGraphProps {
  title: string;
  subtitle?: string;
  completionRate: number;
  totalTasks: number;
  completedTasks: number;
  /** render without the surrounding card (used when embedded in another card) */
  bare?: boolean;
}

export const VelocityGraph: React.FC<VelocityGraphProps> = ({
  title,
  subtitle,
  completionRate,
  totalTasks,
  completedTasks,
  bare = false,
}) => {
  const points = [
    { x: 0, y: 80 },
    { x: 60, y: 65 },
    { x: 120, y: 45 },
    { x: 180, y: Math.max(85 - completionRate * 0.7, 10) },
  ];
  const line = `${points.map((p) => `${p.x},${p.y}`).join(' ')} 200,${points[points.length - 1].y}`;

  const body = (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          {title && <div className="text-sm font-medium text-slate-600">{title}</div>}
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-900">{completedTasks}</span>
            <span className="text-sm text-slate-500">of {totalTasks} tasks completed</span>
          </div>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        </div>
        <Badge color="success">{completionRate}% complete</Badge>
      </div>

      <div className="relative mt-6 h-36 w-full">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-b border-slate-100" />
          ))}
        </div>
        <svg viewBox="0 0 200 90" preserveAspectRatio="none" className="relative h-full w-full overflow-visible">
          <defs>
            <linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7F56D9" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#7F56D9" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,90 ${line} 200,90`} fill="url(#velocityGradient)" />
          <polyline
            fill="none"
            stroke="#7F56D9"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            points={line}
          />
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        <span>Start</span>
        <span>Midpoint</span>
        <span>Today</span>
      </div>
    </div>
  );

  if (bare) return body;
  return <Card padded>{body}</Card>;
};

/* ==========================================================================
   4. DASHBOARD CHARTS SECTION
   ========================================================================== */

interface DashboardChartsSectionProps {
  statusData: PieChartItem[];
  priorityData: PieChartItem[];
  barData: BarGraphItem[];
  completionRate: number;
  totalTasks: number;
  completedTasks: number;
}

export const DashboardChartsSection: React.FC<DashboardChartsSectionProps> = ({
  statusData,
  priorityData,
  barData,
  completionRate,
  totalTasks,
  completedTasks,
}) => {
  const [pieMode, setPieMode] = useState<'status' | 'priority'>('status');
  const [graphMode, setGraphMode] = useState<'velocity' | 'bars'>('velocity');

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="flex flex-col">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-start sm:justify-between md:px-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Task breakdown</h2>
            <p className="mt-1 text-sm text-slate-600">How work is distributed right now.</p>
          </div>
          <Tabs
            tabs={[
              { id: 'status', label: 'Status' },
              { id: 'priority', label: 'Priority' },
            ]}
            value={pieMode}
            onChange={setPieMode}
          />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-6">
          <InteractivePieChart
            data={pieMode === 'status' ? statusData : priorityData}
            centerLabel="Tasks"
            size={180}
          />
        </div>
      </Card>

      <Card className="flex flex-col">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-start sm:justify-between md:px-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Delivery progress</h2>
            <p className="mt-1 text-sm text-slate-600">Completed work over time and by project.</p>
          </div>
          <Tabs
            tabs={[
              { id: 'velocity', label: 'Trend' },
              { id: 'bars', label: 'By project' },
            ]}
            value={graphMode}
            onChange={setGraphMode}
          />
        </div>
        <div className="flex-1 px-5 py-6 md:px-6">
          {graphMode === 'velocity' ? (
            <VelocityGraph
              title="Tasks completed"
              completionRate={completionRate}
              totalTasks={totalTasks}
              completedTasks={completedTasks}
              bare
            />
          ) : (
            <InteractiveBarGraph
              title="Tasks per project"
              subtitle="Completed vs total assigned"
              data={barData}
              bare
            />
          )}
        </div>
      </Card>
    </div>
  );
};
