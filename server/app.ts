/**
 * REST API for the Online Project Management Tool, backed by MySQL.
 * Every route uses parameterised queries (no string-built SQL with user input).
 */
import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Db, all, one, run, BCRYPT_ROUNDS } from './db.js';

type Role = 'ADMIN' | 'PROJECT_MANAGER' | 'TEAM_MEMBER';

interface SessionUser {
  token: string;
  userId: number;
  name: string;
  email: string;
  role: Role;
}

type AuthedRequest = Request & { user: SessionUser };

const ROLES: Role[] = ['ADMIN', 'PROJECT_MANAGER', 'TEAM_MEMBER'];
const PROJECT_STATUSES = ['Planning', 'In Progress', 'Completed', 'On Hold'];
const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_PASSWORD_LENGTH = 4;

const SESSION_TTL_HOURS = Number(process.env.SESSION_TTL_HOURS) || 24 * 7;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};

/** Wraps async route handlers so rejected promises reach the error handler. */
const route =
  (fn: (req: AuthedRequest, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    fn(req as AuthedRequest, res).catch(next);

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const toId = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const displayName = (name: string) => name.replace(/\s*\(.*?\)\s*/g, '').trim();
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const isValidDate = (d: string) => DATE_RE.test(d) && !Number.isNaN(Date.parse(d));

const publicUser = (u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  created_at: u.created_at,
});

export function createApp(db: Db) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  /* ------------------------------------------------------------------------ */
  /* Helpers                                                                  */
  /* ------------------------------------------------------------------------ */

  const logActivity = async (userId: number | null, text: string) => {
    await run(db, 'INSERT INTO activities (user_id, activity) VALUES (?, ?)', [userId, text.slice(0, 500)]);
  };

  const createSession = async (userId: number) => {
    const token = crypto.randomBytes(32).toString('hex');
    await run(db, 'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))', [
      token,
      userId,
      SESSION_TTL_HOURS,
    ]);
    return token;
  };

  const tokenFrom = (req: Request) =>
    (req.headers.authorization?.replace(/^Bearer\s+/i, '') || (req.headers['x-session-token'] as string) || '').trim();

  const requireAuth: RequestHandler = (req, res, next) => {
    const token = tokenFrom(req);
    if (!token) {
      res.status(401).json({ error: 'You are not logged in. Please log in to continue.' });
      return;
    }
    one<any>(
      db,
      `SELECT s.token, u.id, u.name, u.email, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires_at > NOW()`,
      [token]
    )
      .then((row) => {
        if (!row) {
          res.status(401).json({ error: 'Your session has expired. Please log in again.' });
          return;
        }
        (req as AuthedRequest).user = { token: row.token, userId: row.id, name: row.name, email: row.email, role: row.role };
        next();
      })
      .catch(next);
  };

  const requireRole =
    (...allowed: Role[]): RequestHandler =>
    (req, res, next) => {
      const user = (req as AuthedRequest).user;
      if (!user || !allowed.includes(user.role)) {
        res.status(403).json({ error: 'You do not have permission to do this.' });
        return;
      }
      next();
    };

  const PROJECT_SELECT = `
    SELECT p.id, p.title, p.description, p.start_date, p.end_date, p.status, p.manager_id, p.created_at,
           COALESCE(u.name, 'Unassigned') AS manager_name,
           COALESCE(u.email, '') AS manager_email,
           COALESCE(s.total, 0) AS total_tasks,
           COALESCE(s.completed, 0) AS completed_tasks,
           COALESCE(s.in_progress, 0) AS in_progress_tasks,
           COALESCE(s.pending, 0) AS pending_tasks
      FROM projects p
      LEFT JOIN users u ON u.id = p.manager_id
      LEFT JOIN (
        SELECT project_id,
               COUNT(*) AS total,
               SUM(status = 'Completed') AS completed,
               SUM(status = 'In Progress') AS in_progress,
               SUM(status = 'Pending') AS pending
          FROM tasks GROUP BY project_id
      ) s ON s.project_id = p.id`;

  const withProgress = (p: any) => ({
    ...p,
    // Completion % = completed tasks / total tasks * 100
    progress_percentage: p.total_tasks > 0 ? Math.round((p.completed_tasks / p.total_tasks) * 100) : 0,
  });

  const getProject = async (id: number) => {
    const row = await one(db, `${PROJECT_SELECT} WHERE p.id = ?`, [id]);
    return row ? withProgress(row) : undefined;
  };

  const TASK_SELECT = `
    SELECT t.id, t.title, t.description, t.project_id, t.assigned_to, t.priority, t.deadline, t.status,
           t.created_at, t.updated_at,
           COALESCE(p.title, 'Unknown project') AS project_title,
           COALESCE(u.name, 'Unassigned') AS assignee_name,
           COALESCE(u.email, '') AS assignee_email
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assigned_to`;

  const getTask = (id: number) => one(db, `${TASK_SELECT} WHERE t.id = ?`, [id]);

  /** Validates an optional assignee id; returns null for "unassigned". */
  const resolveAssignee = async (value: unknown): Promise<number | null> => {
    if (value === undefined || value === null || value === '' || value === 0 || value === '0') return null;
    const id = toId(value);
    if (!id) fail(400, 'Assignee is not valid.');
    const user = await one(db, 'SELECT id FROM users WHERE id = ?', [id]);
    if (!user) fail(400, 'The selected assignee does not exist.');
    return id;
  };

  /** Project managers may only change projects they manage. */
  const assertCanManageProject = (user: SessionUser, project: { manager_id: number }) => {
    if (user.role === 'PROJECT_MANAGER' && project.manager_id !== user.userId) {
      fail(403, 'You can only change projects that you manage.');
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Health                                                                   */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/health',
    route(async (_req, res) => {
      const row = await one<{ version: string }>(db, 'SELECT VERSION() AS version');
      res.json({ status: 'ok', database: 'mysql', version: row?.version });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Auth                                                                     */
  /* ------------------------------------------------------------------------ */

  app.post(
    '/api/auth/login',
    route(async (req, res) => {
      const email = str(req.body?.email).toLowerCase();
      const password = str(req.body?.password);
      if (!email || !password) fail(400, 'Email and password are required.');

      const user = await one<any>(db, 'SELECT * FROM users WHERE email = ?', [email]);
      let ok = false;
      if (user) {
        if (/^\$2[aby]\$/.test(user.password)) {
          ok = await bcrypt.compare(password, user.password);
        } else if (crypto.timingSafeEqual(Buffer.from(sha(password)), Buffer.from(sha(user.password)))) {
          // Legacy plain-text password (e.g. rows loaded from database/schema.sql): upgrade it to a hash
          ok = true;
          await run(db, 'UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(password, BCRYPT_ROUNDS), user.id]);
        }
      }
      if (!user || !ok) fail(401, 'Invalid email or password.');

      const sessionToken = await createSession(user.id);
      await logActivity(user.id, `${displayName(user.name)} logged in.`);
      res.json({ message: 'Login successful.', sessionToken, user: publicUser(user) });
    })
  );

  app.post(
    '/api/auth/register',
    route(async (req, res) => {
      const name = str(req.body?.name);
      const email = str(req.body?.email).toLowerCase();
      const password = str(req.body?.password);
      const role: Role = ROLES.includes(req.body?.role) ? req.body.role : 'TEAM_MEMBER';

      if (!name || !email || !password) fail(400, 'Name, email and password are required.');
      if (!EMAIL_RE.test(email)) fail(400, 'Please enter a valid email address.');
      if (password.length < MIN_PASSWORD_LENGTH) fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (await one(db, 'SELECT id FROM users WHERE email = ?', [email])) fail(409, 'An account with this email already exists.');

      const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const result = await run(db, 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [
        name,
        email,
        hash,
        role,
      ]);
      const user = await one(db, 'SELECT * FROM users WHERE id = ?', [result.insertId]);
      const sessionToken = await createSession(result.insertId);
      await logActivity(result.insertId, `${displayName(name)} created an account.`);
      res.status(201).json({ message: 'Account created successfully.', sessionToken, user: publicUser(user) });
    })
  );

  app.post(
    '/api/auth/reset-password',
    route(async (req, res) => {
      const email = str(req.body?.email).toLowerCase();
      const newPassword = str(req.body?.newPassword);
      if (!email || !newPassword) fail(400, 'Email and new password are required.');
      if (newPassword.length < MIN_PASSWORD_LENGTH) fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);

      const user = await one<any>(db, 'SELECT id, name FROM users WHERE email = ?', [email]);
      if (!user) fail(404, 'No account found with this email.');

      await run(db, 'UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(newPassword, BCRYPT_ROUNDS), user.id]);
      // Log out every existing session for this account
      await run(db, 'DELETE FROM sessions WHERE user_id = ?', [user.id]);
      await logActivity(user.id, `${displayName(user.name)} reset their password.`);
      res.json({ message: 'Password reset successfully. You can now log in with your new password.' });
    })
  );

  app.post(
    '/api/auth/logout',
    route(async (req, res) => {
      const token = tokenFrom(req);
      if (token) {
        const session = await one<any>(
          db,
          'SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?',
          [token]
        );
        await run(db, 'DELETE FROM sessions WHERE token = ?', [token]);
        if (session) await logActivity(session.id, `${displayName(session.name)} logged out.`);
      }
      res.json({ message: 'Logged out successfully.' });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    route(async (req, res) => {
      const user = await one(db, 'SELECT * FROM users WHERE id = ?', [req.user.userId]);
      if (!user) fail(404, 'User not found.');
      res.json({ user: publicUser(user) });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Users                                                                    */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/users',
    requireAuth,
    route(async (req, res) => {
      const where: string[] = [];
      const params: unknown[] = [];
      const search = str(req.query.search);
      const role = str(req.query.role);
      if (search) {
        where.push('(name LIKE ? OR email LIKE ?)');
        params.push(`%${search}%`, `%${search}%`);
      }
      if (role && role !== 'ALL') {
        where.push('role = ?');
        params.push(role);
      }
      const users = await all(
        db,
        `SELECT id, name, email, role, created_at FROM users ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`,
        params
      );
      res.json({ users });
    })
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRole('ADMIN'),
    route(async (req, res) => {
      const name = str(req.body?.name);
      const email = str(req.body?.email).toLowerCase();
      const password = str(req.body?.password);
      const role = req.body?.role;

      if (!name || !email || !password || !role) fail(400, 'Name, email, password and role are required.');
      if (!EMAIL_RE.test(email)) fail(400, 'Please enter a valid email address.');
      if (!ROLES.includes(role)) fail(400, 'Role must be ADMIN, PROJECT_MANAGER or TEAM_MEMBER.');
      if (password.length < MIN_PASSWORD_LENGTH) fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (await one(db, 'SELECT id FROM users WHERE email = ?', [email])) fail(409, 'A user with this email already exists.');

      const result = await run(db, 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [
        name,
        email,
        await bcrypt.hash(password, BCRYPT_ROUNDS),
        role,
      ]);
      const user = await one(db, 'SELECT * FROM users WHERE id = ?', [result.insertId]);
      await logActivity(req.user.userId, `${displayName(req.user.name)} added user "${displayName(name)}".`);
      res.status(201).json({ message: 'User created successfully.', user: publicUser(user) });
    })
  );

  app.put(
    '/api/users/:id',
    requireAuth,
    requireRole('ADMIN'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      const existing = id ? await one<any>(db, 'SELECT * FROM users WHERE id = ?', [id]) : undefined;
      if (!existing) fail(404, 'User not found.');

      const name = str(req.body?.name) || existing.name;
      const email = str(req.body?.email).toLowerCase() || existing.email;
      const role = ROLES.includes(req.body?.role) ? req.body.role : existing.role;
      const password = str(req.body?.password);

      if (!EMAIL_RE.test(email)) fail(400, 'Please enter a valid email address.');
      if (email !== existing.email && (await one(db, 'SELECT id FROM users WHERE email = ? AND id <> ?', [email, id])))
        fail(409, 'Another user already uses this email.');
      if (id === req.user.userId && role !== 'ADMIN') fail(400, 'You cannot remove your own administrator role.');
      if (password && password.length < MIN_PASSWORD_LENGTH)
        fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);

      await run(db, 'UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?', [name, email, role, id]);
      if (password) {
        await run(db, 'UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(password, BCRYPT_ROUNDS), id]);
      }
      const user = await one(db, 'SELECT * FROM users WHERE id = ?', [id]);
      await logActivity(req.user.userId, `${displayName(req.user.name)} updated user "${displayName(name)}".`);
      res.json({ message: 'User updated successfully.', user: publicUser(user) });
    })
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireRole('ADMIN'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      if (id === req.user.userId) fail(400, 'You cannot delete your own account.');
      const user = id ? await one<any>(db, 'SELECT id, name FROM users WHERE id = ?', [id]) : undefined;
      if (!user) fail(404, 'User not found.');

      const managed = await one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM projects WHERE manager_id = ?', [id]);
      if (managed && managed.n > 0) {
        fail(409, `${displayName(user.name)} manages ${managed.n} project(s). Assign those projects to another manager first.`);
      }

      // Their tasks become unassigned (ON DELETE SET NULL); sessions and memberships are removed (CASCADE)
      await run(db, 'DELETE FROM users WHERE id = ?', [id]);
      await logActivity(req.user.userId, `${displayName(req.user.name)} deleted user "${displayName(user.name)}".`);
      res.json({ message: `User "${user.name}" deleted successfully.` });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Projects                                                                 */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/projects',
    requireAuth,
    route(async (req, res) => {
      const where: string[] = [];
      const params: unknown[] = [];
      const search = str(req.query.search);
      const status = str(req.query.status);
      const managerId = toId(req.query.managerId);
      if (search) {
        where.push('(p.title LIKE ? OR p.description LIKE ?)');
        params.push(`%${search}%`, `%${search}%`);
      }
      if (status && status !== 'ALL') {
        where.push('p.status = ?');
        params.push(status);
      }
      if (managerId) {
        where.push('p.manager_id = ?');
        params.push(managerId);
      }
      const rows = await all(
        db,
        `${PROJECT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.id`,
        params
      );
      res.json({ projects: rows.map(withProgress) });
    })
  );

  app.get(
    '/api/projects/:id',
    requireAuth,
    route(async (req, res) => {
      const id = toId(req.params.id);
      const project = id ? await getProject(id) : undefined;
      if (!project) fail(404, 'Project not found.');
      const tasks = await all(db, `${TASK_SELECT} WHERE t.project_id = ? ORDER BY t.id`, [id]);
      res.json({ project, tasks });
    })
  );

  const readProjectBody = (body: any, existing?: any) => {
    const title = str(body?.title) || existing?.title || '';
    const description = str(body?.description) || existing?.description || '';
    const start_date = str(body?.start_date) || existing?.start_date || '';
    const end_date = str(body?.end_date) || existing?.end_date || '';
    const status = body?.status ?? existing?.status ?? 'Planning';

    if (!title || !description || !start_date || !end_date) fail(400, 'Title, description, start date and end date are required.');
    if (!isValidDate(start_date) || !isValidDate(end_date)) fail(400, 'Dates must be in YYYY-MM-DD format.');
    if (end_date < start_date) fail(400, 'End date cannot be before the start date.');
    if (!PROJECT_STATUSES.includes(status)) fail(400, 'Status must be Planning, In Progress, Completed or On Hold.');
    if (title.length > 150) fail(400, 'Title must be 150 characters or fewer.');
    return { title, description, start_date, end_date, status };
  };

  const resolveManager = async (value: unknown, user: SessionUser, fallback: number) => {
    if (user.role === 'PROJECT_MANAGER') return user.userId;
    const id = value === undefined || value === null || value === '' ? fallback : toId(value);
    if (!id) fail(400, 'Manager is not valid.');
    const manager = await one<any>(db, 'SELECT id, role FROM users WHERE id = ?', [id]);
    if (!manager || manager.role === 'TEAM_MEMBER') fail(400, 'The selected manager must be a project manager or administrator.');
    return id as number;
  };

  app.post(
    '/api/projects',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const data = readProjectBody(req.body);
      const managerId = await resolveManager(req.body?.manager_id, req.user, req.user.userId);
      const result = await run(
        db,
        'INSERT INTO projects (title, description, start_date, end_date, status, manager_id) VALUES (?, ?, ?, ?, ?, ?)',
        [data.title, data.description, data.start_date, data.end_date, data.status, managerId]
      );
      await logActivity(req.user.userId, `${displayName(req.user.name)} created project "${data.title}".`);
      res.status(201).json({ message: 'Project created successfully.', project: await getProject(result.insertId) });
    })
  );

  app.put(
    '/api/projects/:id',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      const existing = id ? await one<any>(db, 'SELECT * FROM projects WHERE id = ?', [id]) : undefined;
      if (!existing) fail(404, 'Project not found.');
      assertCanManageProject(req.user, existing);

      const data = readProjectBody(req.body, existing);
      const managerId =
        req.user.role === 'ADMIN' ? await resolveManager(req.body?.manager_id, req.user, existing.manager_id) : existing.manager_id;

      await run(
        db,
        'UPDATE projects SET title = ?, description = ?, start_date = ?, end_date = ?, status = ?, manager_id = ? WHERE id = ?',
        [data.title, data.description, data.start_date, data.end_date, data.status, managerId, id]
      );
      await logActivity(req.user.userId, `${displayName(req.user.name)} updated project "${data.title}".`);
      res.json({ message: 'Project updated successfully.', project: await getProject(id!) });
    })
  );

  app.delete(
    '/api/projects/:id',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      const project = id ? await getProject(id) : undefined;
      if (!project) fail(404, 'Project not found.');
      assertCanManageProject(req.user, project);

      // Tasks and memberships are removed by ON DELETE CASCADE
      await run(db, 'DELETE FROM projects WHERE id = ?', [id]);
      await logActivity(
        req.user.userId,
        `${displayName(req.user.name)} deleted project "${project.title}" and its ${project.total_tasks} task(s).`
      );
      res.json({ message: `Project "${project.title}" and its tasks were deleted.` });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Tasks                                                                    */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/tasks',
    requireAuth,
    route(async (req, res) => {
      const where: string[] = [];
      const params: unknown[] = [];
      const search = str(req.query.search);
      const status = str(req.query.status);
      const priority = str(req.query.priority);
      const projectId = toId(req.query.projectId);
      const assignedTo = toId(req.query.assignedTo);
      if (search) {
        where.push('(t.title LIKE ? OR t.description LIKE ? OR p.title LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (status && status !== 'ALL') {
        where.push('t.status = ?');
        params.push(status);
      }
      if (priority && priority !== 'ALL') {
        where.push('t.priority = ?');
        params.push(priority);
      }
      if (projectId) {
        where.push('t.project_id = ?');
        params.push(projectId);
      }
      if (assignedTo) {
        where.push('t.assigned_to = ?');
        params.push(assignedTo);
      }
      const tasks = await all(db, `${TASK_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.id`, params);
      res.json({ tasks });
    })
  );

  const readTaskBody = (body: any, existing?: any) => {
    const title = str(body?.title) || existing?.title || '';
    const description = str(body?.description) || existing?.description || '';
    const deadline = str(body?.deadline) || existing?.deadline || '';
    const priority = body?.priority ?? existing?.priority ?? 'Medium';
    const status = body?.status ?? existing?.status ?? 'Pending';
    const projectId = body?.project_id !== undefined ? toId(body.project_id) : existing?.project_id ?? null;

    if (!title || !description || !projectId || !deadline) fail(400, 'Title, description, project and due date are required.');
    if (!isValidDate(deadline)) fail(400, 'Due date must be in YYYY-MM-DD format.');
    if (!PRIORITIES.includes(priority)) fail(400, 'Priority must be Low, Medium or High.');
    if (!TASK_STATUSES.includes(status)) fail(400, 'Status must be Pending, In Progress or Completed.');
    if (title.length > 200) fail(400, 'Title must be 200 characters or fewer.');
    return { title, description, deadline, priority, status, projectId: projectId as number };
  };

  app.post(
    '/api/tasks',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const data = readTaskBody(req.body);
      const project = await one<any>(db, 'SELECT id, title, manager_id FROM projects WHERE id = ?', [data.projectId]);
      if (!project) fail(404, 'The selected project does not exist.');
      const assignee = await resolveAssignee(req.body?.assigned_to);

      const result = await run(
        db,
        'INSERT INTO tasks (title, description, project_id, assigned_to, priority, deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [data.title, data.description, data.projectId, assignee, data.priority, data.deadline, data.status]
      );
      if (assignee) {
        await run(db, 'INSERT IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)', [data.projectId, assignee]);
      }
      const task = await getTask(result.insertId);
      await logActivity(
        req.user.userId,
        `${displayName(req.user.name)} created task "${data.title}" in "${project.title}"${
          assignee ? ` and assigned it to ${displayName(task.assignee_name)}` : ''
        }.`
      );
      res.status(201).json({ message: 'Task created successfully.', task });
    })
  );

  app.put(
    '/api/tasks/:id',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      const existing = id ? await one<any>(db, 'SELECT * FROM tasks WHERE id = ?', [id]) : undefined;
      if (!existing) fail(404, 'Task not found.');

      const data = readTaskBody(req.body, existing);
      if (!(await one(db, 'SELECT id FROM projects WHERE id = ?', [data.projectId]))) fail(404, 'The selected project does not exist.');
      const assignee = req.body?.assigned_to !== undefined ? await resolveAssignee(req.body.assigned_to) : existing.assigned_to;

      await run(
        db,
        'UPDATE tasks SET title = ?, description = ?, project_id = ?, assigned_to = ?, priority = ?, deadline = ?, status = ? WHERE id = ?',
        [data.title, data.description, data.projectId, assignee, data.priority, data.deadline, data.status, id]
      );
      if (assignee) {
        await run(db, 'INSERT IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)', [data.projectId, assignee]);
      }
      await logActivity(req.user.userId, `${displayName(req.user.name)} updated task "${data.title}".`);
      res.json({ message: 'Task updated successfully.', task: await getTask(id!) });
    })
  );

  app.patch(
    '/api/tasks/:id/status',
    requireAuth,
    route(async (req, res) => {
      const id = toId(req.params.id);
      const status = req.body?.status;
      if (!TASK_STATUSES.includes(status)) fail(400, 'Status must be Pending, In Progress or Completed.');

      const task = id ? await one<any>(db, 'SELECT * FROM tasks WHERE id = ?', [id]) : undefined;
      if (!task) fail(404, 'Task not found.');
      if (req.user.role === 'TEAM_MEMBER' && task.assigned_to !== req.user.userId) {
        fail(403, 'You can only update tasks that are assigned to you.');
      }

      await run(db, 'UPDATE tasks SET status = ? WHERE id = ?', [status, id]);
      await logActivity(
        req.user.userId,
        `${displayName(req.user.name)} moved "${task.title}" from ${task.status} to ${status}.`
      );
      const project = await getProject(task.project_id);
      res.json({
        message: `Task status updated to ${status}.`,
        task: await getTask(id!),
        project_progress: project ? project.progress_percentage : 0,
      });
    })
  );

  app.delete(
    '/api/tasks/:id',
    requireAuth,
    requireRole('ADMIN', 'PROJECT_MANAGER'),
    route(async (req, res) => {
      const id = toId(req.params.id);
      const task = id ? await one<any>(db, 'SELECT id, title FROM tasks WHERE id = ?', [id]) : undefined;
      if (!task) fail(404, 'Task not found.');
      await run(db, 'DELETE FROM tasks WHERE id = ?', [id]);
      await logActivity(req.user.userId, `${displayName(req.user.name)} deleted task "${task.title}".`);
      res.json({ message: `Task "${task.title}" deleted successfully.` });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Reports                                                                  */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/reports',
    requireAuth,
    route(async (_req, res) => {
      const p = await one<any>(
        db,
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(status = 'In Progress'), 0) AS active,
                COALESCE(SUM(status = 'Completed'), 0) AS completed,
                COALESCE(SUM(status = 'Planning'), 0) AS planning,
                COALESCE(SUM(status = 'On Hold'), 0) AS on_hold
           FROM projects`
      );
      const t = await one<any>(
        db,
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(status = 'Completed'), 0) AS completed,
                COALESCE(SUM(status = 'In Progress'), 0) AS in_progress,
                COALESCE(SUM(status = 'Pending'), 0) AS pending
           FROM tasks`
      );
      const users = await one<any>(db, 'SELECT COUNT(*) AS total FROM users');
      const projectReports = (await all(db, `${PROJECT_SELECT} ORDER BY p.id`)).map(withProgress);
      const members = (
        await all<any>(
          db,
          `SELECT u.id, u.name, u.email,
                  COUNT(t.id) AS total_tasks,
                  COALESCE(SUM(t.status = 'Completed'), 0) AS completed_tasks,
                  COALESCE(SUM(t.status = 'In Progress'), 0) AS in_progress_tasks,
                  COALESCE(SUM(t.status = 'Pending'), 0) AS pending_tasks
             FROM users u LEFT JOIN tasks t ON t.assigned_to = u.id
            WHERE u.role = 'TEAM_MEMBER'
            GROUP BY u.id, u.name, u.email
            ORDER BY u.id`
        )
      ).map((m) => ({
        ...m,
        completion_rate: m.total_tasks > 0 ? Math.round((m.completed_tasks / m.total_tasks) * 100) : 0,
      }));

      res.json({
        summary: {
          totalProjects: p.total,
          activeProjects: p.active,
          completedProjects: p.completed,
          planningProjects: p.planning,
          onHoldProjects: p.on_hold,
          totalTasks: t.total,
          completedTasks: t.completed,
          inProgressTasks: t.in_progress,
          pendingTasks: t.pending,
          overallProgressPercentage: t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0,
          totalUsers: users.total,
          totalTeamMembers: members.length,
        },
        pieChartData: [
          { name: 'Completed', value: t.completed, color: '#17B26A' },
          { name: 'In Progress', value: t.in_progress, color: '#2E90FA' },
          { name: 'Pending', value: t.pending, color: '#F79009' },
        ],
        projectReports,
        members,
      });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Activity                                                                 */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/activities',
    requireAuth,
    route(async (req, res) => {
      const limit = Math.min(Math.max(toId(req.query.limit) ?? 50, 1), 200);
      const activities = await all(
        db,
        `SELECT a.id, a.user_id, a.activity, a.created_at,
                COALESCE(u.name, 'System') AS user_name,
                COALESCE(u.role, 'SYSTEM') AS user_role
           FROM activities a LEFT JOIN users u ON u.id = a.user_id
          ORDER BY a.created_at DESC, a.id DESC
          LIMIT ${limit}`
      );
      res.json({ activities });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Settings                                                                 */
  /* ------------------------------------------------------------------------ */

  app.get(
    '/api/settings',
    requireAuth,
    route(async (_req, res) => {
      const settings = await all(db, 'SELECT id, setting_name, setting_value FROM system_settings ORDER BY id');
      res.json({ settings });
    })
  );

  app.put(
    '/api/settings',
    requireAuth,
    requireRole('ADMIN'),
    route(async (req, res) => {
      const items = req.body?.settings;
      if (!Array.isArray(items)) fail(400, 'Settings must be a list.');
      for (const item of items) {
        const name = str(item?.setting_name);
        const value = String(item?.setting_value ?? '').slice(0, 255);
        if (name) await run(db, 'UPDATE system_settings SET setting_value = ? WHERE setting_name = ?', [value, name]);
      }
      await logActivity(req.user.userId, `${displayName(req.user.name)} updated system settings.`);
      const settings = await all(db, 'SELECT id, setting_name, setting_value FROM system_settings ORDER BY id');
      res.json({ message: 'Settings saved.', settings });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Profile                                                                  */
  /* ------------------------------------------------------------------------ */

  app.put(
    '/api/profile',
    requireAuth,
    route(async (req, res) => {
      const existing = await one<any>(db, 'SELECT * FROM users WHERE id = ?', [req.user.userId]);
      if (!existing) fail(404, 'User not found.');

      const name = str(req.body?.name) || existing.name;
      const email = str(req.body?.email).toLowerCase() || existing.email;
      const password = str(req.body?.password);
      const currentPassword = str(req.body?.current_password);

      if (!EMAIL_RE.test(email)) fail(400, 'Please enter a valid email address.');
      if (email !== existing.email && (await one(db, 'SELECT id FROM users WHERE email = ? AND id <> ?', [email, existing.id])))
        fail(409, 'This email is already used by another account.');

      if (password) {
        if (password.length < MIN_PASSWORD_LENGTH) fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        // When the client sends the current password (Settings page), it must be correct
        if (req.body?.current_password !== undefined && !(await bcrypt.compare(currentPassword, existing.password))) {
          fail(400, 'Your current password is incorrect.');
        }
        await run(db, 'UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(password, BCRYPT_ROUNDS), existing.id]);
        // Sign out other devices, keep this session
        await run(db, 'DELETE FROM sessions WHERE user_id = ? AND token <> ?', [existing.id, req.user.token]);
      }

      await run(db, 'UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, existing.id]);
      await logActivity(existing.id, `${displayName(name)} updated their profile.`);
      const user = await one(db, 'SELECT * FROM users WHERE id = ?', [existing.id]);
      res.json({ message: 'Profile updated successfully.', user: publicUser(user) });
    })
  );

  /* ------------------------------------------------------------------------ */
  /* Errors                                                                   */
  /* ------------------------------------------------------------------------ */

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Request body is not valid JSON.' });
      return;
    }
    if (err?.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'This record already exists.' });
      return;
    }
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.code === 'ER_ROW_IS_REFERENCED') {
      res.status(409).json({ error: 'This record is still used by other records.' });
      return;
    }
    console.error('[api] Unexpected error:', err);
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
  });

  return app;
}

/** Deletes expired login sessions. */
export async function purgeExpiredSessions(db: Db): Promise<number> {
  const result = await run(db, 'DELETE FROM sessions WHERE expires_at <= NOW()');
  return result.affectedRows;
}
