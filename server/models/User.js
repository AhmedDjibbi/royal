import { get, run, toId } from '../config/db.js';

const mapUser = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    username: row.username ?? null,
    roomNumber: row.room_number ?? null,
    email: row.email ?? null,
    role: row.role,
    ...(row.password_hash !== undefined ? { passwordHash: row.password_hash } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

const now = () => new Date().toISOString();

export const findUserById = async (value) => {
  const id = toId(value);
  if (!id) return null;
  return mapUser(await get(
    'SELECT id, name, username, room_number, email, role, created_at, updated_at FROM users WHERE id = ?',
    [id]
  ));
};

export const findGuestByUsername = async (username) => {
  if (!username) return null;
  return mapUser(await get(
    "SELECT id, name, username, room_number, email, role, created_at, updated_at FROM users WHERE lower(username) = ? AND role = 'guest'",
    [String(username).trim().toLowerCase()]
  ));
};

export const findAdminByEmail = async (email) => {
  if (!email) return null;
  return mapUser(await get(
    'SELECT id, name, username, room_number, email, password_hash, role, created_at, updated_at FROM users WHERE lower(email) = ?',
    [String(email).trim().toLowerCase()]
  ));
};

export const createGuestUser = async ({ name, username, roomNumber }) => {
  const timestamp = now();
  const result = await run(
    `INSERT INTO users (name, username, room_number, email, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, NULL, NULL, 'guest', ?, ?)`,
    [String(name).trim(), String(username).trim().toLowerCase(), roomNumber, timestamp, timestamp]
  );
  return findUserById(result.lastInsertRowid);
};

export const updateGuestUser = async (id, { name, roomNumber }) => {
  const userId = toId(id);
  if (!userId) return null;
  await run('UPDATE users SET name = ?, room_number = ?, updated_at = ? WHERE id = ?', [
    String(name).trim(), roomNumber, now(), userId
  ]);
  return findUserById(userId);
};

export const createAdminUser = async ({ name, email, passwordHash }) => {
  const timestamp = now();
  const result = await run(
    `INSERT INTO users (name, username, room_number, email, password_hash, role, created_at, updated_at)
     VALUES (?, NULL, NULL, ?, ?, 'admin', ?, ?)`,
    [String(name).trim(), String(email).trim().toLowerCase(), passwordHash, timestamp, timestamp]
  );
  return findUserById(result.lastInsertRowid);
};
