import bcrypt from 'bcryptjs';
import { createGuestUser, findAdminByEmail, findGuestByUsername, updateGuestUser } from '../models/User.js';
import { isUniqueError } from '../config/db.js';
import { createAccessToken } from '../middleware/auth.js';
import { validateGuestAccess, validateLogin } from '../utils/authRules.js';

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username || null,
  roomNumber: user.roomNumber ?? null,
  email: user.email || null,
  role: user.role
});

export const guestAccess = async (req, res) => {
  try {
    const validation = validateGuestAccess(req.body);
    if (validation.error) return res.status(400).json({ message: validation.error });
    const { username, roomNumber } = validation.value;

    let user = await findGuestByUsername(username);
    if (!user) {
      try {
        user = await createGuestUser({
          name: username,
          username,
          roomNumber
        });
      } catch (createError) {
        if (isUniqueError(createError)) {
          return res.status(409).json({ message: 'That name is already in use. Add your surname to keep accounts distinct.' });
        }
        throw createError;
      }
    } else {
      user = await updateGuestUser(user.id, { name: username, roomNumber });
    }

    return res.json({ user: publicUser(user), token: createAccessToken(user) });
  } catch {
    return res.status(500).json({ message: 'Could not open your guest account.' });
  }
};

export const login = async (req, res) => {
  const validation = validateLogin(req.body);
  if (validation.error) return res.status(401).json({ message: validation.error });
  const { email, password } = validation.value;
  const user = await findAdminByEmail(email);

  if (!user || user.role !== 'admin' || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }

  return res.json({ user: publicUser(user), token: createAccessToken(user) });
};

export const currentUser = (req, res) => res.json({ user: publicUser(req.user) });
