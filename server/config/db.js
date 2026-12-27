import { createClient } from '@libsql/client';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

dotenv.config();

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const remoteUrl = (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '').trim();
const genericDatabaseUrl = (process.env.DATABASE_URL || '').trim();
const resolvedRemoteUrl = remoteUrl || (/^(libsql|https?):\/\//i.test(genericDatabaseUrl) ? genericDatabaseUrl : '');
const remoteToken = process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || undefined;

let url;
let authToken;

if (resolvedRemoteUrl) {
  url = resolvedRemoteUrl;
  authToken = remoteToken;
} else {
  if (process.env.VERCEL) {
    console.warn('⚠️  TURSO_DATABASE_URL is not configured; using ephemeral /tmp SQLite storage on Vercel.');
  }
  const configuredPath = (process.env.SQLITE_PATH || process.env.SQLITE_DATABASE_PATH || '').trim();
  const localPath = configuredPath
    ? path.resolve(serverDir, configuredPath)
    : process.env.VERCEL
      ? '/tmp/royal-thalassa.db'
      : path.join(serverDir, 'data', 'royal-thalassa.db');

  if (!process.env.VERCEL) fs.mkdirSync(path.dirname(localPath), { recursive: true });
  url = pathToFileURL(localPath).href;
}

export const databaseUrl = url;
export const db = createClient({ url, authToken });

const normalizeArgs = (args = []) => args.map((value) => {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
});

export const all = async (sql, args = []) => {
  const result = await db.execute({ sql, args: normalizeArgs(args) });
  return result.rows.map((row) => ({ ...row }));
};

export const get = async (sql, args = []) => {
  const rows = await all(sql, args);
  return rows[0] ?? null;
};

export const run = async (sql, args = []) => {
  const result = await db.execute({ sql, args: normalizeArgs(args) });
  return {
    changes: Number(result.rowsAffected || 0),
    lastInsertRowid: Number(result.lastInsertRowid || 0)
  };
};

export const withTransaction = async (callback) => {
  const tx = await db.transaction('write');
  try {
    const result = await callback(tx);
    await tx.commit();
    return result;
  } catch (error) {
    try {
      await tx.rollback();
    } catch {
      // Ignore rollback errors; the original failure is more useful.
    }
    throw error;
  }
};

export const isUniqueError = (error) => Boolean(
  error
  && (String(error.code || '').includes('SQLITE_CONSTRAINT')
    || /UNIQUE constraint failed/i.test(String(error.message || '')))
);

export const toId = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('Suite', 'Room')),
    description TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    rating REAL NOT NULL DEFAULT 5.0 CHECK (rating >= 0 AND rating <= 5),
    image TEXT NOT NULL,
    max_guests INTEGER NOT NULL CHECK (max_guests >= 1),
    features TEXT NOT NULL DEFAULT '[]',
    available INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL REFERENCES rooms(id),
    user_id INTEGER REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Cancelled')),
    guest_name TEXT NOT NULL,
    check_in TEXT NOT NULL,
    check_out TEXT NOT NULL,
    guests_count INTEGER NOT NULL CHECK (guests_count >= 1),
    addons TEXT NOT NULL DEFAULT '[]',
    total_amount REAL NOT NULL CHECK (total_amount >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_bookings_room_status_dates ON bookings (room_id, status, check_in, check_out)',
  'CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id)',
  `CREATE TABLE IF NOT EXISTS room_nights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    night TEXT NOT NULL,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (room_id, night)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_room_nights_booking ON room_nights (booking_id)',
  `CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    cuisine TEXT NOT NULL,
    hours TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS restaurant_tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    table_number INTEGER NOT NULL,
    label TEXT NOT NULL,
    size INTEGER NOT NULL CHECK (size >= 1),
    UNIQUE (restaurant_id, table_number)
  )`,
  `CREATE TABLE IF NOT EXISTS dining_reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('Event', 'Activity')),
    category TEXT NOT NULL DEFAULT 'General',
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    capacity INTEGER NOT NULL CHECK (capacity >= 1),
    registered TEXT NOT NULL DEFAULT '[]',
    image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    guest_name TEXT NOT NULL,
    registered_at TEXT NOT NULL,
    UNIQUE (event_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guest_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    category TEXT NOT NULL CHECK (category IN ('Service', 'Dining', 'Rooms', 'Overall')),
    comment TEXT NOT NULL,
    approved INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS reclamations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      for (const statement of schemaStatements) {
        await db.execute(statement);
      }
    })().catch((error) => {
      initializationPromise = undefined;
      throw error;
    });
  }
  return initializationPromise;
};

export const closeDb = async () => {
  if (typeof db.close === 'function') db.close();
};

const connectDB = async () => {
  await initDb();
  console.log(`🏛️  SQLite Database Connected: ${resolvedRemoteUrl ? 'Turso (remote)' : url.replace(/^file:.*\//, 'file:…/')}`);
  return db;
};

export default connectDB;
