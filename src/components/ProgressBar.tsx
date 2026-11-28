import React from 'react';

interface ProgressBarProps {
  percentage: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  completedTasks?: number;
  totalTasks?: number;
}

/** Untitled UI progress bar: slate track, brand fill, success fill when complete. */
export const ProgressBar: React.FC<ProgressBarProps> = ({
  percentage,
  showLabel = true,
  size = 'md',
  className = '',
  completedTasks,
  totalTasks,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));
  const barColor = clamped >= 100 ? 'bg-emerald-500' : 'bg-indigo-600';

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  };

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-600">
            {completedTasks !== undefined && totalTasks !== undefined
              ? `${completedTasks} of ${totalTasks} tasks complete`
              : 'Progress'}
          </span>
          <span className="font-medium text-slate-700">{clamped}%</span>
        </div>
      )}
      <div
        className={`w-full overflow-hidden rounded-full bg-slate-100 ${heightClasses[size]}`}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`${heightClasses[size]} ${barColor} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
