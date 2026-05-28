/**
 * Segment 定帧服务
 * 管理基于 segment shots 的定帧数据、配置和图片生成
 */

import path from 'path';
import fs from 'fs/promises';
import {
  readJson,
  writeJson,
  ensureDir,
  getProjectDir
} from '../utils/fileHelper.js';
import { getScriptStructure } from './scriptStructureService.js';
import AiCaller from './aiCaller.js';
import { getPrompt } from '../config/prompts/index.js';
import { submitTask } from './imageGenerationService.js';

/**
 * 获取定帧工作台目录路径
 */
function getFrameWorkspaceDir(projectId, segmentId) {
  return path.join(getProjectDir(projectId), '02_剧本结构', '定帧工作台', segmentId);
}

/**
 * 获取定帧配置文件路径
 */
function getConfigPath(projectId, segmentId) {
  return path.join(getFrameWorkspaceDir(projectId, segmentId), '定帧配置.json');
}

/**
 * 获取图片目录路径
 */
function getImgDir(projectId, segmentId) {
  return path.join(getFrameWorkspaceDir(projectId, segmentId), 'img');
}

/**
 * 获取视频目录路径（segment 级别 - 旧版兼容）
 */
function getVideoDir(projectId, segmentId) {
  return path.join(getFrameWorkspaceDir(projectId, segmentId), 'video');
}

/**
 * 获取 shot 视频目录路径（shot 级别 - 新版）
 */
function getShotVideosDir(projectId, segmentId, shotId) {
  return path.join(getFrameWorkspaceDir(projectId, segmentId), shotId, 'videos');
}

/**
 * 从 segments.json 获取特定 segment 的数据
 */
async function getSegmentFromStructure(projectId, segmentId) {
  const structure = await getScriptStructure(projectId);
  if (!structure || !structure.segments) {
    return null;
  }
  return structure.segments.find(s => s.id === segmentId);
}

/**
 * 扫描 segment 的已生成图片
 */
async function scanSegmentImages(projectId, segmentId) {
  const imgDir = getImgDir(projectId, segmentId);
  const imagesByShotId = {};
  
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    const projectDir = getProjectDir(projectId);
    
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
          // 解析文件名获取 shotId: shot_{shotId}_{timestamp}.png
          const match = entry.name.match(/^shot_(\d+)_/);
          if (match) {
            const shotId = match[1];
            if (!imagesByShotId[shotId]) {
              imagesByShotId[shotId] = [];
            }
            const relativePath = path.relative(projectDir, path.join(imgDir, entry.name)).replace(/\\/g, '/');
            imagesByShotId[shotId].push({
              fileName: entry.name,
              path: relativePath,
              url: `/api/data/${projectId}/${relativePath}`
            });
          }
        }
      }
    }
    
    // 按文件名倒序排列（最新的在前）
    for (const shotId in imagesByShotId) {
      imagesByShotId[shotId].sort((a, b) => b.fileName.localeCompare(a.fileName));
    }
  } catch (error) {
    // img 目录不存在时返回空对象
  }
  
  return imagesByShotId;
}

/**
 * 扫描单个 shot 的视频目录
 * 扫描路径: {segmentId}/{shotId}/videos/
 * 文件格式: 视频_{timestamp}.mp4 + 视频_{timestamp}.json（元数据）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {boolean} groupByFrame - 是否按 frameId 分组返回
 * @returns {Promise<Array|Object>} 视频列表或按 frameId 分组的对象
 */
