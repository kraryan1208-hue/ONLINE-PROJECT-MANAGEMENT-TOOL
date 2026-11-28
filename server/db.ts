/**
 * MySQL data layer: connection pool, schema migration and demo-data seeding.
 *
 * Configuration (env vars, all optional; defaults match docker-compose.yml):
 *   DB_HOST=127.0.0.1  DB_PORT=3307  DB_USER=opmt  DB_PASSWORD=opmt_password  DB_NAME=project_management
 */
import mysql, { Pool, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import fs from 'fs';

export type Db = Pool;

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  /** Use TLS (required by cloud MySQL providers such as Aiven or TiDB Cloud). */
  ssl?: boolean;
  /** Optional CA certificate (PEM text) for providers with a private CA, e.g. Aiven. */
  sslCa?: string;
  connectionLimit?: number;
}

const truthy = (v?: string) => !!v && ['1', 'true', 'yes', 'required', 'require'].includes(v.toLowerCase());

/**
 * Reads the database configuration from environment variables.
 * Either set DATABASE_URL (mysql://user:password@host:port/database?ssl-mode=REQUIRED)
 * or the individual DB_* variables. Defaults match docker-compose.yml.
 */
export function dbConfigFromEnv(overrides: Partial<DbConfig> = {}): DbConfig {
  const env = process.env;
  let fromUrl: Partial<DbConfig> = {};
  if (env.DATABASE_URL) {
    const url = new URL(env.DATABASE_URL);
    const sslMode = url.searchParams.get('ssl-mode') || url.searchParams.get('sslmode') || url.searchParams.get('ssl');
    fromUrl = {
      host: url.hostname,
      port: Number(url.port) || 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, '') || undefined,
      ssl: sslMode ? !['disabled', 'false', '0'].includes(sslMode.toLowerCase()) : undefined,
    };
  }
  return {
    host: fromUrl.host || env.DB_HOST || '127.0.0.1',
    port: fromUrl.port || Number(env.DB_PORT) || 3307,
    user: fromUrl.user || env.DB_USER || 'opmt',
    password: fromUrl.password ?? env.DB_PASSWORD ?? 'opmt_password',
    database: env.DB_NAME || fromUrl.database || 'project_management',
    ssl: env.DB_SSL !== undefined ? truthy(env.DB_SSL) : fromUrl.ssl ?? false,
    sslCa: env.DB_SSL_CA
      ? env.DB_SSL_CA.replace(/\\n/g, '\n')
      : env.DB_SSL_CA_FILE
      ? fs.readFileSync(env.DB_SSL_CA_FILE, 'utf8')
      : undefined,
    connectionLimit: Number(env.DB_CONNECTION_LIMIT) || undefined,
    ...overrides,
  };
}

export function createPool(config: DbConfig): Db {
  const { ssl, sslCa, connectionLimit, ...conn } = config;
  const options: PoolOptions = {
    ...conn,
    ssl: ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true, ...(sslCa ? { ca: sslCa } : {}) } : undefined,
    waitForConnections: true,
    connectionLimit: connectionLimit ?? 10,
    enableKeepAlive: true,
    // Return DATE / TIMESTAMP columns as plain strings ("2026-10-15", "2026-10-15 09:30:00")
    dateStrings: true,
    // Return DECIMAL results (e.g. SUM()) as numbers instead of strings
    decimalNumbers: true,
    timezone: 'Z',
    charset: 'utf8mb4',
  };
  return mysql.createPool(options);
}

/**
 * Creates the database if it doesn't exist yet (e.g. a fresh local MySQL / Workbench install).
 * Silently skipped when the user isn't allowed to create databases (typical on cloud providers).
 */
export async function ensureDatabase(config: DbConfig): Promise<void> {
  if (!/^[A-Za-z0-9_]+$/.test(config.database)) return;
  const { ssl, sslCa, connectionLimit, database, ...conn } = config;
  let connection: mysql.Connection | undefined;
  try {
    connection = await mysql.createConnection({
      ...conn,
      ssl: ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true, ...(sslCa ? { ca: sslCa } : {}) } : undefined,
    });
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch {
    // Not fatal: the database may already exist, or the server may be starting; the pool reports real errors.
  } finally {
    await connection?.end().catch(() => {});
  }
}

/** Wait until MySQL accepts connections (e.g. while the Docker container is still starting). */
export async function waitForDatabase(db: Db, { attempts = 30, delayMs = 2000 } = {}): Promise<void> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      await db.query('SELECT 1');
      return;
    } catch (err) {
      lastError = err;
      if (i === 1) console.log('[db] Waiting for MySQL to accept connections...');
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error(
    `Could not connect to MySQL. Is the database running? Start it with "npm run db:up".\n  Cause: ${
      (lastError as Error)?.message ?? lastError
    }`
  );
}

/* -------------------------------------------------------------------------- */
/* Query helpers                                                              */
/* -------------------------------------------------------------------------- */

export async function all<T = any>(db: Db, sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await db.execute<RowDataPacket[]>(sql, params as any[]);
  return rows as T[];
}

