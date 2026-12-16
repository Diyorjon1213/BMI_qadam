import * as profileService from '../services/profile.service.js';
import { profileUpdateSchema } from '../validators/schemas.js';

export async function getProfile(req, res) {
  try {
    const data = await profileService.getUserProfile(req.user.userId);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function updateProfile(req, res) {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri' });
  }
  try {
    const data = await profileService.updateUserProfile(req.user.userId, parsed.data);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}
