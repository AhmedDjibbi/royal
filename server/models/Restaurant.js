import { all, get, run, toId, withTransaction } from '../config/db.js';

const now = () => new Date().toISOString();

const mapSlot = (row) => ({
  _id: row.reservation_id ?? row.id,
  id: row.reservation_id ?? row.id,
  date: row.date,
  time: row.time,
  guestName: row.guest_name,
  partySize: Number(row.party_size),
  userId: row.user_id ?? null
});

const buildRestaurants = async (whereClause = '', args = []) => {
  const restaurants = await all(`SELECT * FROM restaurants ${whereClause} ORDER BY id ASC`, args);
  if (!restaurants.length) return [];

  const tables = await all('SELECT * FROM restaurant_tables ORDER BY restaurant_id ASC, table_number ASC');
  const reservations = await all('SELECT * FROM dining_reservations ORDER BY id ASC');

  const tablesByRestaurant = new Map();
  for (const table of tables) {
    if (!tablesByRestaurant.has(table.restaurant_id)) tablesByRestaurant.set(table.restaurant_id, []);
    tablesByRestaurant.get(table.restaurant_id).push({
      rowId: table.id,
      id: table.table_number,
      label: table.label,
      size: Number(table.size),
      bookedSlots: []
    });
  }

  const tableById = new Map();
  for (const list of tablesByRestaurant.values()) {
    for (const table of list) tableById.set(table.rowId, table);
  }
  for (const reservation of reservations) {
    const table = tableById.get(reservation.table_id);
    if (table) table.bookedSlots.push(mapSlot(reservation));
  }

  return restaurants.map((restaurant) => ({
    id: restaurant.id,
    _id: restaurant.id,
    name: restaurant.name,
    cuisine: restaurant.cuisine,
    hours: restaurant.hours,
    description: restaurant.description,
    image: restaurant.image,
    tables: (tablesByRestaurant.get(restaurant.id) || []).map(({ rowId: _rowId, ...table }) => table),
    createdAt: restaurant.created_at,
    updatedAt: restaurant.updated_at
  }));
};

export const listRestaurants = async () => buildRestaurants();

export const getRestaurantById = async (value) => {
  const id = toId(value);
  if (!id) return null;
  const [restaurant] = await buildRestaurants('WHERE id = ?', [id]);
  return restaurant || null;
};

export const getTableRow = async (restaurantValue, tableNumber) => {
  const restaurantId = toId(restaurantValue);
  const number = Number(tableNumber);
  if (!restaurantId || !Number.isInteger(number)) return null;
  return get(
    'SELECT id, restaurant_id, table_number, label, size FROM restaurant_tables WHERE restaurant_id = ? AND table_number = ?',
    [restaurantId, number]
  );
};

export const reserveTableSlot = async ({ tableRowId, date, time, guestName, userId, partySize }) => {
  try {
    const result = await run(
      `INSERT INTO dining_reservations
       (restaurant_id, table_id, date, time, guest_name, user_id, party_size, created_at)
       VALUES ((SELECT restaurant_id FROM restaurant_tables WHERE id = ?), ?, ?, ?, ?, ?, ?, ?)`,
      [tableRowId, tableRowId, date, time, guestName, toId(userId), Number(partySize), now()]
    );
    return mapSlot({
      id: result.lastInsertRowid,
      reservation_id: result.lastInsertRowid,
      date,
      time,
      guest_name: guestName,
      user_id: toId(userId),
      party_size: Number(partySize)
    });
  } catch (error) {
    if (String(error?.code || '').includes('SQLITE_CONSTRAINT') || /UNIQUE constraint failed/i.test(String(error?.message || ''))) {
      return null;
    }
    throw error;
  }
};

export const getAllDiningReservations = async () => {
  const rows = await all(
    `SELECT dr.id, dr.restaurant_id, r.name AS restaurant_name, rt.table_number, rt.label AS table_label,
            dr.date, dr.time, dr.guest_name, dr.party_size, dr.user_id
     FROM dining_reservations dr
     JOIN restaurants r ON r.id = dr.restaurant_id
     JOIN restaurant_tables rt ON rt.id = dr.table_id
     ORDER BY dr.date ASC, dr.time ASC, dr.id ASC`
  );
  return rows.map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    tableId: row.table_number,
    tableLabel: row.table_label,
    date: row.date,
    time: row.time,
    guestName: row.guest_name,
    partySize: Number(row.party_size),
    userId: row.user_id ?? null
  }));
};

export const getDiningReservationsForUser = async (userValue) => {
  const userId = toId(userValue);
  if (!userId) return [];
  const rows = await all(
    `SELECT dr.id, r.name AS restaurant_name, rt.label AS table_label, dr.date, dr.time, dr.party_size
     FROM dining_reservations dr
     JOIN restaurants r ON r.id = dr.restaurant_id
     JOIN restaurant_tables rt ON rt.id = dr.table_id
     WHERE dr.user_id = ?
     ORDER BY dr.date ASC, dr.time ASC, dr.id ASC`,
    [userId]
  );
  return rows.map((row) => ({
    id: row.id,
    restaurantName: row.restaurant_name,
    tableLabel: row.table_label,
    date: row.date,
    time: row.time,
    partySize: Number(row.party_size)
  }));
};

export const cancelDiningReservation = async (reservationValue, { userId, isAdmin = false } = {}) => {
  const id = toId(reservationValue);
  if (!id) return false;
  const reservation = await get('SELECT * FROM dining_reservations WHERE id = ?', [id]);
  if (!reservation) return false;
  if (!isAdmin && Number(reservation.user_id) !== Number(userId)) return false;
  const result = await run('DELETE FROM dining_reservations WHERE id = ?', [id]);
  return result.changes > 0;
};

export const insertRestaurant = async (restaurant) => {
  const timestamp = now();
  return withTransaction(async (tx) => {
    const inserted = await tx.execute({
      sql: `INSERT INTO restaurants (name, cuisine, hours, description, image, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        restaurant.name,
        restaurant.cuisine,
        restaurant.hours || '',
        restaurant.description,
        restaurant.image,
        timestamp,
        timestamp
      ]
    });
    const restaurantId = Number(inserted.lastInsertRowid);
    for (const table of restaurant.tables || []) {
      const insertedTable = await tx.execute({
        sql: 'INSERT INTO restaurant_tables (restaurant_id, table_number, label, size) VALUES (?, ?, ?, ?)',
        args: [restaurantId, Number(table.id), table.label, Number(table.size)]
      });
      const tableRowId = Number(insertedTable.lastInsertRowid);
      for (const slot of table.bookedSlots || []) {
        await tx.execute({
          sql: `INSERT INTO dining_reservations
                (restaurant_id, table_id, date, time, guest_name, user_id, party_size, created_at)
                VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
          args: [restaurantId, tableRowId, slot.date, slot.time, slot.guestName, Number(slot.partySize), timestamp]
        });
      }
    }
    return restaurantId;
  });
};

export const countRestaurants = async () => {
  const row = await get('SELECT COUNT(*) AS count FROM restaurants');
  return Number(row?.count || 0);
};

export const clearRestaurants = async () => {
  await run('DELETE FROM dining_reservations');
  await run('DELETE FROM restaurant_tables');
  await run('DELETE FROM restaurants');
};
