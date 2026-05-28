/**
 * 场次(Segments)路由
 * 提供分镜生成、提示词生成、定帧工作台等场次相关接口
 */

import express from 'express';
import {
  generateShotList,
  batchGeneratePrompts,
  regenerateSinglePrompt
} from '../services/scriptAnalysisService.js';
import {
  getSegmentFrameData,
  updateShotConfig,
  enhanceShotPrompt,
  getSegmentShotImages,
  getSegmentShotVideos,
  updateShotVideoConfig,
  updateFrameVideoConfig,
  getAllSegmentsFrameData,
  getAllSegmentsVideoData,
  saveCroppedImages,
  deleteCroppedImage,
  updateSelectedFrames,
  saveExtendedImage,
  generateExtendedImage
} from '../services/segmentFrameService.js';
import { updateSegment } from '../services/scriptStructureService.js';
import { submitTask } from '../services/imageGenerationService.js';
import { getProjectById, getStoryboardSettings } from '../services/projectService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * POST /api/segments/generate-shots
 * 生成分镜列表和空间拓扑
 * 生成完成后直接更新 segments.json 文件
 */
router.post('/generate-shots', asyncHandler(async (req, res) => {
  const { projectId, segmentId, segmentTitle, segmentContent } = req.body;
  
  if (!segmentTitle || !segmentContent) {
    throw error('场次标题和内容不能为空', 400);
  }
  
  const result = await generateShotList(segmentTitle, segmentContent);
  
  // 如果提供了 projectId 和 segmentId，则直接更新 segments.json
  if (projectId && segmentId) {
    await updateSegment(projectId, segmentId, {
      sceneMap: result.sceneMap,
      shots: result.shots,
      status: 'DRAFTING_SHOTS'
    });
  }
  
  res.json(success(result, '分镜生成成功'));
}));

/**
 * POST /api/segments/batch-prompts
 * 批量生成渲染提示词
 */
router.post('/batch-prompts', asyncHandler(async (req, res) => {
  const { shots, sceneMap } = req.body;
  
  if (!shots || !Array.isArray(shots) || shots.length === 0) {
    throw error('分镜列表不能为空', 400);
  }
  
  if (!sceneMap) {
    throw error('场景拓扑不能为空', 400);
  }
  
  const result = await batchGeneratePrompts(shots, sceneMap);
  res.json(success(result, '提示词生成成功'));
}));

/**
 * POST /api/segments/regenerate-prompt
 * 重新生成单个分镜的渲染提示词
 */
router.post('/regenerate-prompt', asyncHandler(async (req, res) => {
  const { shot, sceneMap } = req.body;
  
  if (!shot) {
    throw error('分镜数据不能为空', 400);
  }
  
  if (!sceneMap) {
    throw error('场景拓扑不能为空', 400);
  }
  
  const result = await regenerateSinglePrompt(shot, sceneMap);
  res.json(success(result, '提示词重新生成成功'));
}));

// ==================== 定帧工作台相关接口 ====================

/**
 * GET /api/segments/projects/:projectId/segments/:segmentId/frame-data
 * 获取 Segment 的定帧数据
 */
router.get('/projects/:projectId/segments/:segmentId/frame-data', asyncHandler(async (req, res) => {
  const { projectId, segmentId } = req.params;
  
  if (!projectId || !segmentId) {
    throw error('项目ID和Segment ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const data = await getSegmentFrameData(projectId, segmentId);
  res.json(success(data, '获取定帧数据成功'));
}));

/**
 * PUT /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/config
 * 更新单个 shot 的配置
 */
router.put('/projects/:projectId/segments/:segmentId/shots/:shotId/config', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { config } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!config) {
    throw error('配置数据不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await updateShotConfig(projectId, segmentId, shotId, config);
  res.json(success({ success: true }, '配置更新成功'));
}));

/**
 * POST /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/enhance
 * AI 增强提示词
 */
router.post('/projects/:projectId/segments/:segmentId/shots/:shotId/enhance', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { currentPrompt } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!currentPrompt) {
    throw error('当前提示词不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const enhancedPrompt = await enhanceShotPrompt(projectId, segmentId, shotId, currentPrompt);
  res.json(success({ enhancedPrompt }, '提示词增强成功'));
}));

/**
 * POST /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/generate-image
 * 生成图片
 */
router.post('/projects/:projectId/segments/:segmentId/shots/:shotId/generate-image', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { prompt, provider, referenceImages, aspectRatio, resolution } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!prompt) {
    throw error('提示词不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  // 获取分镜配置（全局提示词和图片比例）
  const settings = await getStoryboardSettings(projectId);
  const finalPrompt = settings?.globalPrompt 
    ? `${settings.globalPrompt}${prompt}` 
    : prompt;
  
  // 获取图片比例配置，优先使用分镜配置中的值
  const configAspectRatio = settings?.aspectRatio || '16:9';
  // 根据比例确定尺寸（与 imageProviders.js 中 seedream-4-5 的 sizePresets 保持一致）
  const sizeMap = {
    '16:9': '2560x1440',
    '9:16': '1440x2560'
  };
  const size = sizeMap[configAspectRatio] || '2560x1440';
  
  // 确定生成模式
  const mode = (referenceImages && referenceImages.length > 0) ? 'image-edit' : 'text-to-image';
  
  // 提交图片生成任务
  const taskId = await submitTask({
    provider: provider || 'seedream-4-5',
    mode,
    prompt: finalPrompt,
    referenceImages: referenceImages || [],
    options: {
      aspectRatio: configAspectRatio,
      resolution: resolution || '2k',
      size: size,
      enableBase64Output: true
    },
    context: {
      source: 'segment-frame',
      projectId,
      segmentId,
      shotId
    }
  });
  
  res.json(success({
    taskId,
    status: 'pending'
  }, '图片生成任务已提交'));
}));

