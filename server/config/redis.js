// Lightweight in-process cache with TTL. Redis is no longer required.
const cache = new Map();
let isCacheActive = true;

const readEntry = (key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

export const cacheSet = async (key, value, durationSeconds = 3600) => {
  cache.set(key, {
    value: JSON.parse(JSON.stringify(value)),
    expiresAt: Date.now() + durationSeconds * 1000
  });
  return true;
};

export const cacheGet = async (key) => {
  const value = readEntry(key);
  return value === undefined ? null : value;
};

export const cacheFlush = async (key) => {
  cache.delete(key);
  return true;
};

export { isCacheActive };
export const isRedisConnected = isCacheActive;
export default cache;
