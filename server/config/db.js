import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const firstEnv = (...names) => names
  .map((name) => (process.env[name] || '').trim())
  .find(Boolean) || '';

// Fallback Neon connection for deployments without environment variables.
// WARNING: credentials in this repository are visible to anyone with source
// access. Override DATABASE_URL (or PG*/POSTGRES_* variables) in production.
const DEFAULT_DATABASE_URL = 'postgresql://neondb_owner:npg_MV3I7yZzjlbA@ep-bitter-brook-bm6acx6q-pooler.c-18.us-east-1.aws.neon.tech/neondb?channel_binding=require&sslmode=require';

const isLocalHost = (host) => !host
  || host === 'localhost'
  || host === '127.0.0.1'
  || host === '::1'
  || host === 'postgres'
  || /^10\./.test(host)
  || /^192\.168\./.test(host)
  || /^172\.(1[6-9]|2\d|3[01])\./.test(host);

// libpq-style SSL mode mapping for the granular PG* environment variables
// injected by the Vercel Marketplace Neon integration.
const resolveSsl = (host, sslMode) => {
  const mode = (sslMode || '').toLowerCase();
  if (mode === 'disable') return false;
  if (mode === 'verify-full' || mode === 'verify-ca') return { rejectUnauthorized: true };
  if (mode === 'require' || mode === 'prefer' || mode === 'allow' || mode === 'no-verify') {
    return { rejectUnauthorized: false };
  }
  return isLocalHost(host) ? undefined : { rejectUnauthorized: true };
};

export const resolveConnectionConfig = () => {
  const connectionString = firstEnv(
    'DATABASE_URL',
    'POSTGRES_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING'
  );

  if (connectionString) return { connectionString };

  const host = firstEnv('PGHOST', 'POSTGRES_HOST');
  const user = firstEnv('PGUSER', 'POSTGRES_USER');
  const database = firstEnv('PGDATABASE', 'POSTGRES_DATABASE');
  if (host && user && database) {
    const sslMode = firstEnv('PGSSLMODE', 'POSTGRES_SSLMODE');
    return {
      host,
      user,
      password: firstEnv('PGPASSWORD', 'POSTGRES_PASSWORD') || undefined,
      database,
      port: Number(firstEnv('PGPORT', 'POSTGRES_PORT') || 5432),
      ssl: resolveSsl(host, sslMode)
    };
  }

  return { connectionString: DEFAULT_DATABASE_URL };
};

export const describeDatabase = () => {
  try {
    const config = resolveConnectionConfig();
    if (config.connectionString) {
      const parsed = new URL(config.connectionString);
      return `postgresql://${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}${parsed.pathname}`;
    }
    return `postgresql://${config.host}${config.port ? `:${config.port}` : ''}/${config.database}`;
  } catch {
    return 'PostgreSQL (not configured)';
  }
};

export const isNeonDatabase = () => {
  try {
    const config = resolveConnectionConfig();
    const host = config.connectionString ? new URL(config.connectionString).hostname : config.host;
    return /\.neon\.tech$/i.test(host || '');
  } catch {
    return false;
  }
};

let pool;

const getPool = () => {
  if (!pool) {
    const config = resolveConnectionConfig();
    pool = new Pool({
      ...config,
      max: Number(process.env.PG_POOL_MAX || (process.env.VERCEL ? 5 : 10)),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true
    });
    pool.on('error', (error) => {
      console.error('PostgreSQL pool error:', error.message);
    });
  }
  return pool;
};

const normalizeArgs = (args = []) => args.map((value) => (value === undefined ? null : value));

const makeExecutor = (executor) => ({
  query: (sql, args = []) => executor.query(sql, normalizeArgs(args)),
  all: async (sql, args = []) => {
    const result = await executor.query(sql, normalizeArgs(args));
    return result.rows;
  },
  get: async (sql, args = []) => {
    const result = await executor.query(sql, normalizeArgs(args));
    return result.rows[0] ?? null;
  },
  run: async (sql, args = []) => {
    const result = await executor.query(sql, normalizeArgs(args));
    return {
      changes: Number(result.rowCount || 0),
      rows: result.rows
    };
  }
});

const poolExecutor = () => makeExecutor({
  query: (sql, args) => getPool().query(sql, args)
});

// Model helpers called inside a transaction automatically use that
// transaction's client, so multi-step operations stay on one connection.
const transactionContext = new AsyncLocalStorage();
const activeExecutor = () => transactionContext.getStore() || poolExecutor();

export const query = (sql, args = []) => activeExecutor().query(sql, args);
export const all = (sql, args = []) => activeExecutor().all(sql, args);
export const get = (sql, args = []) => activeExecutor().get(sql, args);
export const run = (sql, args = []) => activeExecutor().run(sql, args);

