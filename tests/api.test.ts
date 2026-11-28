/**
 * End-to-end API tests against a real MySQL database.
 *
 * Uses a separate database (project_management_test by default) that is wiped and re-seeded
 * before the run, so the real app data is never touched.
 *
 *   npm run db:up      # MySQL must be running
 *   npm test
 */
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createPool, dbConfigFromEnv, ensureDatabase, waitForDatabase, migrate, seedIfEmpty, dropAllTables, one, Db } from '../server/db.js';
import { createApp } from '../server/app.js';

const config = dbConfigFromEnv({ database: process.env.TEST_DB_NAME || 'project_management_test' });
let db: Db;
let server: Server;
let base = '';

const tokens: Record<string, string> = {};

async function api(method: string, path: string, opts: { token?: string; body?: unknown } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function login(email: string, password: string) {
  const r = await api('POST', '/api/auth/login', { body: { email, password } });
  assert.equal(r.status, 200, `login ${email}: ${JSON.stringify(r.data)}`);
  return r.data.sessionToken as string;
}

function startServer(database: Db) {
  return new Promise<Server>((resolve) => {
    const s = createApp(database).listen(0, '127.0.0.1', () => resolve(s));
  });
}

before(async () => {
  await ensureDatabase(config);
  db = createPool(config);
  await waitForDatabase(db, { attempts: 15, delayMs: 1000 });
  await dropAllTables(db);
  await migrate(db);
  assert.equal(await seedIfEmpty(db), true);
  server = await startServer(db);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  tokens.admin = await login('admin@example.com', 'admin123');
  tokens.manager = await login('manager@example.com', 'manager123');
  tokens.manager2 = await login('amit.manager@example.com', 'manager123');
  tokens.member = await login('member@example.com', 'member123');
});

after(async () => {
  await new Promise((r) => server?.close(r));
  await db?.end();
});

describe('database & health', () => {
  test('health endpoint reports MySQL', async () => {
    const r = await api('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.data.database, 'mysql');
    assert.match(r.data.version, /^8\./);
  });

  test('all tables exist with foreign keys', async () => {
    const row = await one<{ n: number }>(
      db,
      `SELECT COUNT(*) AS n FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = ?`,
      [config.database]
    );
    assert.ok(row!.n >= 7, `expected >= 7 foreign keys, got ${row!.n}`);
  });

  test('passwords are stored as bcrypt hashes, never plain text', async () => {
    const row = await one<any>(db, `SELECT password FROM users WHERE email = 'admin@example.com'`);
    assert.match(row.password, /^\$2[aby]\$10\$/);
    assert.notEqual(row.password, 'admin123');
  });
});

describe('authentication & sessions', () => {
  test('wrong password is rejected', async () => {
    const r = await api('POST', '/api/auth/login', { body: { email: 'admin@example.com', password: 'nope' } });
    assert.equal(r.status, 401);
  });

  test('unknown email is rejected with the same message', async () => {
    const r = await api('POST', '/api/auth/login', { body: { email: 'ghost@example.com', password: 'nope' } });
    assert.equal(r.status, 401);
    assert.equal(r.data.error, 'Invalid email or password.');
  });

  test('protected routes need a valid session', async () => {
    assert.equal((await api('GET', '/api/projects')).status, 401);
    assert.equal((await api('GET', '/api/projects', { token: 'f'.repeat(64) })).status, 401);
    const me = await api('GET', '/api/auth/me', { token: tokens.admin });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.role, 'ADMIN');
    assert.equal(me.data.user.password, undefined, 'password hash must never be returned');
  });

  test('sessions are stored in MySQL and removed on logout', async () => {
    const token = await login('sneha@example.com', 'member123');
    assert.ok(await one(db, 'SELECT token FROM sessions WHERE token = ?', [token]));
    assert.equal((await api('POST', '/api/auth/logout', { token })).status, 200);
    assert.equal(await one(db, 'SELECT token FROM sessions WHERE token = ?', [token]), undefined);
    assert.equal((await api('GET', '/api/auth/me', { token })).status, 401);
  });

  test('expired sessions are rejected', async () => {
    const token = await login('vikram@example.com', 'member123');
    await db.execute('UPDATE sessions SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE token = ?', [token]);
    assert.equal((await api('GET', '/api/auth/me', { token })).status, 401);
  });

  test('a legacy plain-text password still works once and is upgraded to a hash', async () => {
    await db.execute(`UPDATE users SET password = 'member123' WHERE email = 'vikram@example.com'`);
    await login('vikram@example.com', 'member123');
    const row = await one<any>(db, `SELECT password FROM users WHERE email = 'vikram@example.com'`);
    assert.match(row.password, /^\$2[aby]\$10\$/);
    await login('vikram@example.com', 'member123');
  });

  test('register creates a user with a hashed password and a session', async () => {
    const r = await api('POST', '/api/auth/register', {
      body: { name: 'Test Person', email: 'Test.Person@Example.com', password: 'secret1', role: 'TEAM_MEMBER' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.user.email, 'test.person@example.com');
    assert.equal((await api('GET', '/api/auth/me', { token: r.data.sessionToken })).status, 200);
    const dup = await api('POST', '/api/auth/register', {
      body: { name: 'Again', email: 'test.person@example.com', password: 'secret1' },
    });
    assert.equal(dup.status, 409);
  });

  test('reset password changes the password and signs out old sessions', async () => {
    const old = await login('ananya@example.com', 'member123');
    const r = await api('POST', '/api/auth/reset-password', {
      body: { email: 'ananya@example.com', newPassword: 'newpass99' },
    });
    assert.equal(r.status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: old })).status, 401);
    assert.equal(
      (await api('POST', '/api/auth/login', { body: { email: 'ananya@example.com', password: 'member123' } })).status,
      401
    );
    await login('ananya@example.com', 'newpass99');
  });
});