export async function one<T = any>(db: Db, sql: string, params: unknown[] = []): Promise<T | undefined> {
  const rows = await all<T>(db, sql, params);
  return rows[0];
}

export async function run(db: Db, sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await db.execute<ResultSetHeader>(sql, params as any[]);
  return result;
}

/* -------------------------------------------------------------------------- */
/* Schema (mirrors database/schema.sql, plus the sessions table)              */
/* -------------------------------------------------------------------------- */

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('ADMIN', 'PROJECT_MANAGER', 'TEAM_MEMBER') NOT NULL DEFAULT 'TEAM_MEMBER',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_role (role)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status ENUM('Planning', 'In Progress', 'Completed', 'On Hold') NOT NULL DEFAULT 'Planning',
    manager_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_project_manager FOREIGN KEY (manager_id)
      REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX idx_project_status (status)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    project_id INT NOT NULL,
    assigned_to INT NULL,
    priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
    deadline DATE NOT NULL,
    status ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_task_project FOREIGN KEY (project_id)
      REFERENCES projects(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_task_assignee FOREIGN KEY (assigned_to)
      REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_task_status (status),
    INDEX idx_task_priority (priority)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS project_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    user_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_pm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uq_project_user (project_id, user_id)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS activities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    activity VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_activity_created (created_at)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS system_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_name VARCHAR(100) NOT NULL UNIQUE,
    setting_value VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS sessions (
    token CHAR(64) PRIMARY KEY,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_session_expires (expires_at)
  ) ENGINE=InnoDB`,
];

export async function migrate(db: Db): Promise<void> {
  for (const statement of SCHEMA) {
    await db.query(statement);
  }
}

/* -------------------------------------------------------------------------- */
/* Demo data (same records as database/schema.sql; passwords are bcrypt-hashed) */
/* -------------------------------------------------------------------------- */

export const BCRYPT_ROUNDS = 10;

const DEMO_USERS: [number, string, string, string, string, string][] = [
  [1, 'Dr. Rajesh Sharma (Admin)', 'admin@example.com', 'admin123', 'ADMIN', '2026-09-01 09:00:00'],
  [2, 'Priya Verma (Project Manager)', 'manager@example.com', 'manager123', 'PROJECT_MANAGER', '2026-09-02 10:15:00'],
  [3, 'Amit Kumar (Project Manager)', 'amit.manager@example.com', 'manager123', 'PROJECT_MANAGER', '2026-09-03 11:30:00'],
  [4, 'Rahul Patel (Developer)', 'member@example.com', 'member123', 'TEAM_MEMBER', '2026-09-04 12:00:00'],
  [5, 'Sneha Reddy (Frontend Engineer)', 'sneha@example.com', 'member123', 'TEAM_MEMBER', '2026-09-05 14:20:00'],
  [6, 'Vikram Singh (Backend Engineer)', 'vikram@example.com', 'member123', 'TEAM_MEMBER', '2026-09-06 15:45:00'],
  [7, 'Ananya Gupta (QA Analyst)', 'ananya@example.com', 'member123', 'TEAM_MEMBER', '2026-09-07 16:10:00'],
];

const DEMO_PROJECTS = [
  [101, 'Online Shopping Portal Redesign', 'Enterprise e-commerce redesign with secure checkout, inventory sync, and real-time order tracking.', '2026-09-15', '2026-11-30', 'In Progress', 2, '2026-09-15 10:00:00'],
  [102, 'Hospital Management & EHR System', 'Automated patient admission, doctor scheduling, electronic health records, and billing system.', '2026-08-01', '2026-10-25', 'In Progress', 2, '2026-08-01 09:30:00'],
  [103, 'University Examination & Result ERP', 'Secure student portal for hall tickets, GPA calculation, online grading, and transcript issuance.', '2026-07-10', '2026-09-20', 'Completed', 3, '2026-07-10 11:00:00'],
  [104, 'AI Smart Traffic Monitoring System', 'IoT sensor and camera-based traffic density optimizer for urban junction management.', '2026-10-01', '2026-12-31', 'Planning', 3, '2026-10-01 08:45:00'],
];

const DEMO_MEMBERS = [
  [101, 4], [101, 5], [101, 6], [101, 7],
  [102, 4], [102, 5], [102, 6],
  [103, 4], [103, 6],
  [104, 4],
];

const DEMO_TASKS = [
  [1001, 'Implement User Authentication & Session Security', 'Build robust login flow with role-based session control and timeout validation.', 101, 4, 'High', '2026-10-15', 'Completed', '2026-09-16 10:00:00', '2026-09-25 14:00:00'],
  [1002, 'Design Responsive Shopping Cart UI', 'Create modern shopping cart page using Tailwind / Bootstrap with smooth transitions.', 101, 5, 'High', '2026-10-20', 'In Progress', '2026-09-17 11:30:00', '2026-10-02 16:30:00'],
  [1003, 'Integrate Payment Gateway & Webhook listener', 'Setup Stripe / Razorpay API integration with HMAC signature verification.', 101, 6, 'High', '2026-10-28', 'Pending', '2026-09-18 09:15:00', '2026-09-18 09:15:00'],
  [1004, 'Cart & Checkout Integration Testing', 'Perform end-to-end integration and regression test suites for checkout flow.', 101, 7, 'Medium', '2026-11-05', 'Pending', '2026-09-20 13:00:00', '2026-09-20 13:00:00'],
  [1005, 'Doctor Appointment Slot Booking API', 'RESTful endpoint with concurrency lock to prevent double booking of time slots.', 102, 6, 'High', '2026-10-12', 'Completed', '2026-08-05 10:00:00', '2026-08-28 17:00:00'],
  [1006, 'Patient Electronic Prescription PDF Generator', 'Generate digitally signed prescription documents using iText library.', 102, 4, 'Medium', '2026-10-18', 'Completed', '2026-08-10 14:00:00', '2026-09-05 11:20:00'],
  [1007, 'Billing Module & Insurance Claim Sync', 'Implement automated deductible calculation and insurer EDI submission.', 102, 5, 'High', '2026-10-24', 'In Progress', '2026-08-15 11:00:00', '2026-10-04 15:40:00'],
  [1008, 'Student Transcript Cryptographic Verification', 'QR code verification generator for official grade transcripts.', 103, 6, 'High', '2026-09-10', 'Completed', '2026-07-15 09:00:00', '2026-09-08 12:00:00'],
  [1009, 'Grade Point Average (GPA) Automated Batch Processor', 'Nightly batch job executing credit-hour weighted average computation.', 103, 4, 'Medium', '2026-09-18', 'Completed', '2026-07-20 10:30:00', '2026-09-15 16:30:00'],
  [1010, 'Camera Feed Object Detection Model Integration', 'RTSP stream ingestion pipeline with OpenCV vehicle count classifier.', 104, 4, 'Medium', '2026-11-15', 'Pending', '2026-10-02 09:00:00', '2026-10-02 09:00:00'],
];

const DEMO_ACTIVITIES = [
  [501, 1, 'Dr. Rajesh Sharma logged in.', '2026-10-08 08:00:00'],
  [502, 2, 'Priya Verma moved "Design Responsive Shopping Cart UI" to In Progress.', '2026-10-07 14:30:00'],
  [503, 4, 'Rahul Patel completed "Implement User Authentication & Session Security".', '2026-10-06 17:15:00'],
  [504, 3, 'Amit Kumar created project "AI Smart Traffic Monitoring System".', '2026-10-01 08:45:00'],
  [505, 1, 'Dr. Rajesh Sharma updated system settings.', '2026-09-28 10:10:00'],
];

const DEMO_SETTINGS = [
  ['app_name', 'Online Project Management Tool (OPMT Enterprise)'],
  ['institution_name', 'Galgotias University / GUVI CSE Review'],
  ['academic_session', '2026-2027'],
  ['session_timeout_minutes', '30'],
  ['allow_member_self_registration', 'false'],
  ['background_thread_daemon', 'ENABLED'],
  ['default_task_deadline_days', '14'],
];

/** Inserts the demo data, but only into an empty database. Returns true if it seeded. */
export async function seedIfEmpty(db: Db): Promise<boolean> {
  const row = await one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM users');
  if (row && row.n > 0) return false;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const [id, name, email, password, role, createdAt] of DEMO_USERS) {
      const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await conn.execute(
        'INSERT INTO users (id, name, email, password, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [id, name, email, hash, role, createdAt]
      );
    }
    for (const p of DEMO_PROJECTS) {
      await conn.execute(
        'INSERT INTO projects (id, title, description, start_date, end_date, status, manager_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        p
      );
    }
    for (const m of DEMO_MEMBERS) {
      await conn.execute('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', m);
    }
    for (const t of DEMO_TASKS) {
      await conn.execute(
        'INSERT INTO tasks (id, title, description, project_id, assigned_to, priority, deadline, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        t
      );
    }
    for (const a of DEMO_ACTIVITIES) {
      await conn.execute('INSERT INTO activities (id, user_id, activity, created_at) VALUES (?, ?, ?, ?)', a);
    }
    for (const s of DEMO_SETTINGS) {
      await conn.execute('INSERT INTO system_settings (setting_name, setting_value) VALUES (?, ?)', s);
    }
    await conn.commit();
    return true;
  } catch (err: any) {
    await conn.rollback();
    // Another server instance seeded at the same moment (e.g. two serverless cold starts)
    if (err?.code === 'ER_DUP_ENTRY') return false;
    throw err;
  } finally {
    conn.release();
  }
}

/** Drops every table (used by the automated tests to start from a clean database). */
export async function dropAllTables(db: Db): Promise<void> {
  // Child tables first, so foreign keys never block the drop
  for (const table of ['sessions', 'activities', 'project_members', 'tasks', 'projects', 'system_settings', 'users']) {
    await db.query(`DROP TABLE IF EXISTS \`${table}\``);
  }
}