export const withTransaction = async (callback) => {
  const existing = transactionContext.getStore();
  if (existing) return callback(existing);

  const client = await getPool().connect();
  const tx = makeExecutor(client);
  try {
    await client.query('BEGIN');
    const result = await transactionContext.run(tx, () => callback(tx));
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback errors; the original failure is more useful.
    }
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Run a callback under a transaction-scoped PostgreSQL advisory lock. The lock
 * is held on the callback's transaction connection (compatible with pooled
 * Neon endpoints) and released automatically on commit or rollback.
 */
export const withAdvisoryTransaction = async (lockKey, callback) => withTransaction(async (tx) => {
  await tx.query('SELECT pg_advisory_xact_lock($1::bigint)', [lockKey]);
  return callback(tx);
});

export const isUniqueError = (error) => Boolean(
  error
  && (String(error.code || '') === '23505'
    || /duplicate key value violates unique constraint|UNIQUE constraint failed/i.test(String(error.message || '')))
);

export const toId = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT UNIQUE,
    room_number INTEGER CHECK (room_number IS NULL OR (room_number BETWEEN 101 AND 399)),
    email TEXT UNIQUE,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'guest' CHECK (role IN ('guest', 'admin')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('Suite', 'Room')),
    description TEXT NOT NULL,
    price DOUBLE PRECISION NOT NULL CHECK (price >= 0),
    rating DOUBLE PRECISION NOT NULL DEFAULT 5.0 CHECK (rating >= 0 AND rating <= 5),
    image TEXT NOT NULL,
    max_guests INTEGER NOT NULL CHECK (max_guests >= 1),
    features TEXT NOT NULL DEFAULT '[]',
    available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(id),
    user_id INTEGER REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Cancelled')),
    guest_name TEXT NOT NULL,
    check_in TEXT NOT NULL,
    check_out TEXT NOT NULL,
    guests_count INTEGER NOT NULL CHECK (guests_count >= 1),
    addons TEXT NOT NULL DEFAULT '[]',
    total_amount DOUBLE PRECISION NOT NULL CHECK (total_amount >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_bookings_room_status_dates ON bookings (room_id, status, check_in, check_out)',
  'CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id)',
  `CREATE TABLE IF NOT EXISTS room_nights (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    night TEXT NOT NULL,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    UNIQUE (room_id, night)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_room_nights_booking ON room_nights (booking_id)',
  `CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    cuisine TEXT NOT NULL,
    hours TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS restaurant_tables (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    table_number INTEGER NOT NULL,
    label TEXT NOT NULL,
    size INTEGER NOT NULL CHECK (size >= 1),
    UNIQUE (restaurant_id, table_number)
  )`,
  `CREATE TABLE IF NOT EXISTS dining_reservations (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    table_id INTEGER NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    guest_name TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id),
    party_size INTEGER NOT NULL CHECK (party_size >= 1),
    created_at TEXT NOT NULL,
    UNIQUE (table_id, date, time)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_dining_reservations_user ON dining_reservations (user_id)',
  `CREATE TABLE IF NOT EXISTS events (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('Event', 'Activity')),
    category TEXT NOT NULL DEFAULT 'General',
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    price DOUBLE PRECISION NOT NULL CHECK (price >= 0),
    capacity INTEGER NOT NULL CHECK (capacity >= 1),
    registered TEXT NOT NULL DEFAULT '[]',
    image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    guest_name TEXT NOT NULL,
    registered_at TEXT NOT NULL,
    UNIQUE (event_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    guest_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    category TEXT NOT NULL CHECK (category IN ('Service', 'Dining', 'Rooms', 'Overall')),
    comment TEXT NOT NULL,
    approved BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS reclamations (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    guest_name TEXT NOT NULL,
    room_number TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Maintenance', 'Housekeeping', 'Rooms', 'Dining', 'Other')),
    urgency TEXT NOT NULL CHECK (urgency IN ('Low', 'Medium', 'High')),
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Resolved')),
    response TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_reclamations_user ON reclamations (user_id)'
];

let initializationPromise;

export const initDb = () => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const client = await getPool().connect();
      try {
        await client.query('BEGIN');
        // Serialize schema creation across cold-start instances.
        await client.query('SELECT pg_advisory_xact_lock(724201)');
        for (const statement of schemaStatements) {
          await client.query(statement);
        }
        await client.query('COMMIT');
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // Ignore rollback errors; the original failure is more useful.
        }
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => {
      initializationPromise = undefined;
      throw error;
    });
  }
  return initializationPromise;
};

export const closeDb = async () => {
  initializationPromise = undefined;
  if (pool) {
    const activePool = pool;
    pool = undefined;
    await activePool.end();
  }
};

const connectDB = async () => {
  await initDb();
  console.log(`🏛️  PostgreSQL Database Connected: ${describeDatabase()}`);
  return getPool();
};

export default connectDB;
