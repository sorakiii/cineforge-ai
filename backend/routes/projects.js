import express from 'express';
import multer from 'multer';
import {
  createProject,
  getProjectList,
  getProjectById,
  updateProject,
  deleteProject,
  getProjectStats,
  getStoryboardSettings,
  updateStoryboardSettings
} from '../services/projectService.js';
import {
  getCharacters,
  getScenes,
  getItems,
  uploadScript,
  getScriptInfo,
  getScriptContent,
  generateStoryboards,
  extractCharactersFromScript,
  extractScenesFromScript,
  extractItemsFromScript,
  addCharacters,
  addScenes,
  addItems,
  getCharacterById,
  deleteCharacter,
  updateCharacter,
  getSceneById,
  deleteScene,
  updateScene,
  saveCroppedImage,
  saveCroppedImages,
  saveSceneCroppedImages
} from '../services/parseService.js';
import {
  getStoryboards,
  createStoryboard
} from '../services/storyboardService.js';
import {
  generateCharacterFrontImage,
  generateCharacterTurnaround,
  generateSceneMainImage,
  generateSceneMultiAngle
} from '../services/generationService.js';
import {
  getScriptStructure,
  saveScriptStructure
} from '../services/scriptStructureService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * 解码 multer 中的中文文件名
 * multer 使用 latin1 编码，需要转换为 utf8
 */
function decodeFileName(fileName) {
  try {
    return Buffer.from(fileName, 'latin1').toString('utf8');
  } catch (error) {
    return fileName;
  }
}

// 配置 multer 用于文件上传（内存存储）
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.txt', '.md', '.docx'];
    // 解码文件名以正确获取扩展名
    const decodedName = decodeFileName(file.originalname);
    const fileExt = decodedName.toLowerCase().match(/\.[^.]+$/)?.[0];
    if (allowedExtensions.includes(fileExt)) {
      // 将解码后的文件名存储在 file 对象上供后续使用
      file.decodedOriginalname = decodedName;
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持 .txt、.md 和 .docx 格式'), false);
    }
  }
});

/**
 * POST /api/projects
 * 创建项目
 */
router.post('/', asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  
  if (!name) {
    throw error('项目名称不能为空', 400);
  }
  
  const project = await createProject(name, description || '');
  
  res.json(success(project, '项目创建成功'));
}));

/**
 * GET /api/projects
 * 获取项目列表
 */
router.get('/', asyncHandler(async (req, res) => {
  const projects = await getProjectList();
  res.json(success(projects, '获取项目列表成功'));
}));

/**
 * GET /api/projects/:id
 * 获取项目详情
 */
router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  res.json(success(project, '获取项目详情成功'));
}));

/**
 * DELETE /api/projects/:id
 * 删除项目
 */
router.delete('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await deleteProject(id);
  res.json(success(null, '项目删除成功'));
}));

/**
 * POST /api/projects/:id/generate-storyboards
 * AI 生成分镜列表
 */
router.post('/:id/generate-storyboards', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const storyboards = await generateStoryboards(id);
  res.json(success(storyboards, '分镜生成成功'));
}));

/**
 * POST /api/projects/:id/extract/characters
 * AI 提取角色列表（不保存）
 */
router.post('/:id/extract/characters', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const characters = await extractCharactersFromScript(id);
  res.json(success(characters, '角色提取成功'));
}));

/**
 * POST /api/projects/:id/extract/scenes
 * AI 提取场景列表（不保存）
 */
router.post('/:id/extract/scenes', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const scenes = await extractScenesFromScript(id);
  res.json(success(scenes, '场景提取成功'));
}));

/**
 * POST /api/projects/:id/extract/items
 * AI 提取道具列表（不保存）
 */
router.post('/:id/extract/items', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const items = await extractItemsFromScript(id);
  res.json(success(items, '道具提取成功'));
}));

/**
 * GET /api/projects/:id/characters
 * 获取角色列表
 */
router.get('/:id/characters', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const characters = await getCharacters(id);
  res.json(success(characters, '获取角色列表成功'));
}));

/**
 * POST /api/projects/:id/characters
 * 批量添加角色
 */
router.post('/:id/characters', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { characters } = req.body;
  
  if (!characters || !Array.isArray(characters)) {
    throw error('角色列表不能为空', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const addedCharacters = await addCharacters(id, characters);
  res.json(success(addedCharacters, '角色添加成功'));
}));