async function scanShotVideos(projectId, segmentId, shotId, groupByFrame = false) {
  const videosDir = getShotVideosDir(projectId, segmentId, shotId);
  const videos = [];
  const projectDir = getProjectDir(projectId);
  
  try {
    const entries = await fs.readdir(videosDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name;
        const lowerName = fileName.toLowerCase();
        
        // 只处理视频文件
        if (lowerName.endsWith('.mp4') || lowerName.endsWith('.webm') || lowerName.endsWith('.mov')) {
          const videoPath = path.join(videosDir, fileName);
          const relativePath = path.relative(projectDir, videoPath).replace(/\\/g, '/');
          
          // 尝试读取对应的 JSON 元数据文件
          const jsonFileName = fileName.replace(/\.(mp4|webm|mov)$/i, '.json');
          const jsonPath = path.join(videosDir, jsonFileName);
          let metadata = null;
          
          try {
            metadata = await readJson(jsonPath);
          } catch (e) {
            // 元数据文件不存在，使用默认值
          }
          
          const stat = await fs.stat(videoPath);
          
          videos.push({
            id: metadata?.id || `video_${shotId}_${stat.mtimeMs}`,
            taskId: metadata?.taskId || null,
            frameId: metadata?.frameId || 'original', // 默认关联到原始图
            fileName: fileName,
            name: metadata?.name || fileName.replace(/\.(mp4|webm|mov)$/i, ''),
            path: relativePath,
            videoUrl: `/api/data/${projectId}/${relativePath}`,
            prompt: metadata?.prompt || '',
            provider: metadata?.provider || 'kling',
            status: 'completed',
            createdAt: metadata?.createdAt || stat.birthtime.toISOString(),
            completedAt: metadata?.completedAt || stat.mtime.toISOString()
          });
        }
      }
    }
    
    // 按创建时间倒序排列（最新的在前）
    videos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
  } catch (error) {
    // videos 目录不存在时返回空数组
  }
  
  // 如果需要按 frameId 分组
  if (groupByFrame) {
    const videosByFrameId = {};
    for (const video of videos) {
      const frameId = video.frameId || 'original';
      if (!videosByFrameId[frameId]) {
        videosByFrameId[frameId] = [];
      }
      videosByFrameId[frameId].push(video);
    }
    return videosByFrameId;
  }
  
  return videos;
}

/**
 * 扫描 segment 所有 shot 的已生成视频
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {Array} shots - shot 列表（需要包含 shotId）
 * @returns {Promise<Object>} 按 shotId 分组的视频对象
 */
async function scanSegmentVideos(projectId, segmentId, shots = []) {
  const videosByShotId = {};
  
  // 如果没有传入 shots，尝试获取 segment 数据
  let shotList = shots;
  if (!shotList || shotList.length === 0) {
    const segment = await getSegmentFromStructure(projectId, segmentId);
    shotList = segment?.shots || [];
  }
  
  // 遍历每个 shot，扫描其视频目录
  for (const shot of shotList) {
    const shotId = shot.shotId || shot;
    const videos = await scanShotVideos(projectId, segmentId, shotId);
    if (videos.length > 0) {
      videosByShotId[shotId] = videos;
    }
  }
  
  return videosByShotId;
}

/**
 * 读取或初始化定帧配置
 */
async function readOrInitConfig(projectId, segmentId, shots) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);
  
  if (!config) {
    // 初始化配置
    config = {
      segmentId,
      updatedAt: new Date().toISOString(),
      shots: {}
    };
    
    // 为每个 shot 创建初始配置
    for (const shot of shots) {
      config.shots[shot.shotId] = {
        prompt: shot.renderPrompt?.fullPrompt || '',
        characterId: null,
        characterImageUrl: null,
        sceneId: null,
        sceneImageUrl: null,
        provider: 'seedream-4-5'
      };
    }
    
    // 保存初始配置
    await ensureDir(getFrameWorkspaceDir(projectId, segmentId));
    await writeJson(configPath, config);
  }
  
  return config;
}

/**
 * 获取 Segment 的完整定帧数据
 * 合并 shots 基础信息 + 已保存配置 + 已生成图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @returns {Promise<Object>} 定帧数据
 */
