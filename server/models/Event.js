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

const mapEvent = (row, registrations = []) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    type: row.type,
    category: row.category,
    description: row.description,
    date: row.date,
    time: row.time,
    price: Number(row.price),
    capacity: Number(row.capacity),
    registered: safeParseArray(row.registered),
    registrations: registrations.map((registration) => ({
      _id: registration.id,
      id: registration.id,
      userId: registration.user_id,
      guestName: registration.guest_name,
      registeredAt: registration.registered_at
    })),
    image: row.image,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

const attachRegistrations = async (rows) => {
  if (!rows.length) return [];
  const registrations = await all('SELECT * FROM event_registrations ORDER BY id ASC');
  const byEvent = new Map();
  for (const registration of registrations) {
    if (!byEvent.has(registration.event_id)) byEvent.set(registration.event_id, []);
    byEvent.get(registration.event_id).push(registration);
  }
  return rows.map((row) => mapEvent(row, byEvent.get(row.id) || []));
};

export const listEvents = async () => {
  const rows = await all('SELECT * FROM events ORDER BY date ASC, id ASC');
  return attachRegistrations(rows);
};

export const getEventById = async (value) => {
  const id = toId(value);
  if (!id) return null;
  const row = await get('SELECT * FROM events WHERE id = $1', [id]);
  if (!row) return null;
  const registrations = await all('SELECT * FROM event_registrations WHERE event_id = $1 ORDER BY id ASC', [id]);
  return mapEvent(row, registrations);
};

export const registerForEvent = async (eventValue, user) => {
  const eventId = toId(eventValue);
  const userId = toId(user?.id ?? user?._id);
  if (!eventId) return { status: 'not_found' };
  if (!userId) return { status: 'account_required' };

  return withTransaction(async (tx) => {
    const eventRow = await tx.get('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    if (!eventRow) return { status: 'not_found' };

    const registrationRows = await tx.all('SELECT * FROM event_registrations WHERE event_id = $1', [eventId]);

    const registered = safeParseArray(eventRow.registered);
    if (registrationRows.some((registration) => Number(registration.user_id) === userId)
      || (!registrationRows.length && registered.includes(user.name))) {
      return { status: 'already' };
    }

    const registeredCount = Math.max(registered.length, registrationRows.length);
    if (registeredCount >= Number(eventRow.capacity)) return { status: 'capacity' };

    await tx.run(
      'INSERT INTO event_registrations (event_id, user_id, guest_name, registered_at) VALUES ($1, $2, $3, $4)',
      [eventId, userId, user.name, now()]
    );
    if (!registered.includes(user.name)) {
      registered.push(user.name);
    }
    await tx.run(
      'UPDATE events SET registered = $1, updated_at = $2 WHERE id = $3',
      [JSON.stringify(registered), now(), eventId]
    );
    return { status: 'ok' };
  });
};

export const createEvent = async (event) => {
  const timestamp = now();
  const inserted = await get(
    `INSERT INTO events (name, type, category, description, date, time, price, capacity, registered, image, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING id`,
    [
      String(event.name).trim(),
      event.type,
      event.category || 'General',
      String(event.description).trim(),
      event.date,
      event.time,
      Number(event.price),
      Number(event.capacity),
      JSON.stringify(Array.isArray(event.registered) ? event.registered : []),
      event.image,
      timestamp,
      timestamp
    ]
  );
  return getEventById(inserted.id);
};

export const countEvents = async () => {
  const row = await get('SELECT COUNT(*)::int AS count FROM events');
  return Number(row?.count || 0);
};

export const clearEvents = async () => {
  await run('DELETE FROM event_registrations');
  await run('DELETE FROM events');
};
