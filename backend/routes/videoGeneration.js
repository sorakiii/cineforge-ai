import express from 'express';
import {
  submitVideoTask,
  getVideoTaskStatus,
  cancelVideoTask,
  getProjectVideoTasks
} from '../services/videoGenerationService.js';
import { getAvailableVideoProviders } from '../services/providers/index.js';
import { getStoryboardSettings } from '../services/projectService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * GET /api/video-gen/providers
 * 获取可用的视频生成 Provider 列表
 */
router.get('/providers', asyncHandler(async (req, res) => {
  const providers = getAvailableVideoProviders();
  res.json(success(providers, '获取视频 Provider 列表成功'));
}));

/**
 * POST /api/video-gen
 * 提交视频生成任务
 * 
 * 请求体:
 * {
 *   "provider": "kling",
 *   "mode": "image-to-video",
 *   "prompt": "镜头从阴云俯冲而下...",
 *   "sourceImage": "data:image/png;base64,...",
 *   "options": {
 *     "duration": 5,
 *     "mode": "std"
 *   },
 *   "context": {
 *     "projectId": "xxx",
 *     "segmentId": "xxx",
 *     "shotId": "xxx",
 *     "source": "segment-video"
 *   }
 * }
 */
router.post('/', asyncHandler(async (req, res) => {
  const { provider, mode, prompt, sourceImage, options, context } = req.body;

  // 参数验证
  if (!provider) {
    throw error('provider 参数不能为空', 400);
  }
  if (!prompt) {
    throw error('prompt 参数不能为空', 400);
  }

  // 获取最终提示词（如果是视频生成，则添加全局提示词前缀）
  let finalPrompt = prompt;
  if (context?.projectId) {
    const settings = await getStoryboardSettings(context.projectId);
    if (settings?.globalPrompt) {
      finalPrompt = `${settings.globalPrompt}${prompt}`;
    }
  }

  // 提交任务
  const taskId = await submitVideoTask({
    provider,
    mode: mode || 'image-to-video',
    prompt: finalPrompt,
    sourceImage,
    options: options || {},
    context: context || {}
  });

  res.json(success({
    taskId,
    status: 'pending'
  }, '视频生成任务已提交'));
}));

/**
 * GET /api/video-gen/tasks
 * 获取项目的进行中视频任务
 * 
 * 查询参数:
 * - projectId: 项目ID（必填）
 */
router.get('/tasks', asyncHandler(async (req, res) => {
  const { projectId } = req.query;

  if (!projectId) {
    throw error('projectId 参数不能为空', 400);
  }

  const tasks = await getProjectVideoTasks(projectId);

  res.json(success(tasks, '获取项目视频任务成功'));
}));

/**
 * GET /api/video-gen/:taskId
 * 查询任务状态
 */
router.get('/:taskId', asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  // 排除特殊路由
  if (taskId === 'providers' || taskId === 'tasks') {
    return res.status(404).json(error('Not found', 404));
  }

  if (!taskId) {
    throw error('taskId 参数不能为空', 400);
  }

  const taskStatus = await getVideoTaskStatus(taskId);

  res.json(success(taskStatus, '获取任务状态成功'));
}));

/**
 * DELETE /api/video-gen/:taskId
 * 取消任务
 */
router.delete('/:taskId', asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  if (!taskId) {
    throw error('taskId 参数不能为空', 400);
  }

  await cancelVideoTask(taskId);

  res.json(success(null, '任务已取消'));
}));

export default router;