export async function getSegmentFrameData(projectId, segmentId) {
  // 1. 获取 segment 数据
  const segment = await getSegmentFromStructure(projectId, segmentId);
  if (!segment) {
    throw new Error('Segment 不存在');
  }
  
  if (!segment.shots || segment.shots.length === 0) {
    throw new Error('Segment 没有分镜数据');
  }
  
  // 2. 读取或初始化配置
  const config = await readOrInitConfig(projectId, segmentId, segment.shots);
  
  // 3. 扫描已生成图片
  const imagesByShotId = await scanSegmentImages(projectId, segmentId);
  
  // 4. 合并数据
  const frames = segment.shots.map((shot, index) => {
    const fullShotConfig = config.shots[shot.shotId] || {};
    const shotImages = imagesByShotId[shot.shotId] || [];
    
    const imageGenConfig = {
      // 使用 || 而非 ?? ，确保空字符串也能回退到原始数据
      prompt: fullShotConfig.prompt || shot.renderPrompt?.fullPrompt || '',
      characterId: fullShotConfig.characterId ?? null,
      characterImageUrl: fullShotConfig.characterImageUrl ?? null,
      characterIds: fullShotConfig.characterIds ?? [],  // 角色ID数组，最多2个
      sceneId: fullShotConfig.sceneId ?? null,
      sceneImageUrl: fullShotConfig.sceneImageUrl ?? null,
      provider: fullShotConfig.provider ?? 'seedream-4-5',
      // 选中的定帧图片：优先使用配置中保存的，否则默认使用最新生成的图片（数组第一个）
      selectedImage: fullShotConfig.selectedImage ?? (shotImages.length > 0 ? shotImages[0].url : null)
    };
    const videoGenConfig = fullShotConfig.videoGenConfig || {
      prompt: imageGenConfig.prompt,
      sourceImagePath: null,
      provider: 'sora2',
      duration: 10
    };
    
    return {
      id: shot.shotId,
      sequence: index + 1,
      name: `镜头 ${shot.shotId}`,
      shotSpec: shot.shotSpec,
      visualContent: shot.visualContent,
      description: shot.renderPrompt?.fullPrompt || shot.visualContent,
      renderPrompt: shot.renderPrompt || null,  // 结构化提示词块
      imageGenConfig,
      videoGenConfig,
      images: shotImages
    };
  });
  
  return {
    segmentId,
    title: segment.title,
    frames,
    updatedAt: config.updatedAt
  };
}

/**
 * 更新单个 shot 的配置
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Object} shotConfig - 配置数据
 */
export async function updateShotConfig(projectId, segmentId, shotId, shotConfig) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);
  
  if (!config) {
    // 如果配置不存在，先获取完整数据来初始化
    await getSegmentFrameData(projectId, segmentId);
    config = await readJson(configPath);
  }
  
  if (!config) {
    throw new Error('无法读取或创建配置文件');
  }
  
  // 更新指定 shot 的配置
  config.shots[shotId] = {
    ...config.shots[shotId],
    ...shotConfig
  };
  config.updatedAt = new Date().toISOString();
  
  await writeJson(configPath, config);
  
  return { success: true };
}

/**
 * AI 增强提示词
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} currentPrompt - 当前提示词
 */