/**
 * GET /api/projects/:id/scenes
 * 获取场景列表
 */
router.get('/:id/scenes', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const scenes = await getScenes(id);
  res.json(success(scenes, '获取场景列表成功'));
}));

/**
 * POST /api/projects/:id/scenes
 * 批量添加场景
 */
router.post('/:id/scenes', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { scenes } = req.body;
  
  if (!scenes || !Array.isArray(scenes)) {
    throw error('场景列表不能为空', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const addedScenes = await addScenes(id, scenes);
  res.json(success(addedScenes, '场景添加成功'));
}));

/**
 * PUT /api/projects/:id/scenes/:sceneId
 * 更新场景信息
 */
router.put('/:id/scenes/:sceneId', asyncHandler(async (req, res) => {
  const { id, sceneId } = req.params;
  const { description, name, settings } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const updatedScene = await updateScene(id, sceneId, { description, name, settings });
  res.json(success(updatedScene, '场景更新成功'));
}));

/**
 * DELETE /api/projects/:id/scenes/:sceneId
 * 删除场景
 */
router.delete('/:id/scenes/:sceneId', asyncHandler(async (req, res) => {
  const { id, sceneId } = req.params;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await deleteScene(id, sceneId);
  res.json(success(null, '场景删除成功'));
}));

/**
 * POST /api/projects/:id/scenes/:sceneId/generate-main
 * 生成场景主图（异步任务）
 */
router.post('/:id/scenes/:sceneId/generate-main', asyncHandler(async (req, res) => {
  const { id, sceneId } = req.params;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await generateSceneMainImage(id, sceneId);
  res.json(success({
    taskId: result.taskId,
    status: result.status
  }, '场景主图生成任务已提交'));
}));

/**
 * POST /api/projects/:id/scenes/:sceneId/generate-multi-angle
 * 生成多角度场景图（异步任务）
 */
router.post('/:id/scenes/:sceneId/generate-multi-angle', asyncHandler(async (req, res) => {
  const { id, sceneId } = req.params;
  const { skipCopy } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await generateSceneMultiAngle(id, sceneId, { skipCopy });
  res.json(success({
    taskId: result.taskId,
    status: result.status
  }, '多角度场景图生成任务已提交'));
}));

/**
 * GET /api/projects/:id/items
 * 获取道具列表
 */
router.get('/:id/items', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const items = await getItems(id);
  res.json(success(items, '获取道具列表成功'));
}));

/**
 * POST /api/projects/:id/items
 * 批量添加道具
 */
router.post('/:id/items', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { items } = req.body;
  
  if (!items || !Array.isArray(items)) {
    throw error('道具列表不能为空', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const addedItems = await addItems(id, items);
  res.json(success(addedItems, '道具添加成功'));
}));

/**
 * GET /api/projects/:id/storyboards
 * 获取分镜列表
 */
router.get('/:id/storyboards', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const storyboards = await getStoryboards(id);
  res.json(success(storyboards, '获取分镜列表成功'));
}));

/**
 * POST /api/projects/:id/storyboards
 * 创建分镜
 */
router.post('/:id/storyboards', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { episode, title, description } = req.body;
  
  if (!episode || !title) {
    throw error('集数和标题不能为空', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const storyboard = await createStoryboard(id, { episode, title, description });
  res.json(success(storyboard, '分镜创建成功'));
}));

/**
 * GET /api/projects/:id/stats
 * 获取项目统计信息
 */
router.get('/:id/stats', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const stats = await getProjectStats(id);
  res.json(success(stats, '获取项目统计成功'));
}));

/**
 * POST /api/projects/:id/script/upload
 * 上传剧本文件
 */
router.post('/:id/script/upload', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      // multer 错误处理
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: '文件大小不能超过 10MB'
          });
        }
      }
      return res.status(400).json({
        success: false,
        message: err.message || '文件上传失败'
      });
    }
    next();
  });
}, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  if (!req.file) {
    throw error('请选择要上传的文件', 400);
  }
  
  const result = await uploadScript(id, req.file);
  res.json(success(result, '剧本上传成功'));
}));

/**
 * GET /api/projects/:id/script
 * 获取剧本内容和文件信息
 */
router.get('/:id/script', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const scriptInfo = await getScriptInfo(id);
  const scriptContent = scriptInfo ? await getScriptContent(id) : null;
  
  res.json(success({
    info: scriptInfo,
    content: scriptContent
  }, '获取剧本信息成功'));
}));

