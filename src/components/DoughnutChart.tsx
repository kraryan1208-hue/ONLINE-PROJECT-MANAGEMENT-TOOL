import React from 'react';

interface DoughnutSlice {
  name: string;
  value: number;
  color: string;
}

interface DoughnutChartProps {
  data: DoughnutSlice[];
  size?: number;
  strokeWidth?: number;
  title?: string;
}

export const DoughnutChart: React.FC<DoughnutChartProps> = ({ data, size = 220, strokeWidth = 28, title }) => {
  const total = data.reduce((acc, curr) => acc + curr.value, 0);

  const center = size / 2;
  const radius = center - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  // small visual gap between slices
  const visibleSlices = data.filter((s) => s.value > 0).length;
  const gap = visibleSlices > 1 ? 3 : 0;

  let accumulatedPercent = 0;

  return (
    <div className="flex w-full flex-col items-center">
      {title && <h4 className="mb-4 text-sm font-semibold text-slate-900">{title}</h4>}

      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={center} cy={center} r={radius} fill="transparent" stroke="#F2F4F7" strokeWidth={strokeWidth} />
          {total > 0 &&
            data.map((slice, index) => {
              if (slice.value === 0) return null;
              const slicePercent = slice.value / total;
              const length = Math.max(0, slicePercent * circumference - gap);
              const strokeDasharray = `${length} ${circumference}`;
              const strokeDashoffset = -accumulatedPercent * circumference;
              accumulatedPercent += slicePercent;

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
                  className="transition-all duration-500 ease-out"
                />
              );
            })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold text-slate-900">{total}</span>
          <span className="text-sm text-slate-500">Total tasks</span>
        </div>
      </div>

      {/* Legend */}
      <ul className="mt-6 w-full space-y-2">
        {data.map((slice, idx) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <li key={idx} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
                {slice.name}
              </span>
              <span className="text-slate-500">
                <span className="font-medium text-slate-900">{slice.value}</span> · {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
