import * as projectService from '../services/project.service.js';

export async function completeGame(req, res) {
  try {
    const data = await projectService.completeGame(req.user.userId, req.body || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function listProjects(req, res) {
  const data = await projectService.listUserProjects(req.user.userId);
  return res.json(data);
}

export async function saveProject(req, res) {
  const data = await projectService.saveUserProject(req.user.userId, req.body || {});
  return res.status(201).json(data);
}

export async function leaderboard(_req, res) {
  const data = await projectService.getLeaderboard();
  return res.json(data);
}
