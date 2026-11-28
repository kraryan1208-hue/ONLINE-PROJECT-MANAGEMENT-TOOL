/**
 * Shared UI primitives following the Untitled UI design system.
 * Use these in every view so pages stay visually consistent.
 *
 * Conventions
 *  - Body text: text-sm text-slate-600. Secondary text: text-sm text-slate-500.
 *  - Headings: text-slate-900 font-semibold (page h1 = text-2xl, card title = text-lg).
 *  - Surfaces: white, border-slate-200, rounded-xl, shadow-xs.
 *  - One primary colour (indigo-* = Untitled brand). Status colours only for status.
 */
import React from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Page header                                                         */
/* ------------------------------------------------------------------ */

export const PageHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, description, actions, className }) => (
  <div className={cx('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      {description && <p className="mt-1 text-base text-slate-600">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  onClick?: () => void;
}> = ({ children, className, padded = false, onClick }) => (
  <div
    onClick={onClick}
    className={cx(
      'rounded-xl border border-slate-200 bg-white shadow-xs',
      padded && 'p-5 md:p-6',
      onClick && 'cursor-pointer transition-shadow hover:shadow-md',
      className
    )}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}> = ({ title, description, actions, badge, className }) => (
  <div
    className={cx(
      'flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-start sm:justify-between md:px-6',
      className
    )}
  >
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {badge}
      </div>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Metric card                                                         */
/* ------------------------------------------------------------------ */

export const MetricCard: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.FC<{ className?: string }>;
  /** short supporting line under the value */
  hint?: React.ReactNode;
  /** optional trend chip, e.g. "+12%" */
  trend?: { value: string; positive?: boolean };
  onClick?: () => void;
  className?: string;
}> = ({ label, value, icon: Icon, hint, trend, onClick, className }) => {
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cx(
        'flex w-full flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs',
        onClick && 'transition-shadow hover:shadow-md focus-visible:shadow-md',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 shadow-xs">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold text-slate-900">{value}</span>
        {trend && (
          <span
            className={cx(
              'mb-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
              trend.positive === false
                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            )}
          >
            {trend.value}
          </span>
        )}
      </div>
      {hint && <div className="mt-1 text-sm text-slate-500">{hint}</div>}
    </Tag>
  );
};

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

export type BadgeColor = 'gray' | 'brand' | 'success' | 'warning' | 'error' | 'blue';

const badgeColors: Record<BadgeColor, { box: string; dot: string }> = {
  gray: { box: 'bg-slate-50 text-slate-700 ring-slate-200', dot: 'bg-slate-500' },
  brand: { box: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-500' },
  success: { box: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  warning: { box: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  error: { box: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  blue: { box: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500' },
};

export const Badge: React.FC<{
  color?: BadgeColor;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ color = 'gray', dot = false, children, className }) => (
  <span
    className={cx(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
      badgeColors[color].box,
      className
    )}
  >
    {dot && <span className={cx('h-1.5 w-1.5 rounded-full', badgeColors[color].dot)} />}
    {children}
  </span>
);

export const statusColor = (status: string): BadgeColor => {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'In Progress':
      return 'blue';
    case 'Pending':
    case 'Planning':
      return 'warning';
    case 'On Hold':
      return 'gray';
    default:
      return 'gray';
  }
};

export const priorityColor = (priority: string): BadgeColor =>
  priority === 'High' ? 'error' : priority === 'Medium' ? 'warning' : 'gray';

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({ status, className }) => (
  <Badge color={statusColor(status)} dot className={className}>
    {status}
  </Badge>
);

export const PriorityBadge: React.FC<{ priority: string; className?: string }> = ({ priority, className }) => (
  <Badge color={priorityColor(priority)} className={className}>
    {priority}
  </Badge>
);

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'link';
type ButtonSize = 'sm' | 'md';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'border border-indigo-600 bg-indigo-600 text-white shadow-xs hover:border-indigo-700 hover:bg-indigo-700',
  secondary: 'border border-slate-300 bg-white text-slate-700 shadow-xs hover:bg-slate-50 hover:text-slate-800',
  tertiary: 'text-slate-600 hover:bg-slate-50 hover:text-slate-700',
  destructive: 'border border-rose-600 bg-rose-600 text-white shadow-xs hover:border-rose-700 hover:bg-rose-700',
  link: 'text-indigo-700 hover:text-indigo-800',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'gap-1.5 rounded-lg px-3 py-2 text-sm',
  md: 'gap-2 rounded-lg px-3.5 py-2.5 text-sm',
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: React.FC<{ className?: string }>;
    iconRight?: React.FC<{ className?: string }>;
  }
> = ({ variant = 'secondary', size = 'md', icon: Icon, iconRight: IconRight, className, children, type, ...rest }) => (
  <button
    type={type ?? 'button'}
    className={cx(
      'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
      buttonVariants[variant],
      variant === 'link' ? 'gap-1.5 text-sm' : buttonSizes[size],
      className
    )}
    {...rest}
  >
    {Icon && <Icon className="h-5 w-5 shrink-0" />}
    {children}
    {IconRight && <IconRight className="h-5 w-5 shrink-0" />}
  </button>
);

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(dr|mr|ms|mrs)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const Avatar: React.FC<{ name: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }> = ({
  name,
  size = 'sm',
  className,
}) => {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  };
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-black/5 bg-slate-100 font-semibold text-slate-600',
        sizes[size],
        className
      )}
      title={name}
    >
      {initials(name)}
    </span>
  );
};

/** Removes the "(Role)" suffix the seed data puts in names, e.g. "Rahul Patel (Developer)". */
export const cleanName = (name: string) => name.replace(/\s*\(.*?\)\s*/g, '').trim();

/* ------------------------------------------------------------------ */
/* Segmented tabs (Untitled "button group")                            */
/* ------------------------------------------------------------------ */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: React.ReactNode; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cx('inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-1', className)}
    >
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cx(
              'inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition-colors',
              active ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cx(
                  'rounded-full px-1.5 text-xs font-medium',
                  active ? 'bg-slate-100 text-slate-700' : 'bg-slate-100 text-slate-500'
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

export const EmptyState: React.FC<{
  icon?: React.FC<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    {Icon && (
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 text-slate-500 shadow-xs">
        <Icon className="h-6 w-6" />
      </span>
    )}
    <p className="text-base font-semibold text-slate-900">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-600">{description}</p>}
    {action && <div className="mt-6">{action}</div>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs placeholder:text-slate-500 focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500';

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; className?: string }> = ({
  label,
  hint,
  children,
  className,
}) => (
  <label className={cx('block', className)}>
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-sm text-slate-500">{hint}</span>}
  </label>
);

/* ------------------------------------------------------------------ */
/* Table helpers                                                       */
/* ------------------------------------------------------------------ */

export const thClass = 'px-6 py-3 text-left text-xs font-medium whitespace-nowrap text-slate-500';
export const tdClass = 'px-6 py-4 text-sm text-slate-600';
export const theadClass = 'border-b border-slate-200 bg-slate-50';