// ==================== 视频工作台相关接口 ====================

/**
 * GET /api/segments/projects/:projectId/segments/:segmentId/shots/images
 * 获取 Segment 所有 shot 的图片列表
 */
router.get('/projects/:projectId/segments/:segmentId/shots/images', asyncHandler(async (req, res) => {
  const { projectId, segmentId } = req.params;
  
  if (!projectId || !segmentId) {
    throw error('项目ID和Segment ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const images = await getSegmentShotImages(projectId, segmentId);
  res.json(success(images, '获取 shot 图片列表成功'));
}));

/**
 * GET /api/segments/projects/:projectId/segments/:segmentId/shots/videos
 * 获取 Segment 所有 shot 的视频列表
 */
router.get('/projects/:projectId/segments/:segmentId/shots/videos', asyncHandler(async (req, res) => {
  const { projectId, segmentId } = req.params;
  
  if (!projectId || !segmentId) {
    throw error('项目ID和Segment ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const videos = await getSegmentShotVideos(projectId, segmentId);
  res.json(success(videos, '获取 shot 视频列表成功'));
}));

/**
 * PUT /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/video-config
 * 更新单个 shot 的视频生成配置（旧版，兼容）
 */
router.put('/projects/:projectId/segments/:segmentId/shots/:shotId/video-config', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { config } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!config) {
    throw error('配置数据不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await updateShotVideoConfig(projectId, segmentId, shotId, config);
  res.json(success({ success: true }, '视频配置更新成功'));
}));

/**
 * PUT /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/frames/:frameId/video-config
 * 更新单个定帧的视频生成配置（新版，支持 frame 级别独立配置）
 */
router.put('/projects/:projectId/segments/:segmentId/shots/:shotId/frames/:frameId/video-config', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId, frameId } = req.params;
  const { config } = req.body;
  
  if (!projectId || !segmentId || !shotId || !frameId) {
    throw error('项目ID、Segment ID、Shot ID和Frame ID不能为空', 400);
  }
  
  if (!config) {
    throw error('配置数据不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await updateFrameVideoConfig(projectId, segmentId, shotId, frameId, config);
  res.json(success({ success: true }, '定帧视频配置更新成功'));
}));

// ==================== 定帧管理面板相关接口 ====================

/**
 * GET /api/segments/projects/:projectId/all-frames
 * 获取项目所有分镜的定帧数据汇总
 */
router.get('/projects/:projectId/all-frames', asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const data = await getAllSegmentsFrameData(projectId);
  res.json(success(data, '获取所有分镜定帧数据成功'));
}));

/**
 * GET /api/segments/projects/:projectId/all-videos
 * 获取项目所有分镜的视频数据（供视频管理面板使用）
 */
router.get('/projects/:projectId/all-videos', asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const data = await getAllSegmentsVideoData(projectId);
  res.json(success(data, '获取所有分镜视频数据成功'));
}));

/**
 * POST /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/crop
 * 保存裁剪后的图片
 */
router.post('/projects/:projectId/segments/:segmentId/shots/:shotId/crop', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { images } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!images || !Array.isArray(images) || images.length === 0) {
    throw error('图片数据不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await saveCroppedImages(projectId, segmentId, shotId, images);
  res.json(success(result, '裁剪图片保存成功'));
}));

/**
 * DELETE /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/crop/:cropId
 * 删除裁剪图片
 */
router.delete('/projects/:projectId/segments/:segmentId/shots/:shotId/crop/:cropId', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId, cropId } = req.params;
  
  if (!projectId || !segmentId || !shotId || !cropId) {
    throw error('参数不完整', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await deleteCroppedImage(projectId, segmentId, shotId, cropId);
  res.json(success({ success: true }, '裁剪图片删除成功'));
}));

/**
 * PUT /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/selected-frames
 * 更新选中的定帧（多选）
 */
router.put('/projects/:projectId/segments/:segmentId/shots/:shotId/selected-frames', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { selectedFrames } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!selectedFrames || !Array.isArray(selectedFrames)) {
    throw error('selectedFrames 必须是数组', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await updateSelectedFrames(projectId, segmentId, shotId, selectedFrames);
  res.json(success({ success: true }, '定帧选择更新成功'));
}));

/**
 * POST /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/extend
 * 保存延展图（AI 生成的故事板图片）
 */
router.post('/projects/:projectId/segments/:segmentId/shots/:shotId/extend', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { image } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!image) {
    throw error('图片数据不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await saveExtendedImage(projectId, segmentId, shotId, image);
  res.json(success(result, '延展图保存成功'));
}));

/**
 * POST /api/segments/projects/:projectId/segments/:segmentId/shots/:shotId/generate-extend
 * 生成延展图（AI 故事板生成）
 * 根据参考图片方向自动选择横图/竖图提示词
 */
router.post('/projects/:projectId/segments/:segmentId/shots/:shotId/generate-extend', asyncHandler(async (req, res) => {
  const { projectId, segmentId, shotId } = req.params;
  const { referenceImage } = req.body;
  
  if (!projectId || !segmentId || !shotId) {
    throw error('项目ID、Segment ID和Shot ID不能为空', 400);
  }
  
  if (!referenceImage) {
    throw error('参考图片不能为空', 400);
  }
  
  const project = await getProjectById(projectId);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await generateExtendedImage(projectId, segmentId, shotId, referenceImage);
  res.json(success({
    taskId: result.taskId,
    status: 'pending'
  }, '延展图生成任务已提交'));
}));

export default router;

