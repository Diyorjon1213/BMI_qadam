import * as videoService from '../services/video.service.js';

export async function listVideos(_req, res) {
  const data = await videoService.listVideoLessons();
  return res.json(data);
}

export async function addVideo(req, res) {
  try {
    const created = await videoService.createVideoLesson(req.user, req.body || {});
    return res.status(201).json(created);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function removeVideo(req, res) {
  const data = await videoService.deleteVideoLesson(String(req.params.id));
  return res.json(data);
}
