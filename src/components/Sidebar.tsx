import React from 'react';
import { User as UserRecord, UserRole } from '../types';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckSquare,
  BarChart3,
  Settings,
  User,
  Activity as ActivityIcon,
  LogOut,
  Layers,
  X,
} from './icons';

export type NavTab =
  | 'dashboard'
  | 'users'
  | 'projects'
  | 'tasks'
  | 'allocations'
  | 'team'
  | 'reports'
  | 'settings'
  | 'profile'
  | 'activity';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

export const getNavSections = (role: UserRole): NavSection[] => {
  switch (role) {
    case 'ADMIN':
      return [
        {
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'projects', label: 'Projects', icon: FolderKanban },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'allocations', label: 'Workload', icon: Layers },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'activity', label: 'Activity', icon: ActivityIcon },
          ],
        },
        {
          title: 'Administration',
          items: [
            { id: 'users', label: 'Users', icon: Users },
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'profile', label: 'My profile', icon: User },
          ],
        },
      ];
    case 'PROJECT_MANAGER':
      return [
        {
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'projects', label: 'My projects', icon: FolderKanban },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'team', label: 'Team', icon: Users },
            { id: 'allocations', label: 'Workload', icon: Layers },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'activity', label: 'Activity', icon: ActivityIcon },
          ],
        },
        {
          title: 'Account',
          items: [
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'profile', label: 'My profile', icon: User },
          ],
        },
      ];
    case 'TEAM_MEMBER':
    default:
      return [
        {
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'tasks', label: 'My tasks', icon: CheckSquare },
            { id: 'projects', label: 'My projects', icon: FolderKanban },
            { id: 'allocations', label: 'Workload', icon: Layers },
            { id: 'activity', label: 'Activity', icon: ActivityIcon },
          ],
        },
        {
          title: 'Account',
          items: [
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'profile', label: 'My profile', icon: User },
          ],
        },
      ];
  }
};

export const getNavLabel = (role: UserRole, tab: NavTab): string => {
  for (const section of getNavSections(role)) {
    const item = section.items.find((i) => i.id === tab);
    if (item) return item.label;
  }
  return 'Dashboard';
};

export const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  PROJECT_MANAGER: 'Project manager',
  TEAM_MEMBER: 'Team member',
};

export const initialsOf = (name: string) =>
  name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(dr|mr|ms|mrs)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const displayName = (name: string) => name.replace(/\s*\(.*?\)\s*/g, '').trim();

interface SidebarProps {
  currentUser: UserRecord;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onLogout: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  activeTab,
  onSelectTab,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const sections = getNavSections(currentUser.role);

  // Close the mobile drawer with Escape
  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMobile?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const select = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile?.();
  };

  const content = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-[72px] shrink-0 items-center justify-between px-5">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 shadow-xs">
            <Layers className="h-[18px] w-[18px] text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold text-slate-900">OPMT</div>
            <div className="text-xs text-slate-500">Online Project Management</div>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-4">
        {sections.map((section, idx) => (
          <div key={idx}>
            {section.title && (
              <div className="mb-1.5 px-3 text-xs font-medium text-slate-500">{section.title}</div>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => select(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-slate-50 text-slate-800'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-800'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 shrink-0 ${
                          isActive ? 'text-slate-500' : 'text-slate-400 group-hover:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Account */}
      <div className="shrink-0 border-t border-slate-200 p-4">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <button
            type="button"
            onClick={() => select('profile')}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <div className="relative shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-black/5 bg-indigo-50 text-sm font-semibold text-indigo-700">
                {initialsOf(currentUser.name)}
              </div>
              <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-[1.5px] ring-white" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-700">{displayName(currentUser.name)}</div>
              <div className="truncate text-sm text-slate-500">{ROLE_LABEL[currentUser.role]}</div>
            </div>
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="Log out"
            aria-label="Log out"
            className="shrink-0 rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 border-r border-slate-200 bg-white lg:block">
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative h-full w-[296px] max-w-[85vw] bg-white shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
};