describe('projects', () => {
  test('list includes progress calculated from tasks', async () => {
    const r = await api('GET', '/api/projects', { token: tokens.member });
    assert.equal(r.status, 200);
    const shop = r.data.projects.find((p: any) => p.id === 101);
    assert.equal(shop.total_tasks, 4);
    assert.equal(shop.completed_tasks, 1);
    assert.equal(shop.progress_percentage, 25);
    assert.equal(shop.start_date, '2026-09-15');
    assert.equal(typeof shop.manager_name, 'string');
  });

  test('search is parameterised (SQL injection attempt is harmless)', async () => {
    const r = await api('GET', `/api/projects?search=${encodeURIComponent("' OR 1=1 --")}`, { token: tokens.admin });
    assert.equal(r.status, 200);
    assert.equal(r.data.projects.length, 0);
    const count = await one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM projects');
    assert.equal(count!.n, 4);
  });

  test('team members cannot create projects', async () => {
    const r = await api('POST', '/api/projects', {
      token: tokens.member,
      body: { title: 'X', description: 'Y', start_date: '2026-01-01', end_date: '2026-02-01' },
    });
    assert.equal(r.status, 403);
  });

  test('validation: end date before start date is rejected', async () => {
    const r = await api('POST', '/api/projects', {
      token: tokens.manager,
      body: { title: 'Bad dates', description: 'Y', start_date: '2026-05-01', end_date: '2026-04-01' },
    });
    assert.equal(r.status, 400);
  });

  test('a manager creates a project and is always its manager', async () => {
    const r = await api('POST', '/api/projects', {
      token: tokens.manager,
      body: {
        title: 'Mobile App',
        description: 'Companion app',
        start_date: '2026-12-01',
        end_date: '2027-03-01',
        status: 'Planning',
        manager_id: 3,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.project.manager_id, 2);
    assert.equal(r.data.project.progress_percentage, 0);
    const row = await one<any>(db, 'SELECT title, manager_id FROM projects WHERE id = ?', [r.data.project.id]);
    assert.deepEqual(row, { title: 'Mobile App', manager_id: 2 });
  });

  test("a manager cannot edit another manager's project", async () => {
    const r = await api('PUT', '/api/projects/103', { token: tokens.manager, body: { title: 'Hijacked' } });
    assert.equal(r.status, 403);
    const row = await one<any>(db, 'SELECT title FROM projects WHERE id = 103');
    assert.equal(row.title, 'University Examination & Result ERP');
  });

  test('admin can update any project', async () => {
    const r = await api('PUT', '/api/projects/104', { token: tokens.admin, body: { status: 'On Hold' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.project.status, 'On Hold');
    assert.equal(r.data.project.title, 'AI Smart Traffic Monitoring System');
  });
});

describe('tasks', () => {
  let newTaskId = 0;

  test('create task persists in MySQL and links the assignee to the project', async () => {
    const r = await api('POST', '/api/tasks', {
      token: tokens.manager,
      body: {
        title: 'Write API tests',
        description: 'Cover every endpoint',
        project_id: 101,
        assigned_to: 4,
        priority: 'High',
        deadline: '2026-12-10',
        status: 'Pending',
      },
    });
    assert.equal(r.status, 201);
    newTaskId = r.data.task.id;
    assert.equal(r.data.task.project_title, 'Online Shopping Portal Redesign');
    assert.equal(r.data.task.deadline, '2026-12-10');
    const row = await one<any>(db, 'SELECT title, assigned_to, status FROM tasks WHERE id = ?', [newTaskId]);
    assert.deepEqual(row, { title: 'Write API tests', assigned_to: 4, status: 'Pending' });
  });

  test('invalid project or assignee is rejected', async () => {
    const base = { title: 'T', description: 'D', priority: 'Low', deadline: '2026-12-10' };
    assert.equal((await api('POST', '/api/tasks', { token: tokens.admin, body: { ...base, project_id: 9999 } })).status, 404);
    assert.equal(
      (await api('POST', '/api/tasks', { token: tokens.admin, body: { ...base, project_id: 101, assigned_to: 9999 } })).status,
      400
    );
    assert.equal(
      (await api('POST', '/api/tasks', { token: tokens.admin, body: { ...base, project_id: 101, priority: 'Urgent' } })).status,
      400
    );
  });

  test('an unassigned task is stored with NULL assignee', async () => {
    const r = await api('POST', '/api/tasks', {
      token: tokens.admin,
      body: { title: 'Unassigned', description: 'D', project_id: 102, assigned_to: '', deadline: '2026-12-01' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.task.assigned_to, null);
    assert.equal(r.data.task.assignee_name, 'Unassigned');
  });

  test('team members cannot create tasks', async () => {
    const r = await api('POST', '/api/tasks', {
      token: tokens.member,
      body: { title: 'T', description: 'D', project_id: 101, deadline: '2026-12-10' },
    });
    assert.equal(r.status, 403);
  });

  test('a team member can update the status of their own task, and progress recalculates', async () => {
    const r = await api('PATCH', `/api/tasks/${newTaskId}/status`, { token: tokens.member, body: { status: 'Completed' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.task.status, 'Completed');
    // project 101 now has 5 tasks, 2 completed
    assert.equal(r.data.project_progress, 40);
  });

  test("a team member cannot update someone else's task", async () => {
    const r = await api('PATCH', '/api/tasks/1002/status', { token: tokens.member, body: { status: 'Completed' } });
    assert.equal(r.status, 403);
    const row = await one<any>(db, 'SELECT status FROM tasks WHERE id = 1002');
    assert.equal(row.status, 'In Progress');
  });

  test('invalid status is rejected', async () => {
    const r = await api('PATCH', `/api/tasks/${newTaskId}/status`, { token: tokens.admin, body: { status: 'Done' } });
    assert.equal(r.status, 400);
  });

  test('edit task keeps unspecified fields', async () => {
    const r = await api('PUT', `/api/tasks/${newTaskId}`, { token: tokens.manager, body: { priority: 'Low' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.task.priority, 'Low');
    assert.equal(r.data.task.title, 'Write API tests');
    assert.equal(r.data.task.assigned_to, 4);
  });

  test('filters work', async () => {
    const r = await api('GET', '/api/tasks?status=Completed&projectId=103', { token: tokens.admin });
    assert.equal(r.status, 200);
    assert.ok(r.data.tasks.length === 2 && r.data.tasks.every((t: any) => t.status === 'Completed' && t.project_id === 103));
  });

  test('delete task removes it from MySQL', async () => {
    assert.equal((await api('DELETE', `/api/tasks/${newTaskId}`, { token: tokens.manager })).status, 200);
    assert.equal(await one(db, 'SELECT id FROM tasks WHERE id = ?', [newTaskId]), undefined);
    assert.equal((await api('DELETE', `/api/tasks/${newTaskId}`, { token: tokens.manager })).status, 404);
  });
});

describe('users', () => {
  test('only admins can manage users', async () => {
    const r = await api('POST', '/api/users', {
      token: tokens.manager,
      body: { name: 'X', email: 'x@example.com', password: 'pass1', role: 'TEAM_MEMBER' },
    });
    assert.equal(r.status, 403);
  });

  test('admin creates, updates and deletes a user', async () => {
    const created = await api('POST', '/api/users', {
      token: tokens.admin,
      body: { name: 'Kiran Rao', email: 'kiran@example.com', password: 'pass1234', role: 'TEAM_MEMBER' },
    });
    assert.equal(created.status, 201);
    const id = created.data.user.id;

    assert.equal(
      (
        await api('POST', '/api/users', {
          token: tokens.admin,
          body: { name: 'Dup', email: 'kiran@example.com', password: 'pass1234', role: 'TEAM_MEMBER' },
        })
      ).status,
      409
    );

    const updated = await api('PUT', `/api/users/${id}`, { token: tokens.admin, body: { role: 'PROJECT_MANAGER' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.user.role, 'PROJECT_MANAGER');
    assert.equal(updated.data.user.name, 'Kiran Rao');

    await login('kiran@example.com', 'pass1234');
    assert.equal((await api('DELETE', `/api/users/${id}`, { token: tokens.admin })).status, 200);
    assert.equal(await one(db, 'SELECT id FROM users WHERE id = ?', [id]), undefined);
    // their sessions were removed by ON DELETE CASCADE
    assert.equal(await one(db, 'SELECT token FROM sessions WHERE user_id = ?', [id]), undefined);
  });

  test('a manager who still manages projects cannot be deleted', async () => {
    const r = await api('DELETE', '/api/users/3', { token: tokens.admin });
    assert.equal(r.status, 409);
    assert.ok(await one(db, 'SELECT id FROM users WHERE id = 3'));
  });

  test("deleting a team member leaves their tasks unassigned (ON DELETE SET NULL)", async () => {
    assert.equal((await api('DELETE', '/api/users/7', { token: tokens.admin })).status, 200);
    const row = await one<any>(db, 'SELECT assigned_to FROM tasks WHERE id = 1004');
    assert.equal(row.assigned_to, null);
  });

  test('admin cannot delete themselves', async () => {
    assert.equal((await api('DELETE', '/api/users/1', { token: tokens.admin })).status, 400);
  });
});

describe('profile', () => {
  test('wrong current password is rejected', async () => {
    const r = await api('PUT', '/api/profile', {
      token: tokens.manager2,
      body: { password: 'brandnew1', current_password: 'wrong' },
    });
    assert.equal(r.status, 400);
  });

  test('correct current password changes it; new password works', async () => {
    const r = await api('PUT', '/api/profile', {
      token: tokens.manager2,
      body: { password: 'brandnew1', current_password: 'manager123' },
    });
    assert.equal(r.status, 200);
    // the current session stays valid
    assert.equal((await api('GET', '/api/auth/me', { token: tokens.manager2 })).status, 200);
    await login('amit.manager@example.com', 'brandnew1');
  });

  test('name and email update', async () => {
    const r = await api('PUT', '/api/profile', { token: tokens.member, body: { name: 'Rahul P.' } });
    assert.equal(r.status, 200);
    assert.equal(r.data.user.name, 'Rahul P.');
    assert.equal(r.data.user.email, 'member@example.com');
    const taken = await api('PUT', '/api/profile', { token: tokens.member, body: { email: 'admin@example.com' } });
    assert.equal(taken.status, 409);
  });
});

describe('reports, activity, settings', () => {
  test('report totals match the database', async () => {
    const r = await api('GET', '/api/reports', { token: tokens.admin });
    assert.equal(r.status, 200);
    const counts = await one<any>(
      db,
      `SELECT COUNT(*) AS total, SUM(status = 'Completed') AS done FROM tasks`
    );
    assert.equal(r.data.summary.totalTasks, counts.total);
    assert.equal(r.data.summary.completedTasks, counts.done);
    assert.equal(
      r.data.summary.overallProgressPercentage,
      Math.round((counts.done / counts.total) * 100)
    );
    assert.equal(r.data.pieChartData.reduce((s: number, x: any) => s + x.value, 0), counts.total);
    assert.ok(Array.isArray(r.data.members) && r.data.members.every((m: any) => typeof m.completion_rate === 'number'));
  });

  test('actions are recorded in the activity log', async () => {
    const r = await api('GET', '/api/activities', { token: tokens.member });
    assert.equal(r.status, 200);
    assert.ok(r.data.activities.length > 5);
    assert.ok(r.data.activities.some((a: any) => a.activity.includes('created task "Write API tests"')));
  });

  test('only admins can change settings, and changes persist', async () => {
    const body = { settings: [{ setting_name: 'academic_session', setting_value: '2027-2028' }] };
    assert.equal((await api('PUT', '/api/settings', { token: tokens.manager, body })).status, 403);
    assert.equal((await api('PUT', '/api/settings', { token: tokens.admin, body })).status, 200);
    const row = await one<any>(db, `SELECT setting_value FROM system_settings WHERE setting_name = 'academic_session'`);
    assert.equal(row.setting_value, '2027-2028');
  });
});

describe('persistence', () => {
  test('data and sessions survive a server restart', async () => {
    // Simulate a restart: brand-new connection pool and app instance
    await new Promise((r) => server.close(r));
    const db2 = createPool(config);
    const server2 = await startServer(db2);
    const prev = base;
    base = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;
    try {
      const me = await api('GET', '/api/auth/me', { token: tokens.admin });
      assert.equal(me.status, 200, 'session should still be valid after restart');
      const projects = await api('GET', '/api/projects', { token: tokens.admin });
      assert.ok(projects.data.projects.some((p: any) => p.title === 'Mobile App'));
    } finally {
      await new Promise((r) => server2.close(r));
      await db2.end();
      base = prev;
      server = await startServer(db);
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    }
  });
});
