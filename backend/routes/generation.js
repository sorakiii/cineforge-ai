import express from 'express';
import {
  createFrame,
  getFrameById,
  updateFrame,
  createFramesBatch
} from '../services/storyboardService.js';
import {
  generatePrompt,
  generateImage
} from '../services/generationService.js';
import { getProjectById, getStoryboardSettings } from '../services/projectService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * POST /api/frames
 * 创建定帧
 */
router.post('/', asyncHandler(async (req, res) => {
  const { projectId, storyboardId, sequence, name, description } = req.body;
  
  if (!projectId || !storyboardId || !sequence || !name) {
    throw error('项目ID、分镜ID、序号和名称不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const frame = await createFrame(projectId, storyboardId, {
    sequence,
    name,
    description
  });
  
  res.json(success(frame, '定帧创建成功'));
}));

/**
 * GET /api/frames/:id
 * 获取定帧详情
 */
router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId, storyboardId } = req.query;
  
  if (!projectId || !storyboardId) {
    throw error('项目ID和分镜ID不能为空', 400);
  }
  
  const frame = await getFrameById(projectId, storyboardId, id);
  
  if (!frame) {
    throw error('定帧不存在', 404);
  }
  
  res.json(success(frame, '获取定帧详情成功'));
}));

/**
 * POST /api/frames/:id/generate-prompt
 * 生成提示词（使用AI）
 */
router.post('/:id/generate-prompt', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId, storyboardId, context } = req.body;
  
  if (!projectId || !storyboardId) {
    throw error('项目ID和分镜ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const prompt = await generatePrompt(projectId, id, context || {});
  
  // 更新定帧的提示词
  await updateFrame(projectId, storyboardId, id, { prompt });
  
  res.json(success({ prompt }, '提示词生成成功'));
}));

/**
 * POST /api/frames/:id/generate-image
 * 生成图片（异步任务）
 */
router.post('/:id/generate-image', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { projectId, storyboardId, prompt, provider, referenceImages, aspectRatio, resolution } = req.body;
  
  if (!projectId || !storyboardId) {
    throw error('项目ID和分镜ID不能为空', 400);
  }
  
  if (!prompt) {
    throw error('提示词不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  // 获取全局提示词并拼接到原始提示词前面
  const settings = await getStoryboardSettings(projectId);
  const finalPrompt = settings?.globalPrompt 
    ? `${settings.globalPrompt}${prompt}` 
    : prompt;
  
  const result = await generateImage(projectId, storyboardId, id, finalPrompt, {
    provider,
    referenceImages,
    aspectRatio,
    resolution,
  });
  
  res.json(success({
    taskId: result.taskId,
    status: result.status
  }, '图片生成任务已提交'));
}));

/**
 * POST /api/frames/batch
 * 批量创建定帧
 */
router.post('/batch', asyncHandler(async (req, res) => {
  const { projectId, storyboardId, frames } = req.body;
  
  if (!projectId || !storyboardId) {
    throw error('项目ID和分镜ID不能为空', 400);
  }
  
  if (!Array.isArray(frames) || frames.length === 0) {
    throw error('定帧列表不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const createdFrames = await createFramesBatch(projectId, storyboardId, frames);
  
  res.json(success(createdFrames, '批量创建定帧成功'));
}));

export default router;
