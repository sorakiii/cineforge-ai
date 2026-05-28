import path from 'path';
import fs from 'fs/promises';
import {
  readJson,
  getProjectDir
} from '../utils/fileHelper.js';
import { getFrameById } from './storyboardService.js';
import { getCharacters, getScenes, getCharacterById, getSceneById } from './parseService.js';
import AiCaller from './aiCaller.js';
import { submitTask } from './imageGenerationService.js';
import { getPrompt } from '../config/prompts/index.js';

/**
 * 生成提示词（使用AI）
 * 根据定帧描述、场景信息和角色信息生成图片提示词
 */
export async function generatePrompt(projectId, frameId, context = {}) {
  const projectDir = getProjectDir(projectId);
  
  // 获取定帧信息
  const { storyboardId } = context;
  if (!storyboardId) {
    throw new Error('缺少分镜ID');
  }
  
  let frame = null;
  try {
    frame = await getFrameById(projectId, storyboardId, frameId);
  } catch (error) {
    // 忽略错误，继续使用context中的信息
  }
  
  // 获取项目相关的角色和场景信息
  let characters = [];
  let scenes = [];
  try {
    characters = await getCharacters(projectId);
    scenes = await getScenes(projectId);
  } catch (error) {
    console.warn(`[generatePrompt] 获取角色/场景信息失败: ${error.message}`);
  }
  
  // 构建上下文信息
  const frameDescription = frame?.description || context.description || '';
  const frameName = frame?.name || context.name || '';
  
  // 构建角色信息字符串
  const charactersInfo = characters.length > 0
    ? characters.map(char => `- ${char.name}: ${char.description || ''}`).join('\n')
    : '无';
  
  // 构建场景信息字符串
  const scenesInfo = scenes.length > 0
    ? scenes.map(scene => `- ${scene.name}: ${scene.description || ''}`).join('\n')
    : '无';
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('IMAGE_PROMPT_GEN', {
    frameName,
    frameDescription,
    charactersInfo,
    scenesInfo,
    additionalInfo: context.additionalInfo ? `额外要求：${context.additionalInfo}` : ''
  });

  // 调用AI生成提示词
  let prompt;
  try {
    prompt = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'IMAGE_PROMPT_GEN',
      serviceName: 'PROMPT-GENERATE'
    });
    
    // 清理提示词（移除可能的markdown格式等）
    prompt = prompt.trim();
    // 如果AI返回了markdown代码块，提取其中的内容
    const codeBlockMatch = prompt.match(/```(?:.*?)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      prompt = codeBlockMatch[1].trim();
    }
    
  } catch (error) {
    throw new Error(`AI提示词生成失败: ${error.message}`);
  }
  
  return prompt;
}

/**
 * 生成图片（使用真实API）
 * 提交图片生成任务到异步队列
 */
export async function generateImage(projectId, storyboardId, frameId, prompt, options = {}) {
  if (!prompt) {
    throw new Error('提示词不能为空');
  }

  const {
    provider = 'seedream-4-5', // 默认即梦4.5
    referenceImages = [],
    aspectRatio = '16:9',
    resolution = '2k',
  } = options;

  // 根据是否有参考图片决定模式
  const mode = referenceImages && referenceImages.length > 0 ? 'image-edit' : 'text-to-image';

  // 提交任务到图片生成服务
  const taskId = await submitTask({
    provider,
    mode,
    prompt,
    referenceImages,
    options: {
      aspectRatio,
      resolution,
      enableBase64Output: true
    },
    context: {
      source: 'frame-image',
      projectId,
      storyboardId,
      frameId
    }
  });

  return {
    taskId,
    status: 'pending'
  };
}

/**
 * 生成角色正面图（文生图，1:1）
 */
export async function generateCharacterFrontImage(projectId, characterId) {
  // 获取角色信息
  const character = await getCharacterById(projectId, characterId);
  if (!character) {
    throw new Error('角色不存在');
  }

  // 从提示词配置加载角色正面图模板
  const characterDescription = character.description || '';
  const characterName = character.name || '';
  
  // 构建提示词
  const prompt = await getPrompt('CHARACTER_FRONT', {
    characterName,
    characterDescription
  });

  // 提交任务到图片生成服务
  const taskId = await submitTask({
    provider: 'seedream-4-5',
    mode: 'text-to-image',
    prompt,
    options: {
      size: '9:16' // 即梦 4.5 使用 size 参数，9:16 竖版人像
    },
    context: {
      source: 'character-front',
      projectId,
      characterId
    }
  });

  return {
    taskId,
    status: 'pending'
  };
}

/**
 * 生成角色三视图（图生图，3:4）
 */
export async function generateCharacterTurnaround(projectId, characterId, options = {}) {
  const projectDir = getProjectDir(projectId);
  
  // 获取角色信息
  const character = await getCharacterById(projectId, characterId);
  if (!character) {
    throw new Error('角色不存在');
  }
  
  // 检查是否有正面图（images 是数组，需要查找 type === 'front' 的图片）
  const frontImage = character.images && character.images.find(img => img.type === 'front');
  if (!frontImage) {
    throw new Error('请先生成正面图');
  }

  // 查找角色目录和正面图路径
  const charactersDir = path.join(projectDir, '02_角色资产');
  let charDir = null;
  let frontImagePath = null;
  
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        if (charData && charData.id === characterId) {
          charDir = path.join(charactersDir, entry.name);
          frontImagePath = path.join(charDir, 'img', 'front.png');
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('角色目录不存在');
  }
  
  if (!charDir || !frontImagePath) {
    throw new Error('角色目录或正面图不存在');
  }

  // 检查正面图是否存在
  try {
    await fs.access(frontImagePath);
  } catch {
    throw new Error('正面图文件不存在');
  }

  // 读取正面图并转换为 Base64
  const frontImageBuffer = await fs.readFile(frontImagePath);
  const frontImageBase64 = frontImageBuffer.toString('base64');
  const frontImageDataUrl = `data:image/png;base64,${frontImageBase64}`;

  // 从提示词配置加载角色三视图模板
  const characterDescription = character.description || '';
  const characterName = character.name || '';
  const prompt = await getPrompt('CHARACTER_TURNAROUND', {
    characterName,
    characterDescription
  });

  // 提交任务到图片生成服务
  const taskId = await submitTask({
    provider: 'gemini-3-pro',
    mode: 'image-edit',
    prompt,
    referenceImages: [frontImageDataUrl],
    options: {
      aspectRatio: '3:4', // 角色三视图使用 3:4
      resolution: '2k',
      enableBase64Output: true
    },
    context: {
      source: 'character-turnaround',
      projectId,
      characterId,
      skipCopy: options.skipCopy || false
    }
  });

  return {
    taskId,
    status: 'pending'
  };
}

/**
 * 生成场景主图（文生图，16:9）
 */
export async function generateSceneMainImage(projectId, sceneId) {
  // 获取场景信息
  const scene = await getSceneById(projectId, sceneId);
  if (!scene) {
    throw new Error('场景不存在');
  }

  // 从提示词配置加载场景主图模板
  const sceneDescription = scene.description || '';
  const sceneName = scene.name || '';
  
  // 构建提示词
  const prompt = await getPrompt('SCENE_MAIN', {
    sceneName,
    sceneDescription
  });

  // 提交任务到图片生成服务
  const taskId = await submitTask({
    provider: 'seedream-4-5',
    mode: 'text-to-image',
    prompt,
    options: {
      size: '16:9' // 场景主图使用 16:9 横版
    },
    context: {
      source: 'scene-main',
      projectId,
      sceneId
    }
  });

  return {
    taskId,
    status: 'pending'
  };
}

/**
 * 生成多角度场景图（图生图，比例不变）
 */
export async function generateSceneMultiAngle(projectId, sceneId, options = {}) {
  const projectDir = getProjectDir(projectId);
  
  // 获取场景信息
  const scene = await getSceneById(projectId, sceneId);
  if (!scene) {
    throw new Error('场景不存在');
  }
  
  // 检查是否有主图（images 是数组，需要查找 type === 'main' 的图片）
  const mainImage = scene.images && scene.images.find(img => img.type === 'main');
  if (!mainImage) {
    throw new Error('请先生成场景主图');
  }

  // 查找场景目录和主图路径
  const scenesDir = path.join(projectDir, '03_场景资产');
  let sceneDir = null;
  let mainImagePath = null;
  
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        if (sceneData && sceneData.id === sceneId) {
          sceneDir = path.join(scenesDir, entry.name);
          mainImagePath = path.join(sceneDir, 'img', 'main.png');
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('场景目录不存在');
  }
  
  if (!sceneDir || !mainImagePath) {
    throw new Error('场景目录或主图不存在');
  }

  // 检查主图是否存在
  try {
    await fs.access(mainImagePath);
  } catch {
    throw new Error('场景主图文件不存在');
  }

  // 读取主图并转换为 Base64
  const mainImageBuffer = await fs.readFile(mainImagePath);
  const mainImageBase64 = mainImageBuffer.toString('base64');
  const mainImageDataUrl = `data:image/png;base64,${mainImageBase64}`;

  // 从提示词配置加载多角度场景图模板
  const sceneDescription = scene.description || '';
  const sceneName = scene.name || '';
  const prompt = await getPrompt('SCENE_MULTI_ANGLE', {
    sceneName,
    sceneDescription
  });

  // 提交任务到图片生成服务
  const taskId = await submitTask({
    provider: 'gemini-3-pro',
    mode: 'image-edit',
    prompt,
    referenceImages: [mainImageDataUrl],
    options: {
      aspectRatio: '16:9', // 多角度场景图保持 16:9
      resolution: '2k',
      enableBase64Output: true
    },
    context: {
      source: 'scene-multi-angle',
      projectId,
      sceneId,
      skipCopy: options.skipCopy || false
    }
  });

  return {
    taskId,
    status: 'pending'
  };
}

