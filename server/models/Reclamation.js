import { all, get, run, toId } from '../config/db.js';

const now = () => new Date().toISOString();

const mapReclamation = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id ?? null,
    guestName: row.guest_name,
    roomNumber: row.room_number,
    category: row.category,
    urgency: row.urgency,
    description: row.description,
    status: row.status,
    response: row.response || '',
    date: (row.created_at || '').slice(0, 10),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

export const listReclamations = async ({ userId = null } = {}) => {
  const id = userId === null ? null : toId(userId);
  if (userId !== null && !id) return [];
  const rows = userId === null
    ? await all('SELECT * FROM reclamations ORDER BY created_at DESC, id DESC')
    : await all('SELECT * FROM reclamations WHERE user_id = $1 ORDER BY created_at DESC, id DESC', [id]);
  return rows.map(mapReclamation);
};

export const findReclamationById = async (value) => {
  const id = toId(value);
  if (!id) return null;
  return mapReclamation(await get('SELECT * FROM reclamations WHERE id = $1', [id]));
};

export const createReclamation = async ({
  guestName, userId = null, roomNumber, category, urgency, description, status = 'Pending', response = ''
}) => {
  const timestamp = now();
  const inserted = await get(
    `INSERT INTO reclamations
     (user_id, guest_name, room_number, category, urgency, description, status, response, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [toId(userId), String(guestName).trim(), roomNumber, category, urgency, description, status, response, timestamp, timestamp]
  );
  return mapReclamation(inserted);
};

export const updateReclamation = async (value, { status, response }) => {
  const id = toId(value);
  if (!id) return null;
  const existing = await findReclamationById(id);
  if (!existing) return null;
  await run(
    'UPDATE reclamations SET status = $1, response = $2, updated_at = $3 WHERE id = $4',
    [status, response === undefined ? existing.response : response, now(), id]
  );
  return findReclamationById(id);
};

export const countReclamations = async () => {
  const row = await get('SELECT COUNT(*)::int AS count FROM reclamations');
  return Number(row?.count || 0);
};

export const clearReclamations = async () => {
  await run('DELETE FROM reclamations');
};
