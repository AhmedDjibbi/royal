import {
  createBookingWithNights,
  cancelBookingRecord,
  findConflictingBookings,
  listAllBookings,
  listBookingsForUser
} from '../models/Booking.js';
import { getRoomById } from '../models/Room.js';
import { isUniqueError, toId } from '../config/db.js';
import { cacheFlush } from '../config/redis.js';
import { buildNightKeys, calculateStayTotal, parseStayDates, stayRangesOverlap } from '../utils/bookingRules.js';
import { sendServerError } from '../utils/httpErrors.js';

const addonRates = {
  halfboard: { price: 45, perNight: true },
  spa: { price: 50, perNight: true },
  airport: { price: 80, perNight: false }
};

// POST create stay booking -> Clear cache
export const createBooking = async (req, res) => {
  try {
    const { roomId, checkIn, checkOut, guestsCount, addons } = req.body;

    if (!roomId || !checkIn || !checkOut || guestsCount === undefined) {
      return res.status(400).json({ message: 'Missing required booking fields.' });
    }
    if (!toId(roomId)) return res.status(400).json({ message: 'Invalid room identifier.' });

    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Requested room type does not exist.' });
    }
    if (!room.available) {
      return res.status(409).json({ message: 'This room type is currently unavailable.' });
    }

    // 1. Double check dates collision to prevent overbooking
    const dateRange = parseStayDates(checkIn, checkOut);
    if (dateRange.error) return res.status(400).json({ message: dateRange.error });
    const { start: utcStart, end: utcEnd, nights } = dateRange;
    if (!Number.isInteger(Number(guestsCount)) || Number(guestsCount) < 1 || Number(guestsCount) > room.maxGuests) {
      return res.status(400).json({ message: `Guest count must be between 1 and ${room.maxGuests}.` });
    }
    const selectedAddons = Array.isArray(addons) ? [...new Set(addons)] : [];
    if (selectedAddons.some((addon) => !Object.hasOwn(addonRates, addon))) {
      return res.status(400).json({ message: 'One or more selected add-ons are not available.' });
    }
    const calculatedTotal = calculateStayTotal(room.price, nights, selectedAddons, addonRates);

    const conflictingBookings = await findConflictingBookings(room.id, utcStart.toISOString(), utcEnd.toISOString());

    if (conflictingBookings.some((booking) => stayRangesOverlap(booking.checkIn, booking.checkOut, utcStart, utcEnd))) {
      return res.status(400).json({ message: 'This room is already reserved for the chosen dates. Please choose another date range.' });
    }

    // 2. Perform atomic write to PostgreSQL (booking + nightly locks)
    let newBooking;
    try {
      newBooking = await createBookingWithNights({
        roomId: room.id,
        userId: req.user.id,
        guestName: req.user.name,
        checkIn: utcStart.toISOString(),
        checkOut: utcEnd.toISOString(),
        guestsCount: parseInt(guestsCount, 10),
        addons: selectedAddons,
        totalAmount: calculatedTotal,
        nightKeys: buildNightKeys(utcStart, nights)
      });
    } catch (error) {
      if (isUniqueError(error) || error?.isBookingConflict) {
        return res.status(409).json({ message: 'This room was just reserved for part of those dates. Please choose another date range.' });
      }
      throw error;
    }

    // 3. Clear room cache key so list bookings sync up
    await cacheFlush('rt:rooms');

    return res.status(201).json({
      message: 'Luxury booking registered successfully!',
      booking: newBooking
    });
  } catch (error) {
    return sendServerError(res, 'Error processing room reservation.', error);
  }
};

// GET all bookings (Admin) or the signed-in guest's bookings
export const getBookings = async (req, res) => {
  try {
    const bookings = req.user.role === 'admin'
      ? await listAllBookings()
      : await listBookingsForUser(req.user.id);
    return res.status(200).json({ bookings });
  } catch (error) {
    return sendServerError(res, 'Error fetching booking list.', error);
  }
};

export const cancelBooking = async (req, res) => {
  try {
    if (!toId(req.params.id)) return res.status(400).json({ message: 'Invalid booking identifier.' });
    const result = await cancelBookingRecord(req.params.id, {
      userId: req.user.id,
      isAdmin: req.user.role === 'admin'
    });

    if (result.status === 'not_found') return res.status(404).json({ message: 'Booking not found.' });
    if (result.status === 'already_cancelled') return res.status(409).json({ message: 'This booking has already been cancelled.' });
    if (result.status === 'started') {
      return res.status(409).json({ message: 'A stay that has begun can’t be cancelled online. Please contact guest services.' });
    }

    await cacheFlush('rt:rooms');
    return res.json({ message: 'Booking cancelled.', booking: result.booking });
  } catch (error) {
    return sendServerError(res, 'Could not cancel this booking.', error);
  }
};
