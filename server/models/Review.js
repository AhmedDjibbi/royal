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
  const rows = await all('SELECT * FROM reviews WHERE approved = TRUE ORDER BY created_at DESC, id DESC');
  return rows.map(mapReview);
};

export const createReview = async ({ guestName, rating, category, comment, approved = true }) => {
  const timestamp = now();
  const inserted = await get(
    `INSERT INTO reviews (guest_name, rating, category, comment, approved, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [String(guestName).trim(), Number(rating), category, comment, Boolean(approved), timestamp, timestamp]
  );
  return mapReview(inserted);
};

export const countReviews = async () => {
  const row = await get('SELECT COUNT(*)::int AS count FROM reviews');
  return Number(row?.count || 0);
};

export const clearReviews = async () => {
  await run('DELETE FROM reviews');
};
