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

  const timestamp = new Date().toISOString();
  await withTransaction(async (tx) => {
    await tx.run('DELETE FROM room_nights');
    for (const lock of locks.values()) {
      await tx.run(
        `INSERT INTO room_nights (room_id, night, booking_id, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (room_id, night) DO NOTHING`,
        [lock.roomId, lock.night, lock.bookingId, timestamp]
      );
    }
  });

  return locks.size;
};

export const deleteNightsByBooking = async (bookingValue) => {
  await run('DELETE FROM room_nights WHERE booking_id = $1', [bookingValue]);
};
