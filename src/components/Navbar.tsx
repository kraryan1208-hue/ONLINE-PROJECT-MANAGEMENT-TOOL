import React, { useState, useRef, useEffect } from 'react';
import { User } from '../types';
import {
  Bell,
  CheckSquare,
  Plus,
  Filter,
  BarChart3,
  Edit2,
  Layers,
  ChevronDown,
  ChevronRight,
  Menu,
} from './icons';
import { ROLE_LABEL } from './Sidebar';

type TaskSubTab = 'overview' | 'create' | 'manage' | 'edit' | 'total';

interface NavbarProps {
  currentUser: User | null;
  pageTitle: string;
  tasksCount?: number;
  onLogout: () => void;
  onOpenActivities: () => void;
  onOpenMobileNav?: () => void;
  onNavigateToTasks?: (subTab?: TaskSubTab) => void;
  onCreateTaskQuick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  pageTitle,
  tasksCount = 0,
  onOpenActivities,
  onOpenMobileNav,
  onNavigateToTasks,
  onCreateTaskQuick,
}) => {
  const [taskMenuOpen, setTaskMenuOpen] = useState(false);
  const taskMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (taskMenuRef.current && !taskMenuRef.current.contains(event.target as Node)) {
        setTaskMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setTaskMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  if (!currentUser) return null;

  const canManage = currentUser.role !== 'TEAM_MEMBER';

  const handleTaskAction = (subTab: TaskSubTab) => {
    setTaskMenuOpen(false);
    if (subTab === 'create' && onCreateTaskQuick) {
      onCreateTaskQuick();
    } else if (onNavigateToTasks) {
      onNavigateToTasks(subTab);
    }
  };

  const menuItems: { id: TaskSubTab; label: string; hint: string; icon: React.FC<{ className?: string }>; show: boolean }[] = [
    { id: 'overview', label: 'Task overview', hint: 'Completion rate and summary', icon: BarChart3, show: true },
    { id: 'create', label: 'Create task', hint: 'Assign new work to a member', icon: Plus, show: canManage },
    { id: 'manage', label: 'Manage tasks', hint: 'Search, filter and update', icon: Filter, show: true },
    { id: 'edit', label: 'Edit tasks', hint: 'Deadlines, priority, assignees', icon: Edit2, show: canManage },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="flex h-16 items-center justify-between gap-4 px-4 md:px-8">
        {/* Left: mobile menu + breadcrumb */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="-ml-2 rounded-lg p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-6 w-6" />
          </button>
          <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label="Breadcrumb">
            <span className="hidden font-medium text-slate-500 sm:inline">{ROLE_LABEL[currentUser.role]} workspace</span>
            <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:inline" />
            <span className="truncate font-semibold text-slate-900">{pageTitle}</span>
          </nav>
        </div>

        {/* Right: actions */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="relative" ref={taskMenuRef}>
            <button
              type="button"
              onClick={() => setTaskMenuOpen(!taskMenuOpen)}
              aria-expanded={taskMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-800"
            >
              <CheckSquare className="h-5 w-5 text-slate-400" />
              <span className="hidden sm:inline">Tasks</span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 text-xs font-medium text-slate-700">
                {tasksCount}
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${taskMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {taskMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
              >
                {menuItems
                  .filter((m) => m.show)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleTaskAction(m.id)}
                      className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <m.icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                      <span>
                        <span className="block text-sm font-medium text-slate-700">{m.label}</span>
                        <span className="block text-sm text-slate-500">{m.hint}</span>
                      </span>
                    </button>
                  ))}
                <div className="my-1 border-t border-slate-200" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleTaskAction('total')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3">
                    <Layers className="h-4 w-4 text-slate-500" />
                    <span className="text-sm font-medium text-slate-700">All tasks</span>
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 ring-inset">
                    {tasksCount}
                  </span>
                </button>
              </div>
            )}
          </div>

          {canManage && onCreateTaskQuick && (
            <button
              type="button"
              onClick={onCreateTaskQuick}
              className="hidden items-center gap-1.5 rounded-lg border border-indigo-600 bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:border-indigo-700 hover:bg-indigo-700 md:inline-flex"
            >
              <Plus className="h-5 w-5" />
              New task
            </button>
          )}

          <button
            type="button"
            onClick={onOpenActivities}
            className="relative rounded-lg p-2.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700"
            title="Recent activity"
            aria-label="Recent activity"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
          </button>
        </div>
      </div>
    </header>
  );
};
