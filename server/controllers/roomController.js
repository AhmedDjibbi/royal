import { listRooms, getRoomById, updateRoomPrice as updateRoomPriceRecord, setRoomAvailability } from '../models/Room.js';
import { listBookingsByRoom, findConflictingBookings } from '../models/Booking.js';
import { toId } from '../config/db.js';
import { parseStayDates } from '../utils/bookingRules.js';
import { sendServerError } from '../utils/httpErrors.js';
import { cacheGet, cacheSet, cacheFlush } from '../config/redis.js';

// GET all rooms (Cached)
export const getRooms = async (req, res) => {
  try {
    const cacheKey = 'rt:rooms';

    // 1. Try fetching from cache
    const cachedData = await cacheGet(cacheKey);
    if (cachedData) {
      // Return cached results with flag indicating cached source
      const data = req.user?.role === 'admin' ? cachedData : cachedData.map((room) => {
        const safeRoom = { ...room };
        delete safeRoom.bookings;
        return safeRoom;
      });
      return res.status(200).json({ source: 'In-Memory Cache', data });
    }

    // 2. Cache Miss - Query PostgreSQL
    const rooms = await listRooms();

    // Attach booking dates dynamically to each room for easy client reading
    const roomsWithBookings = await Promise.all(rooms.map(async (room) => {
      const roomBookings = await listBookingsByRoom(room.id);
      return {
        ...room,
        bookings: roomBookings
      };
    }));

    // 3. Save queried data to cache (lasts 1 hour)
    await cacheSet(cacheKey, roomsWithBookings, 3600);

    const data = req.user?.role === 'admin' ? roomsWithBookings : roomsWithBookings.map((room) => {
      const safeRoom = { ...room };
      delete safeRoom.bookings;
      return safeRoom;
    });
    return res.status(200).json({ source: 'PostgreSQL Database', data });
  } catch (error) {
    return sendServerError(res, 'Error retrieving rooms catalog.', error);
  }
};

// POST check availability for room (No cache since dates are dynamic)
export const checkRoomAvailability = async (req, res) => {
  try {
    const { roomId, checkIn, checkOut } = req.body;

    if (!roomId || !checkIn || !checkOut) {
      return res.status(400).json({ message: 'Missing parameters. Need roomId, checkIn, and checkOut dates.' });
    }
    if (!toId(roomId)) return res.status(400).json({ message: 'Invalid room identifier.' });
    const room = await getRoomById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found.' });
    if (!room.available) return res.status(200).json({ available: false, message: 'This room type is currently unavailable.' });
    const dateRange = parseStayDates(checkIn, checkOut);
    if (dateRange.error) return res.status(400).json({ message: dateRange.error });
    const { start, end } = dateRange;

    // Overlap condition: (StartA <= EndB) and (EndA >= StartB)
    const conflictingBookings = await findConflictingBookings(room.id, start.toISOString(), end.toISOString());

    if (conflictingBookings.length > 0) {
      return res.status(200).json({ available: false, message: 'Room already booked for selected dates.' });
    }

    return res.status(200).json({ available: true, message: 'Room is available!' });
  } catch (error) {
    return sendServerError(res, 'Error checking room availability.', error);
  }
};

// PUT update price (Admin) -> Invalidate cache
export const updateRoomPrice = async (req, res) => {
  try {
    const { id } = req.params;
    const { price } = req.body;

    if (price === undefined || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      return res.status(400).json({ message: 'Please provide a valid numeric room price.' });
    }

    const updatedRoom = await updateRoomPriceRecord(id, parseFloat(price));
    if (!updatedRoom) {
      return res.status(404).json({ message: 'Room not found.' });
    }

    // Flush Cache to force refresh on next load
    await cacheFlush('rt:rooms');

    return res.status(200).json({ message: 'Room price adjusted successfully.', room: updatedRoom });
  } catch (error) {
    return sendServerError(res, 'Error modifying room price.', error);
  }
};

// PUT toggle availability status (Admin) -> Invalidate cache
export const toggleRoomAvailability = async (req, res) => {
  try {
    const { id } = req.params;

    const room = await getRoomById(id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const updatedRoom = await setRoomAvailability(room.id, !room.available);

    // Flush Cache to update client visibility
    await cacheFlush('rt:rooms');

    return res.status(200).json({ message: `Room availability set to ${updatedRoom.available}`, room: updatedRoom });
  } catch (error) {
    return sendServerError(res, 'Error toggling room service availability.', error);
  }
};