export async function enhanceShotPrompt(projectId, segmentId, shotId, currentPrompt) {
  if (!currentPrompt || !currentPrompt.trim()) {
    throw new Error('提示词不能为空');
  }

  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('PROMPT_ENHANCE', {
    promptToEnhance: currentPrompt
  });

  // 调用AI生成提示词
  let enhancedPrompt;
  try {
    enhancedPrompt = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'PROMPT_ENHANCE',
      serviceName: 'SEGMENT-PROMPT-ENHANCE'
    });
    
    // 清理提示词（移除可能的markdown格式等）
    enhancedPrompt = enhancedPrompt.trim();
    // 如果AI返回了markdown代码块，提取其中的内容
    const codeBlockMatch = enhancedPrompt.match(/```(?:.*?)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      enhancedPrompt = codeBlockMatch[1].trim();
    }
    
  } catch (error) {
    throw new Error(`AI提示词增强失败: ${error.message}`);
  }

  return enhancedPrompt;
}

/**
 * 获取 segment 图片存储路径（供 imageGenerationService 使用）
 */
export function getSegmentImagePath(projectId, segmentId, shotId) {
  const imgDir = getImgDir(projectId, segmentId);
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const fileName = `shot_${shotId}_${timestamp}.png`;
  
  return {
    imgDir,
    fileName,
    fullPath: path.join(imgDir, fileName)
  };
}

/**
 * 获取 segment 视频存储路径（供 videoGenerationService 使用）
 */
export function getSegmentVideoPath(projectId, segmentId, shotId) {
  const videoDir = getVideoDir(projectId, segmentId);
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const fileName = `shot_${shotId}_${timestamp}.mp4`;
  
  return {
    videoDir,
    fileName,
    fullPath: path.join(videoDir, fileName)
  };
}

/**
 * 获取 segment 所有 shot 的图片列表（供视频工作台使用）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @returns {Promise<Array>} 按 shot 分组的图片列表
 */
export async function getSegmentShotImages(projectId, segmentId) {
  // 1. 获取 segment 数据
  const segment = await getSegmentFromStructure(projectId, segmentId);
  if (!segment) {
    throw new Error('Segment 不存在');
  }
  
  if (!segment.shots || segment.shots.length === 0) {
    return [];
  }
  
  // 2. 扫描已生成图片
  const imagesByShotId = await scanSegmentImages(projectId, segmentId);
  
  // 3. 返回按 shot 分组的图片列表
  return segment.shots.map(shot => ({
    shotId: shot.shotId,
    images: imagesByShotId[shot.shotId] || []
  }));
}

/**
 * 获取 segment 所有 shot 的视频列表（供视频工作台使用）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @returns {Promise<Array>} 按 shot 分组的视频列表
 */
export async function getSegmentShotVideos(projectId, segmentId) {
  // 1. 获取 segment 数据
  const segment = await getSegmentFromStructure(projectId, segmentId);
  if (!segment) {
    throw new Error('Segment 不存在');
  }
  
  if (!segment.shots || segment.shots.length === 0) {
    return [];
  }
  
  // 2. 扫描已生成视频
  const videosByShotId = await scanSegmentVideos(projectId, segmentId);
  
  // 3. 返回按 shot 分组的视频列表
  return segment.shots.map(shot => ({
    shotId: shot.shotId,
    videos: videosByShotId[shot.shotId] || []
  }));
}

/**
 * 更新单个 shot 的视频生成配置（旧版，兼容）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Object} videoConfig - 视频配置数据
 */
export async function updateShotVideoConfig(projectId, segmentId, shotId, videoConfig) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);
  
  if (!config) {
    // 如果配置不存在，先获取完整数据来初始化
    await getSegmentFrameData(projectId, segmentId);
    config = await readJson(configPath);
  }
  
  if (!config) {
    throw new Error('无法读取或创建配置文件');
  }
  
  // 确保 shots 对象存在
  if (!config.shots[shotId]) {
    config.shots[shotId] = {};
  }
  
  // 更新视频配置（存储在 videoGenConfig 字段）
  config.shots[shotId].videoGenConfig = {
    ...config.shots[shotId].videoGenConfig,
    ...videoConfig
  };
  config.updatedAt = new Date().toISOString();
  
  await writeJson(configPath, config);
  
  return { success: true };
}

/**
 * 更新单个定帧的视频生成配置（新版，支持 frame 级别独立配置）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} frameId - Frame ID（'original' 或裁剪图 ID）
 * @param {Object} videoConfig - 视频配置数据 { prompt, duration, mode }
 */
export async function updateFrameVideoConfig(projectId, segmentId, shotId, frameId, videoConfig) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);
  
  if (!config) {
    // 如果配置不存在，先获取完整数据来初始化
    await getSegmentFrameData(projectId, segmentId);
    config = await readJson(configPath);
  }
  
  if (!config) {
    throw new Error('无法读取或创建配置文件');
  }
  
  // 确保 shots 对象存在
  if (!config.shots[shotId]) {
    config.shots[shotId] = {};
  }
  
  // 确保 frameVideoConfigs 对象存在
  if (!config.shots[shotId].frameVideoConfigs) {
    config.shots[shotId].frameVideoConfigs = {};
  }
  
  // 更新指定 frame 的视频配置
  config.shots[shotId].frameVideoConfigs[frameId] = {
    ...config.shots[shotId].frameVideoConfigs[frameId],
    ...videoConfig,
    updatedAt: new Date().toISOString()
  };
  config.updatedAt = new Date().toISOString();
  
  await writeJson(configPath, config);
  
  return { success: true };
}

/**
 * 获取项目所有分镜的定帧数据汇总（供定帧管理面板使用）
 * 返回所有分镜数据（包括无定帧的分镜）
 * @param {string} projectId - 项目ID
 * @returns {Promise<Object>} 所有分镜的定帧数据
 */
export async function getAllSegmentsFrameData(projectId) {
  // 1. 获取项目的剧本结构
  const structure = await getScriptStructure(projectId);
  if (!structure || !structure.segments || structure.segments.length === 0) {
    return { segments: [] };
  }

  const segments = [];

  // 2. 遍历所有 segment（包括无定帧的）
  for (const segment of structure.segments) {
    // 读取该 segment 的配置
    const configPath = getConfigPath(projectId, segment.id);
    const config = await readJson(configPath);

    // 扫描已生成图片
    const imagesByShotId = await scanSegmentImages(projectId, segment.id);

    // 收集有 selectedImage 的 shots
    const shotsWithSelectedImage = [];

    if (segment.shots && segment.shots.length > 0) {
      for (const shot of segment.shots) {
        const shotConfig = config?.shots?.[shot.shotId] || {};
        const shotImages = imagesByShotId[shot.shotId] || [];
        
        // 确定 selectedImage
        const selectedImage = shotConfig.selectedImage ?? (shotImages.length > 0 ? shotImages[0].url : null);
        
        if (selectedImage) {
          shotsWithSelectedImage.push({
            shotId: shot.shotId,
            name: `镜头 ${shot.shotId}`,
            shotSpec: shot.shotSpec,
            visualContent: shot.visualContent,
            selectedImage,
            selectedFrames: shotConfig.selectedFrames ?? ['original'],
            croppedImages: shotConfig.croppedImages ?? [],
            extendedImage: shotConfig.extendedImage ?? null
          });
        }
      }
    }

    // 返回所有分镜，标记是否有定帧
    segments.push({
      segmentId: segment.id,
      title: segment.title,
      totalShots: segment.shots?.length || 0,
      hasFrames: shotsWithSelectedImage.length > 0,
      shots: shotsWithSelectedImage
    });
  }

  return { segments };
}

/**
 * 保存裁剪后的图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Array<string>} base64Images - Base64 编码的图片数组
 * @returns {Promise<Object>} 保存结果
 */
export async function saveCroppedImages(projectId, segmentId, shotId, base64Images) {
  if (!base64Images || base64Images.length === 0) {
    throw new Error('没有图片数据');
  }

  const imgDir = getImgDir(projectId, segmentId);
  await ensureDir(imgDir);

  const projectDir = getProjectDir(projectId);
  const savedImages = [];
  const now = new Date();

  for (let i = 0; i < base64Images.length; i++) {
    const base64Data = base64Images[i];
    
    // 解析 base64 数据
    const matches = base64Data.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!matches) {
      console.error(`图片 ${i} 格式无效`);
      continue;
    }

    const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
    const imageBuffer = Buffer.from(matches[2], 'base64');

    // 生成文件名: shot_{shotId}_crop_{timestamp}_{index}.png
    const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const fileName = `shot_${shotId}_crop_${timestamp}_${i}.${ext}`;
    const fullPath = path.join(imgDir, fileName);

    // 保存文件
    await fs.writeFile(fullPath, imageBuffer);

    // 生成 URL
    const relativePath = path.relative(projectDir, fullPath).replace(/\\/g, '/');
    const url = `/api/data/${projectId}/${relativePath}`;
    const cropId = `crop_${timestamp}_${i}`;

    savedImages.push({
      id: cropId,
      url,
      fileName,
      createdAt: now.toISOString()
    });
  }

  // 更新配置文件，添加裁剪图片记录
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);

  if (!config) {
    throw new Error('配置文件不存在');
  }

  if (!config.shots[shotId]) {
    config.shots[shotId] = {};
  }

  // 追加到 croppedImages 数组
  const existingCrops = config.shots[shotId].croppedImages || [];
  config.shots[shotId].croppedImages = [...existingCrops, ...savedImages];
  config.updatedAt = new Date().toISOString();

  await writeJson(configPath, config);

  return {
    success: true,
    savedImages
  };
}

/**
 * 删除裁剪图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} cropId - 裁剪图片ID
 * @returns {Promise<Object>} 删除结果
 */
export async function deleteCroppedImage(projectId, segmentId, shotId, cropId) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);

  if (!config || !config.shots[shotId]) {
    throw new Error('配置不存在');
  }

  const croppedImages = config.shots[shotId].croppedImages || [];
  const cropToDelete = croppedImages.find(img => img.id === cropId);

  if (!cropToDelete) {
    throw new Error('裁剪图片不存在');
  }

  // 删除文件
  try {
    const imgDir = getImgDir(projectId, segmentId);
    const filePath = path.join(imgDir, cropToDelete.fileName);
    await fs.unlink(filePath);
  } catch (err) {
    console.error('删除文件失败:', err);
    // 继续执行，即使文件删除失败也要更新配置
  }

  // 从配置中移除
  config.shots[shotId].croppedImages = croppedImages.filter(img => img.id !== cropId);

  // 如果删除的在当前选中的定帧数组中，从数组移除
  const selectedFrames = config.shots[shotId].selectedFrames || [];
  if (selectedFrames.includes(cropId)) {
    config.shots[shotId].selectedFrames = selectedFrames.filter(id => id !== cropId);
  }

  config.updatedAt = new Date().toISOString();
  await writeJson(configPath, config);

  return { success: true };
}

/**
 * 更新选中的定帧（多选）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string[]} selectedFrames - 选中的定帧ID数组 (包含 "original" 或 cropId)
 * @returns {Promise<Object>} 更新结果
 */
export async function updateSelectedFrames(projectId, segmentId, shotId, selectedFrames) {
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);

  if (!config) {
    throw new Error('配置文件不存在');
  }

  if (!config.shots[shotId]) {
    config.shots[shotId] = {};
  }

  config.shots[shotId].selectedFrames = selectedFrames;
  config.updatedAt = new Date().toISOString();

  await writeJson(configPath, config);

  return { success: true };
}

/**
 * 保存延展图（AI 生成的故事板图片）
 * 每个镜头只能有一张延展图，重新生成会覆盖
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} base64Image - Base64 编码的图片
 * @returns {Promise<Object>} 保存结果
 */
export async function saveExtendedImage(projectId, segmentId, shotId, base64Image) {
  if (!base64Image) {
    throw new Error('没有图片数据');
  }

  const imgDir = getImgDir(projectId, segmentId);
  await ensureDir(imgDir);

  const projectDir = getProjectDir(projectId);
  const now = new Date();

  // 解析 base64 数据
  const matches = base64Image.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) {
    throw new Error('图片格式无效');
  }

  const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
  const imageBuffer = Buffer.from(matches[2], 'base64');

  // 生成文件名: shot_{shotId}_extend_{timestamp}.png
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const fileName = `shot_${shotId}_extend_${timestamp}.${ext}`;
  const fullPath = path.join(imgDir, fileName);

  // 读取配置，检查是否有旧的延展图需要删除
  const configPath = getConfigPath(projectId, segmentId);
  let config = await readJson(configPath);

  if (!config) {
    throw new Error('配置文件不存在');
  }

  if (!config.shots[shotId]) {
    config.shots[shotId] = {};
  }

  // 如果有旧的延展图，尝试删除文件
  if (config.shots[shotId].extendedImage) {
    try {
      const oldFileName = config.shots[shotId].extendedImage.fileName;
      const oldFilePath = path.join(imgDir, oldFileName);
      await fs.unlink(oldFilePath);
    } catch (err) {
      console.error('删除旧延展图失败:', err);
      // 继续执行，即使删除失败
    }
  }

  // 保存新文件
  await fs.writeFile(fullPath, imageBuffer);

  // 生成 URL
  const relativePath = path.relative(projectDir, fullPath).replace(/\\/g, '/');
  const url = `/api/data/${projectId}/${relativePath}`;
  const extendId = `extend_${timestamp}`;

  const extendedImage = {
    id: extendId,
    url,
    fileName,
    createdAt: now.toISOString()
  };

  // 更新配置
  config.shots[shotId].extendedImage = extendedImage;
  config.updatedAt = new Date().toISOString();

  await writeJson(configPath, config);

  return {
    success: true,
    extendedImage
  };
}

/**
 * 获取项目所有分镜的视频生成数据（供视频管理面板使用）
 * 返回所有镜头（包含无定帧的），定帧数据 + 每个 frame 独立的视频配置 + 已生成视频
 * @param {string} projectId - 项目ID
 * @returns {Promise<Object>} 所有分镜的视频数据
 */
export async function getAllSegmentsVideoData(projectId) {
  // 1. 获取项目的剧本结构
  const structure = await getScriptStructure(projectId);
  if (!structure || !structure.segments || structure.segments.length === 0) {
    return { segments: [] };
  }

  const segments = [];

  // 2. 遍历所有 segment
  for (const segment of structure.segments) {
    // 读取该 segment 的配置
    const configPath = getConfigPath(projectId, segment.id);
    const config = await readJson(configPath);

    // 扫描已生成图片
    const imagesByShotId = await scanSegmentImages(projectId, segment.id);

    // 收集所有 shots（包含无定帧的）
    const allShots = [];
    let framesCount = 0;

    if (segment.shots && segment.shots.length > 0) {
      for (const shot of segment.shots) {
        const shotConfig = config?.shots?.[shot.shotId] || {};
        const shotImages = imagesByShotId[shot.shotId] || [];
        
        // 确定 selectedImage（原始图）
        const selectedImage = shotConfig.selectedImage ?? (shotImages.length > 0 ? shotImages[0].url : null);
        
        // 判断是否有定帧
        const hasFrame = !!selectedImage;

        if (hasFrame) {
          framesCount++;
          
          // 确定所有定帧（原始图+裁剪图）
          const croppedImages = shotConfig.croppedImages ?? [];
          
          // 获取 frame 级别的视频配置
          const frameVideoConfigs = shotConfig.frameVideoConfigs || {};
          
          // 获取旧版 shot 级别配置作为默认值
          const legacyVideoConfig = shotConfig.videoGenConfig || {};
          const defaultPrompt = legacyVideoConfig.prompt || shotConfig.prompt || shot.renderPrompt?.fullPrompt || '';
          const defaultDuration = legacyVideoConfig.duration ?? 5;
          const defaultMode = legacyVideoConfig.mode ?? 'pro';
          const defaultProvider = legacyVideoConfig.provider ?? 'kling';

          // 扫描该 shot 的视频（按 frameId 分组）
          const videosByFrameId = await scanShotVideos(projectId, segment.id, shot.shotId, true);

          // 构建每个 frame 的完整数据
          const frames = [];
          
          // 原始图
          const originalConfig = frameVideoConfigs['original'] || {};
          frames.push({
            id: 'original',
            url: selectedImage,
            videoConfig: {
              prompt: originalConfig.prompt ?? defaultPrompt,
              duration: originalConfig.duration ?? defaultDuration,
              mode: originalConfig.mode ?? defaultMode,
              provider: originalConfig.provider ?? defaultProvider
            },
            videos: videosByFrameId['original'] || []
          });
          
          // 裁剪图
          for (const crop of croppedImages) {
            const cropConfig = frameVideoConfigs[crop.id] || {};
            frames.push({
              id: crop.id,
              url: crop.url,
              videoConfig: {
                prompt: cropConfig.prompt ?? defaultPrompt,
                duration: cropConfig.duration ?? defaultDuration,
                mode: cropConfig.mode ?? defaultMode,
                provider: cropConfig.provider ?? defaultProvider
              },
              videos: videosByFrameId[crop.id] || []
            });
          }

          allShots.push({
            shotId: shot.shotId,
            name: `镜头 ${shot.shotId}`,
            shotSpec: shot.shotSpec,
            visualContent: shot.visualContent,
            hasFrame: true,
            selectedImage,
            croppedImages,
            frames  // 新结构：每个 frame 包含独立的配置和视频
          });
        } else {
          // 无定帧镜头只返回基础字段
          allShots.push({
            shotId: shot.shotId,
            name: `镜头 ${shot.shotId}`,
            shotSpec: shot.shotSpec,
            visualContent: shot.visualContent,
            hasFrame: false
          });
        }
      }
    }

    // 返回所有分镜（包含无定帧的）
    segments.push({
      segmentId: segment.id,
      title: segment.title,
      totalShots: segment.shots?.length || 0,
      shotsWithFrames: framesCount,
      shotsWithoutFrames: (segment.shots?.length || 0) - framesCount,
      shots: allShots
    });
  }

  return { segments };
}

/**
 * 从 Base64 图片数据中解析图片尺寸
 * 支持 PNG 和 JPEG 格式
 * @param {string} base64Data - Base64 编码的图片数据（可带或不带 data URI 前缀）
 * @returns {{width: number, height: number, isHorizontal: boolean}}
 */
function getImageDimensionsFromBase64(base64Data) {
  // 移除 data URI 前缀（如果有）
  let base64 = base64Data;
  const matches = base64Data.match(/^data:image\/(\w+);base64,(.+)$/);
  if (matches) {
    base64 = matches[2];
  }

  const buffer = Buffer.from(base64, 'base64');

  // 检测图片格式并解析尺寸
  // PNG: 前 8 字节是签名，接下来是 IHDR 块
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
    // PNG 格式: 宽度在字节 16-19，高度在字节 20-23
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return { width, height, isHorizontal: width >= height };
  }

  // JPEG: 以 0xFFD8 开头
  if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
    let offset = 2;
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xFF) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1];
      // SOF0, SOF1, SOF2 标记包含尺寸信息
      if (marker >= 0xC0 && marker <= 0xC3) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        return { width, height, isHorizontal: width >= height };
      }
      // 跳到下一个标记
      const length = buffer.readUInt16BE(offset + 2);
      offset += 2 + length;
    }
  }

  // WebP: 以 RIFF 开头
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    // VP8 格式
    if (buffer.toString('ascii', 12, 16) === 'VP8 ') {
      const width = buffer.readUInt16LE(26) & 0x3FFF;
      const height = buffer.readUInt16LE(28) & 0x3FFF;
      return { width, height, isHorizontal: width >= height };
    }
    // VP8L 格式
    if (buffer.toString('ascii', 12, 16) === 'VP8L') {
      const bits = buffer.readUInt32LE(21);
      const width = (bits & 0x3FFF) + 1;
      const height = ((bits >> 14) & 0x3FFF) + 1;
      return { width, height, isHorizontal: width >= height };
    }
  }

  // 无法解析时默认为横图
  console.warn('[getImageDimensionsFromBase64] 无法解析图片尺寸，默认使用横图');
  return { width: 1920, height: 1080, isHorizontal: true };
}

/**
 * 生成延展图（故事板）
 * 根据参考图片方向自动选择横图/竖图提示词，提交图片生成任务
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} referenceImageBase64 - 参考图片的 Base64 数据
 * @returns {Promise<{taskId: string}>} 返回任务ID
 */
export async function generateExtendedImage(projectId, segmentId, shotId, referenceImageBase64) {
  if (!referenceImageBase64) {
    throw new Error('参考图片不能为空');
  }

  // 1. 解析图片尺寸，判断横/竖图
  const { isHorizontal } = getImageDimensionsFromBase64(referenceImageBase64);
  console.log(`[generateExtendedImage] 图片方向: ${isHorizontal ? '横图' : '竖图'}`);

  // 2. 根据方向选择提示词
  const promptKey = isHorizontal ? 'STORYBOARD_HORIZONTAL' : 'STORYBOARD_VERTICAL';
  const prompt = await getPrompt(promptKey);
  console.log(`[generateExtendedImage] 使用提示词: ${promptKey}`);

  // 3. 确定比例
  const aspectRatio = isHorizontal ? '16:9' : '9:16';

  // 4. 提交图片生成任务
  const taskId = await submitTask({
    provider: 'gemini-3-pro',
    mode: 'image-edit',
    prompt,
    referenceImages: [referenceImageBase64],
    options: {
      aspectRatio,
      resolution: '4k'
    },
    context: {
      source: 'extend-image',
      projectId,
      segmentId,
      shotId,
      skipCopy: true  // 不自动保存到目标位置，前端会单独调用保存接口
    }
  });

  console.log(`[generateExtendedImage] 任务已提交: taskId=${taskId}`);

  return { taskId };
}

export default {
  getSegmentFrameData,
  updateShotConfig,
  enhanceShotPrompt,
  getSegmentImagePath,
  getSegmentVideoPath,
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
};

