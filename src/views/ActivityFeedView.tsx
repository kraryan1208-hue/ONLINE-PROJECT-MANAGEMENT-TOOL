import React from 'react';
import { Activity } from '../types';
import { Activity as ActivityIcon } from '../components/icons';
import { PageHeader, Card, Avatar, Badge, EmptyState, cleanName } from '../components/ui';

interface ActivityFeedViewProps {
  activities: Activity[];
}

const ROLE_BADGE: Record<string, { label: string; color: 'brand' | 'gray' | 'blue' }> = {
  ADMIN: { label: 'Admin', color: 'brand' },
  PROJECT_MANAGER: { label: 'Manager', color: 'blue' },
  TEAM_MEMBER: { label: 'Member', color: 'gray' },
};

export const ActivityFeedView: React.FC<ActivityFeedViewProps> = ({ activities }) => {
  return (
    <div className="space-y-8">
      <PageHeader title="Activity" description="A chronological log of everything that has happened in your workspace." />

      <Card>
        {activities.length === 0 ? (
          <EmptyState
            icon={ActivityIcon}
            title="No activity yet"
            description="Actions such as creating projects or updating tasks will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-200">
            {activities.map((act) => {
              const role = ROLE_BADGE[act.user_role] ?? ROLE_BADGE.TEAM_MEMBER;
              return (
                <li key={act.id} className="flex gap-4 px-5 py-4 md:px-6">
                  <Avatar name={act.user_name} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-semibold text-slate-900">{cleanName(act.user_name)}</span>
                      <Badge color={role.color}>{role.label}</Badge>
                      <span className="ml-auto text-sm whitespace-nowrap text-slate-500">{act.created_at}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{act.activity}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
};
