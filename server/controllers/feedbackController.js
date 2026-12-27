import { createReview, listApprovedReviews } from '../models/Review.js';
import { createReclamation, findReclamationById, listReclamations, updateReclamation } from '../models/Reclamation.js';
import { cacheGet, cacheSet, cacheFlush } from '../config/redis.js';
import { sendServerError } from '../utils/httpErrors.js';

// GET all approved reviews (Cached)
export const getReviews = async (req, res) => {
  try {
    const cacheKey = 'rt:reviews';

    // 1. Try reading cache
    const cachedData = await cacheGet(cacheKey);
    if (cachedData) {
      return res.status(200).json({ source: 'In-Memory Cache', data: cachedData });
    }

    // 2. Query PostgreSQL for approved reviews
    const reviews = await listApprovedReviews();

    // 3. Save queried data to cache
    await cacheSet(cacheKey, reviews, 3600);

    return res.status(200).json({ source: 'PostgreSQL Database', data: reviews });
  } catch (error) {
    return sendServerError(res, 'Error loading reviews.', error);
  }
};

// POST add new review -> Clear Cache
export const addReview = async (req, res) => {
  try {
    const { rating, category, comment } = req.body;

    if (!rating || !category || !comment) {
      return res.status(400).json({ message: 'Missing feedback parameters.' });
    }
    if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5
      || !['Overall', 'Service', 'Dining', 'Rooms'].includes(category)
      || String(comment).trim().length > 2000) {
      return res.status(400).json({ message: 'Review rating, category, or comment is invalid.' });
    }

    const newReview = await createReview({
      guestName: req.user.name,
      rating: parseInt(rating, 10),
      category,
      comment,
      approved: true // Auto-approved for seamless demo
    });

    // Invalidate reviews cache
    await cacheFlush('rt:reviews');

    return res.status(201).json({
      message: 'Review posted successfully. Thank you for your feedback!',
      review: newReview
    });
  } catch (error) {
    return sendServerError(res, 'Error adding review.', error);
  }
};

// GET all reclamations (Private to user or admin dashboard, no cache)
export const getReclamations = async (req, res) => {
  try {
    const reclamations = await listReclamations({
      userId: req.user.role === 'admin' ? null : req.user.id
    });
    return res.status(200).json({ reclamations });
  } catch (error) {
    return sendServerError(res, 'Error loading complaint tickets.', error);
  }
};

// POST lodge new reclamation
export const addReclamation = async (req, res) => {
  try {
    const { roomNumber, category, urgency, description } = req.body;
    const guestRoom = req.user.roomNumber || roomNumber;

    if (!guestRoom || !category || !urgency || !description) {
      return res.status(400).json({ message: 'Missing complaint ticket parameters.' });
    }
    if (!['Maintenance', 'Housekeeping', 'Rooms', 'Dining', 'Other'].includes(category)
      || !['Low', 'Medium', 'High'].includes(urgency)
      || String(description).trim().length < 5 || String(description).trim().length > 2000) {
      return res.status(400).json({ message: 'Service request details are invalid.' });
    }

    const newTicket = await createReclamation({
      guestName: req.user.name,
      userId: req.user.id,
      roomNumber: guestRoom,
      category,
      urgency,
      description
    });

    return res.status(201).json({
      message: 'Complaint logged successfully. The hotel administration will respond shortly.',
      ticket: newTicket
    });
  } catch (error) {
    return sendServerError(res, 'Error lodging complaint.', error);
  }
};

// PUT resolve reclamation ticket (Admin)
export const resolveReclamation = async (req, res) => {
  try {
    const { id } = req.params;
    const { response, status } = req.body;

    if (!status) {
      return res.status(400).json({ message: 'A processing status is required.' });
    }
    if (!['Pending', 'In Progress', 'Resolved'].includes(status)) {
      return res.status(400).json({ message: 'Processing status is invalid.' });
    }

    const existing = await findReclamationById(id);
    if (!existing) {
      return res.status(404).json({ message: 'Complaint ticket not found.' });
    }

    const ticket = await updateReclamation(existing.id, { status, response });

    return res.status(200).json({
      message: 'Complaint ticket status adjusted successfully.',
      ticket
    });
  } catch (error) {
    return sendServerError(res, 'Error updating complaint ticket.', error);
  }
};
