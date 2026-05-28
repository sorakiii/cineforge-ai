import express from 'express';
import {
  getStoryboards,
  createStoryboard,
  getStoryboardById,
  updateStoryboard,
  deleteStoryboard
} from '../services/storyboardService.js';
import { generateFramesFromStoryboard } from '../services/parseService.js';
import { getProjectById } from '../services/projectService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * GET /api/storyboards?projectId=xxx
 * 获取分镜列表
 */
router.get('/', asyncHandler(async (req, res) => {
  const { projectId } = req.query;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const storyboards = await getStoryboards(projectId);
  res.json(success(storyboards, '获取分镜列表成功'));
}));

/**
 * POST /api/storyboards
 * 创建分镜
 */
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, episode, title, description } = req.body;
  
  if (!projectId || !episode || !title) {
    throw error('项目ID、集数和标题不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const storyboard = await createStoryboard(projectId, {
    episode,
    title,
    description
  });
  
  res.json(success(storyboard, '分镜创建成功'));
}));

/**
 * GET /api/storyboards/:id
 * 获取分镜详情
 */
router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId } = req.query;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const storyboard = await getStoryboardById(projectId, id);
  
  if (!storyboard) {
    throw error('分镜不存在', 404);
  }
  
  res.json(success(storyboard, '获取分镜详情成功'));
}));

/**
 * PUT /api/storyboards/:id
 * 更新分镜
 */
router.put('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId, episode, title, description } = req.body;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const updates = {};
  if (episode !== undefined) updates.episode = episode;
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  
  const storyboard = await updateStoryboard(projectId, id, updates);
  
  res.json(success(storyboard, '分镜更新成功'));
}));

/**
 * DELETE /api/storyboards/:id
 * 删除分镜
 */
router.delete('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId } = req.query;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await deleteStoryboard(projectId, id);
  
  res.json(success(null, '分镜删除成功'));
}));

/**
 * POST /api/storyboards/:id/generate-frames
 * 从剧本生成细化定帧（不保存）
 */
router.post('/:id/generate-frames', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId } = req.query;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const frames = await generateFramesFromStoryboard(projectId, id);
  
  res.json(success(frames, '生成定帧列表成功'));
}));

export default router;

