import {
  cancelDiningReservation as cancelDiningReservationRecord,
  getAllDiningReservations,
  getDiningReservationsForUser,
  getRestaurantById,
  getTableRow,
  listRestaurants,
  reserveTableSlot
} from '../models/Restaurant.js';
import { toId } from '../config/db.js';
import { cacheGet, cacheSet, cacheFlush } from '../config/redis.js';
import { isDiningSlotTaken } from '../utils/bookingRules.js';
import { sendServerError } from '../utils/httpErrors.js';

// GET all restaurants & menus (Cached)
export const getDining = async (req, res) => {
  try {
    const cacheKey = 'rt:dining';

    // 1. Try reading cache
    const cachedData = await cacheGet(cacheKey);
    if (cachedData) {
      const data = req.user?.role === 'admin' ? cachedData : cachedData.map((restaurant) => ({
        ...restaurant,
        tables: (restaurant.tables || []).map((table) => ({ ...table, bookedSlots: [] }))
      }));
      return res.status(200).json({ source: 'In-Memory Cache', data });
    }

    // 2. Query PostgreSQL
    const restaurants = await listRestaurants();

    // 3. Save cache
    await cacheSet(cacheKey, restaurants, 3600);

    const data = req.user?.role === 'admin' ? restaurants : restaurants.map((restaurant) => ({
      ...restaurant,
      tables: restaurant.tables.map((table) => ({ ...table, bookedSlots: [] }))
    }));
    return res.status(200).json({ source: 'PostgreSQL Database', data });
  } catch (error) {
    return sendServerError(res, 'Error loading restaurants data.', error);
  }
};

// POST reserve a dining table -> Clear cache
export const reserveTable = async (req, res) => {
  try {
    const { restaurantId, tableId, date, time, partySize } = req.body;

    if (!restaurantId || !tableId || !date || !time || !Number.isInteger(Number(partySize)) || Number(partySize) < 1) {
      return res.status(400).json({ message: 'Missing table booking details.' });
    }
    if (!toId(restaurantId)) return res.status(400).json({ message: 'Invalid restaurant identifier.' });
    const reservationDate = new Date(`${date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(reservationDate.getTime()) || reservationDate.toISOString().slice(0, 10) !== date || date < new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ message: 'Choose a valid reservation date that is today or later.' });
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return res.status(400).json({ message: 'Choose a valid reservation time.' });
    }

    const rest = await getRestaurantById(restaurantId);
    if (!rest) {
      return res.status(404).json({ message: 'Restaurant not found.' });
    }

    const tableNumber = parseInt(tableId, 10);
    const table = rest.tables.find((item) => item.id === tableNumber);
    if (!table) {
      return res.status(404).json({ message: 'Table not found in restaurant.' });
    }

    if (Number(partySize) > table.size) {
      return res.status(400).json({ message: `Party size exceeds table limit of ${table.size} guests.` });
    }

    if (isDiningSlotTaken(table.bookedSlots, date, time)) {
      return res.status(409).json({ message: 'This table is already reserved for the selected time.' });
    }

    const tableRow = await getTableRow(rest.id, tableNumber);
    if (!tableRow) {
      return res.status(404).json({ message: 'Table not found in restaurant.' });
    }

    const slot = await reserveTableSlot({
      tableRowId: tableRow.id,
      date,
      time,
      guestName: req.user.name,
      userId: req.user.id,
      partySize: parseInt(partySize, 10)
    });
    if (!slot) {
      return res.status(409).json({ message: 'This table was just reserved for the selected time. Please choose another slot.' });
    }

    // Invalidate dining cache
    await cacheFlush('rt:dining');

    return res.status(201).json({
      message: 'Gourmet dining table reserved successfully!',
      restaurant: { id: rest.id, name: rest.name }
    });
  } catch (error) {
    return sendServerError(res, 'Error reserving table.', error);
  }
};

// GET all reservations tracker (Admin summary)
export const getDiningReservations = async (req, res) => {
  try {
    const reservations = await getAllDiningReservations();
    return res.status(200).json({ reservations });
  } catch (error) {
    return sendServerError(res, 'Error gathering reservations list.', error);
  }
};

export const getMyDiningReservations = async (req, res) => {
  try {
    const reservations = await getDiningReservationsForUser(req.user.id);
    return res.json({ reservations });
  } catch (error) {
    return sendServerError(res, 'Could not load your dining reservations.', error);
  }
};

export const cancelDiningReservation = async (req, res) => {
  if (!toId(req.params.reservationId)) {
    return res.status(400).json({ message: 'Invalid reservation identifier.' });
  }
  try {
    const deleted = await cancelDiningReservationRecord(req.params.reservationId, {
      userId: req.user.id,
      isAdmin: req.user.role === 'admin'
    });
    if (!deleted) return res.status(404).json({ message: 'Dining reservation not found.' });
    await cacheFlush('rt:dining');
    return res.json({ message: 'Dining reservation cancelled.' });
  } catch (error) {
    return sendServerError(res, 'Could not cancel this dining reservation.', error);
  }
};
