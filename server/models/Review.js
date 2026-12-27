import { all, get, run } from '../config/db.js';

const now = () => new Date().toISOString();

const mapReview = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    guestName: row.guest_name,
    rating: Number(row.rating),
    category: row.category,
    comment: row.comment,
    approved: Boolean(row.approved),
    date: (row.created_at || '').slice(0, 10),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

export const listApprovedReviews = async () => {
  const rows = await all('SELECT * FROM reviews WHERE approved = 1 ORDER BY created_at DESC, id DESC');
  return rows.map(mapReview);
};

export const createReview = async ({ guestName, rating, category, comment, approved = true }) => {
  const timestamp = now();
  const result = await run(
    `INSERT INTO reviews (guest_name, rating, category, comment, approved, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [String(guestName).trim(), Number(rating), category, comment, approved ? 1 : 0, timestamp, timestamp]
  );
  return mapReview(await get('SELECT * FROM reviews WHERE id = ?', [result.lastInsertRowid]));
};

export const countReviews = async () => {
  const row = await get('SELECT COUNT(*) AS count FROM reviews');
  return Number(row?.count || 0);
};

export const clearReviews = async () => {
  await run('DELETE FROM reviews');
};
