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
  return mapRoom(await get('SELECT * FROM rooms WHERE id = $1', [id]));
};

export const insertRoom = async (room) => {
  const timestamp = now();
  const inserted = await get(
    `INSERT INTO rooms (name, type, description, price, rating, image, max_guests, features, available, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      room.name,
      room.type,
      room.description,
      Number(room.price),
      room.rating ?? 5.0,
      room.image,
      Number(room.maxGuests),
      JSON.stringify(room.features || []),
      room.available !== false,
      timestamp,
      timestamp
    ]
  );
  return getRoomById(inserted.id);
};

export const updateRoomPrice = async (value, price) => {
  const id = toId(value);
  if (!id) return null;
  const updated = await get(
    'UPDATE rooms SET price = $1, updated_at = $2 WHERE id = $3 RETURNING id',
    [Number(price), now(), id]
  );
  if (!updated) return null;
  return getRoomById(updated.id);
};

export const setRoomAvailability = async (value, available) => {
  const id = toId(value);
  if (!id) return null;
  const updated = await get(
    'UPDATE rooms SET available = $1, updated_at = $2 WHERE id = $3 RETURNING id',
    [Boolean(available), now(), id]
  );
  if (!updated) return null;
  return getRoomById(updated.id);
};

export const countRooms = async () => {
  const row = await get('SELECT COUNT(*)::int AS count FROM rooms');
  return Number(row?.count || 0);
};

export const clearRooms = async () => {
  await run('DELETE FROM rooms');
};
