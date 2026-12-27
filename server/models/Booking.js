import { all, get, run, toId, withTransaction } from '../config/db.js';

const now = () => new Date().toISOString();

const safeParseArray = (value) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const mapBooking = (row, { joinedRoom = false } = {}) => {
  if (!row) return null;
  const room = joinedRoom && row.room_name
    ? {
        id: row.room_id,
        _id: row.room_id,
        name: row.room_name,
        type: row.room_type,
        image: row.room_image
      }
    : row.room_id;
  return {
    id: row.id,
    _id: row.id,
    roomId: room,
    userId: row.user_id ?? null,
    status: row.status,
    guestName: row.guest_name,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guestsCount: Number(row.guests_count),
    addons: safeParseArray(row.addons),
    totalAmount: Number(row.total_amount),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

const joinedSelect = `
  SELECT b.*, r.name AS room_name, r.type AS room_type, r.image AS room_image
  FROM bookings b
  LEFT JOIN rooms r ON r.id = b.room_id
`;

export const listBookingsByRoom = async (roomValue) => {
  const roomId = toId(roomValue);
  if (!roomId) return [];
  const rows = await all('SELECT * FROM bookings WHERE room_id = ? ORDER BY created_at DESC', [roomId]);
  return rows.map((row) => mapBooking(row));
};

export const listAllBookings = async () => {
  const rows = await all(`${joinedSelect} ORDER BY b.created_at DESC`);
  return rows.map((row) => mapBooking(row, { joinedRoom: true }));
};

export const listBookingsForUser = async (userValue) => {
  const userId = toId(userValue);
  if (!userId) return [];
  const rows = await all(`${joinedSelect} WHERE b.user_id = ? ORDER BY b.created_at DESC`, [userId]);
  return rows.map((row) => mapBooking(row, { joinedRoom: true }));
};

export const findConflictingBookings = async (roomValue, startIso, endIso) => {
  const roomId = toId(roomValue);
  if (!roomId) return [];
  const rows = await all(
    `SELECT * FROM bookings
     WHERE room_id = ? AND status != 'Cancelled' AND check_in < ? AND check_out > ?`,
    [roomId, endIso, startIso]
  );
  return rows.map((row) => mapBooking(row));
};

export const createBookingWithNights = async ({
  roomId,
  userId = null,
  guestName,
  checkIn,
  checkOut,
  guestsCount,
  addons = [],
  totalAmount,
  nightKeys
}) => {
  const timestamp = now();
  try {
    return await withTransaction(async (tx) => {
      const insertBooking = await tx.execute({
        sql: `INSERT INTO bookings
              (room_id, user_id, status, guest_name, check_in, check_out, guests_count, addons, total_amount, created_at, updated_at)
              VALUES (?, ?, 'Confirmed', ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          toId(roomId), toId(userId), guestName, checkIn, checkOut,
          Number(guestsCount), JSON.stringify(addons), Number(totalAmount), timestamp, timestamp
        ]
      });
      const bookingId = Number(insertBooking.lastInsertRowid);
      for (const night of nightKeys) {
        await tx.execute({
          sql: 'INSERT INTO room_nights (room_id, night, booking_id, created_at) VALUES (?, ?, ?, ?)',
          args: [toId(roomId), night, bookingId, timestamp]
        });
      }
      const row = await tx.execute({ sql: 'SELECT * FROM bookings WHERE id = ?', args: [bookingId] });
      return mapBooking({ ...row.rows[0] });
    });
  } catch (error) {
    if (error?.code && String(error.code).includes('SQLITE_CONSTRAINT')) {
      error.isNightConflict = true;
    }
    throw error;
  }
};

export const cancelBookingRecord = async (value, { userId, isAdmin = false } = {}) => {
  const bookingId = toId(value);
  if (!bookingId) return { status: 'not_found' };
  const booking = await get('SELECT * FROM bookings WHERE id = ?', [bookingId]);
  if (!booking) return { status: 'not_found' };
  if (!isAdmin && Number(booking.user_id) !== Number(userId)) return { status: 'not_found' };
  if (booking.status === 'Cancelled') return { status: 'already_cancelled' };
  if (!isAdmin && new Date(booking.check_in).getTime() <= Date.now()) return { status: 'started' };

  await withTransaction(async (tx) => {
    await tx.execute({
      sql: "UPDATE bookings SET status = 'Cancelled', updated_at = ? WHERE id = ?",
      args: [now(), bookingId]
    });
    await tx.execute({ sql: 'DELETE FROM room_nights WHERE booking_id = ?', args: [bookingId] });
  });

  const updated = await get('SELECT * FROM bookings WHERE id = ?', [bookingId]);
  return { status: 'cancelled', booking: mapBooking(updated) };
};

export const countBookings = async () => {
  const row = await get('SELECT COUNT(*) AS count FROM bookings');
  return Number(row?.count || 0);
};

export const clearBookings = async () => {
  await run('DELETE FROM room_nights');
  await run('DELETE FROM bookings');
};