/**
 * PUT /api/projects/:id/characters/:characterId
 * 更新角色信息
 */
router.put('/:id/characters/:characterId', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  const { description, name, settings } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const updatedCharacter = await updateCharacter(id, characterId, { description, name, settings });
  res.json(success(updatedCharacter, '角色更新成功'));
}));

/**
 * DELETE /api/projects/:id/characters/:characterId
 * 删除角色
 */
router.delete('/:id/characters/:characterId', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  await deleteCharacter(id, characterId);
  res.json(success(null, '角色删除成功'));
}));

/**
 * POST /api/projects/:id/characters/:characterId/generate-front
 * 生成角色正面图（异步任务）
 */
router.post('/:id/characters/:characterId/generate-front', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await generateCharacterFrontImage(id, characterId);
  res.json(success({
    taskId: result.taskId,
    status: result.status
  }, '正面图生成任务已提交'));
}));

/**
 * POST /api/projects/:id/characters/:characterId/generate-turnaround
 * 生成角色三视图（异步任务）
 */
router.post('/:id/characters/:characterId/generate-turnaround', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  const { skipCopy } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await generateCharacterTurnaround(id, characterId, { skipCopy });
  res.json(success({
    taskId: result.taskId,
    status: result.status
  }, '三视图生成任务已提交'));
}));

/**
 * POST /api/projects/:id/characters/:characterId/images/crop
 * 保存裁剪后的图片（单张，保持向后兼容）
 */
router.post('/:id/characters/:characterId/images/crop', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  const { imageData } = req.body;
  
  if (!imageData) {
    throw error('图片数据不能为空', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const result = await saveCroppedImage(id, characterId, imageData);
  res.json(success(result, '裁剪图片保存成功'));
}));

/**
 * POST /api/projects/:id/characters/:characterId/images/crop-batch
 * 批量保存裁剪后的图片
 */
router.post('/:id/characters/:characterId/images/crop-batch', asyncHandler(async (req, res) => {
  const { id, characterId } = req.params;
  const { imagesData } = req.body;
  
  if (!imagesData || !Array.isArray(imagesData) || imagesData.length === 0) {
    throw error('图片数据不能为空', 400);
  }
  
  if (imagesData.length > 10) {
    throw error('最多只能保存 10 张图片', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const results = await saveCroppedImages(id, characterId, imagesData);
  res.json(success(results, `成功保存 ${results.length} 张裁剪图片`));
}));

/**
 * POST /api/projects/:id/scenes/:sceneId/images/crop-batch
 * 批量保存场景裁剪后的图片
 */
router.post('/:id/scenes/:sceneId/images/crop-batch', asyncHandler(async (req, res) => {
  const { id, sceneId } = req.params;
  const { imagesData } = req.body;
  
  if (!imagesData || !Array.isArray(imagesData) || imagesData.length === 0) {
    throw error('图片数据不能为空', 400);
  }
  
  if (imagesData.length > 10) {
    throw error('最多只能保存 10 张图片', 400);
  }
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const results = await saveSceneCroppedImages(id, sceneId, imagesData);
  res.json(success(results, `成功保存 ${results.length} 张场景裁剪图片`));
}));

/**
 * GET /api/projects/:id/storyboard-settings
 * 获取分镜配置
 */
router.get('/:id/storyboard-settings', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const settings = await getStoryboardSettings(id);
  res.json(success(settings, '获取分镜配置成功'));
}));

/**
 * PUT /api/projects/:id/storyboard-settings
 * 更新分镜配置
 */
router.put('/:id/storyboard-settings', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { globalPrompt, aspectRatio } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const settings = await updateStoryboardSettings(id, { globalPrompt, aspectRatio });
  res.json(success(settings, '分镜配置保存成功'));
}));

/**
 * GET /api/projects/:id/script-structure
 * 获取剧本结构数据
 */
router.get('/:id/script-structure', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await getProjectById(id);
  
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const data = await getScriptStructure(id);
  res.json(success(data, '获取剧本结构成功'));
}));

/**
 * PUT /api/projects/:id/script-structure
 * 保存剧本结构数据
 */
router.put('/:id/script-structure', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { segments } = req.body;
  
  const project = await getProjectById(id);
  if (!project) {
    throw error('项目不存在', 404);
  }
  
  const data = await saveScriptStructure(id, { segments });
  res.json(success(data, '剧本结构保存成功'));
}));

export default router;

