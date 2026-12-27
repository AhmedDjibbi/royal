import { all, run, withTransaction } from '../config/db.js';
import { buildNightKeys } from '../utils/bookingRules.js';

/**
 * Rebuild nightly room locks from active bookings. Runs once at startup on
 * long-lived local/container servers; unique night locks also protect new writes.
 */
export const syncRoomNights = async () => {
  const bookings = await all(
    "SELECT id, room_id, check_in, check_out FROM bookings WHERE status != 'Cancelled' ORDER BY check_in ASC"
  );

  const locks = new Map();
  for (const booking of bookings) {
    const start = new Date(booking.check_in);
    const end = new Date(booking.check_out);
    const nights = Math.round((end - start) / 86_400_000);
    if (!Number.isFinite(nights) || nights <= 0) continue;
    for (const night of buildNightKeys(start, nights)) {
      const key = `${booking.room_id}:${night}`;
      if (!locks.has(key)) locks.set(key, { roomId: booking.room_id, night, bookingId: booking.id });
    }
  }

  await withTransaction(async (tx) => {
    await tx.execute('DELETE FROM room_nights');
    for (const lock of locks.values()) {
      await tx.execute({
        sql: 'INSERT OR IGNORE INTO room_nights (room_id, night, booking_id) VALUES (?, ?, ?)',
        args: [lock.roomId, lock.night, lock.bookingId]
      });
    }
  });

  return locks.size;
};

export const deleteNightsByBooking = async (bookingValue) => {
  await run('DELETE FROM room_nights WHERE booking_id = ?', [bookingValue]);
};
