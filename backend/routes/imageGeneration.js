import express from 'express';
import {
  submitTask,
  getTaskStatus,
  cancelTask
} from '../services/imageGenerationService.js';
import { getAvailableProviders } from '../services/providers/index.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * GET /api/image-gen/providers
 * 获取可用的图片生成 Provider 列表
 */
router.get('/providers', asyncHandler(async (req, res) => {
  const providers = getAvailableProviders();
  res.json(success(providers, '获取 Provider 列表成功'));
}));

/**
 * POST /api/image-gen
 * 提交图片生成任务
 * 
 * 请求体:
 * {
 *   "provider": "gemini-3-pro",
 *   "mode": "text-to-image",
 *   "prompt": "A cute cat...",
 *   "referenceImages": [],
 *   "options": {
 *     "aspectRatio": "1:1",
 *     "resolution": "2k"
 *   },
 *   "context": {
 *     "projectId": "xxx",
 *     "source": "character-front"
 *   }
 * }
 */
router.post('/', asyncHandler(async (req, res) => {
  const { provider, mode, prompt, referenceImages, options, context } = req.body;

  // 参数验证
  if (!provider) {
    throw error('provider 参数不能为空', 400);
  }
  if (!mode) {
    throw error('mode 参数不能为空', 400);
  }
  if (!prompt) {
    throw error('prompt 参数不能为空', 400);
  }

  // 提交任务
  const taskId = await submitTask({
    provider,
    mode,
    prompt,
    referenceImages: referenceImages || [],
    options: options || {},
    context: context || {}
  });

  res.json(success({
    taskId,
    status: 'pending'
  }, '任务提交成功'));
}));

/**
 * GET /api/image-gen/:taskId
 * 查询任务状态
 */
router.get('/:taskId', asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  if (!taskId) {
    throw error('taskId 参数不能为空', 400);
  }

  const taskStatus = await getTaskStatus(taskId);

  res.json(success(taskStatus, '获取任务状态成功'));
}));

/**
 * DELETE /api/image-gen/:taskId
 * 取消任务
 */
router.delete('/:taskId', asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  if (!taskId) {
    throw error('taskId 参数不能为空', 400);
  }

  await cancelTask(taskId);

  res.json(success(null, '任务已取消'));
}));

export default router;

