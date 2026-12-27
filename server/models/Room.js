import { all, get, run, toId } from '../config/db.js';

const now = () => new Date().toISOString();

const safeParseArray = (value) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const mapRoom = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    type: row.type,
    description: row.description,
    price: Number(row.price),
    rating: Number(row.rating),
    image: row.image,
    maxGuests: Number(row.max_guests),
    features: safeParseArray(row.features),
    available: Boolean(row.available),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

export const listRooms = async () => {
  const rows = await all('SELECT * FROM rooms ORDER BY id ASC');
  return rows.map(mapRoom);
};

export const getRoomById = async (value) => {
  const id = toId(value);
  if (!id) return null;
  return mapRoom(await get('SELECT * FROM rooms WHERE id = ?', [id]));
};

export const insertRoom = async (room) => {
  const timestamp = now();
  const result = await run(
    `INSERT INTO rooms (name, type, description, price, rating, image, max_guests, features, available, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      room.name,
      room.type,
      room.description,
      Number(room.price),
      room.rating ?? 5.0,
      room.image,
      Number(room.maxGuests),
      JSON.stringify(room.features || []),
      room.available === false ? 0 : 1,
      timestamp,
      timestamp
    ]
  );
  return getRoomById(result.lastInsertRowid);
};

export const updateRoomPrice = async (value, price) => {
  const id = toId(value);
  if (!id) return null;
  const result = await run('UPDATE rooms SET price = ?, updated_at = ? WHERE id = ?', [
    Number(price), now(), id
  ]);
  if (!result.changes) return null;
  return getRoomById(id);
};

export const setRoomAvailability = async (value, available) => {
  const id = toId(value);
  if (!id) return null;
  const result = await run('UPDATE rooms SET available = ?, updated_at = ? WHERE id = ?', [
    available ? 1 : 0, now(), id
  ]);
  if (!result.changes) return null;
  return getRoomById(id);
};

export const countRooms = async () => {
  const row = await get('SELECT COUNT(*) AS count FROM rooms');
  return Number(row?.count || 0);
};

export const clearRooms = async () => {
  await run('DELETE FROM rooms');
};
