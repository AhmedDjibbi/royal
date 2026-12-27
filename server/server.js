import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'express-async-errors';
import connectDB, { isNeonDatabase } from './config/db.js';
import { isCacheActive } from './config/redis.js';
import roomRoutes from './routes/roomRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import diningRoutes from './routes/diningRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import authRoutes from './routes/authRoutes.js';

import { countRooms } from './models/Room.js';
import { countBookings } from './models/Booking.js';
import { countRestaurants } from './models/Restaurant.js';
import { countReviews } from './models/Review.js';
import { countReclamations } from './models/Reclamation.js';
import { countEvents } from './models/Event.js';
import { syncRoomNights } from './models/RoomNight.js';
import { seedSampleData } from './seed.js';

dotenv.config();

// 1. Setup Server App
const app = express();
const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-'))) {
  throw new Error('Set a unique JWT_SECRET of at least 32 characters before starting the API in production.');
}
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost,http://127.0.0.1')
  .split(',').map((origin) => origin.trim()).filter(Boolean);
const apiOrigin = process.env.API_PUBLIC_ORIGIN;
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", ...(apiOrigin && apiOrigin !== 'self' ? [apiOrigin] : [])],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"]
    }
  }
}));
if (!process.env.VERCEL) {
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      // Vite may choose any local port; allow loopback origins during development.
      if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin is not allowed by CORS.'));
    }
  }));
}

app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: true, limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false }));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/guest', authLimiter);

let databaseReady;
const initializeDatabase = () => {
  if (!databaseReady) {
    databaseReady = (async () => {
      await connectDB();
      // On Vercel the database is persisted in Neon Postgres. Seed an empty
      // database once and leave existing persisted records untouched.
      if (process.env.VERCEL) {
        await seedSampleData({ quiet: true });
        return;
      }
      await syncRoomNights();
    })().catch((error) => {
      databaseReady = undefined;
      throw error;
    });
  }
  return databaseReady;
};

app.use('/api', async (_req, _res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

// 3. API Mount points
app.use('/api/rooms', roomRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/dining', diningRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/events', eventRoutes);

// High-Level Diagnostic API Health Check Endpoint
app.get('/api/status', async (req, res) => {
  try {
    const counts = {
      rooms: await countRooms(),
      bookings: await countBookings(),
      restaurants: await countRestaurants(),
      events: await countEvents(),
      reviews: await countReviews(),
      reclamations: await countReclamations()
    };

    return res.status(200).json({
      status: 'Online',
      hotelName: 'Royal Thalassa Monastir',
      database: isNeonDatabase() ? 'PostgreSQL (Neon) Connected' : 'PostgreSQL Connected',
      redisCache: isCacheActive ? 'In-Memory Cache Active' : 'Fallback',
      databaseRecords: counts,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({
      status: 'Error',
      message: 'Failed to retrieve database counts',
      ...(process.env.NODE_ENV === 'development' ? { error: error.message } : {})
    });
  }
});

// Root friendly welcome view
app.get('/', (req, res) => {
  res.send('👑 Welcome to the Royal Thalassa Monastir Luxury Hotel Management MVC API Server.');
});

// 4. Centralized Error Handler
app.use((err, req, res, _next) => {
  console.error('💥 Server Exception caught:', err.stack);
  res.status(500).json({
    message: 'An unexpected internal error occurred on the luxury server.',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

// Vercel invokes the exported app as a function. Locally, keep the direct listener.
if (!process.env.VERCEL) {
  const startServer = async () => {
    await initializeDatabase();
    app.listen(PORT, () => {
      console.log(`👑 Royal Thalassa Monastir Server running on: http://localhost:${PORT}`);
      console.log(`📡 Health status details: http://localhost:${PORT}/api/status`);
    });
  };

  startServer().catch((error) => {
    console.error('Could not start the API server:', error.message);
    process.exitCode = 1;
  });
}

export default app;
