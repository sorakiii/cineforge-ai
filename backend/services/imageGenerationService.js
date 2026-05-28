import axios from 'axios';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { createProvider } from './providers/index.js';
import taskQueue from './imageTaskQueue.js';
import { ensureDir, writeJson, copyFile, readJson, getProjectDir } from '../utils/fileHelper.js';
import imageProvidersConfig from '../config/imageProviders.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 获取 temp 目录路径
 */
function getTempDir() {
  return path.join(__dirname, '..', 'temp');
}

/**
 * 获取任务目录路径
 */
function getTaskDir(taskId) {
  return path.join(getTempDir(), taskId);
}

/**
 * 浏览器模拟请求头，用于绕过 CDN 限制
 */
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
  'Referer': 'https://302.ai/',
  'Connection': 'keep-alive'
};

/**
 * 带重试机制的图片下载函数
 * @param {string} url - 图片URL
 * @param {string} taskId - 任务ID（用于日志）
 * @param {number} maxRetries - 最大重试次数
 * @returns {Promise<Buffer>} 图片数据
 */
async function downloadImageWithRetry(url, taskId, maxRetries = 3) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[IMAGE-GEN] [${taskId}] 下载图片尝试 ${attempt}/${maxRetries}: ${url}`);
      
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000, // 2 分钟超时
        headers: BROWSER_HEADERS,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      });
      
      console.log(`[IMAGE-GEN] [${taskId}] 下载成功，数据大小: ${response.data.byteLength} 字节`);
      return Buffer.from(response.data);
      
    } catch (error) {
      lastError = error;
      console.warn(`[IMAGE-GEN] [${taskId}] 下载失败 (尝试 ${attempt}/${maxRetries}): ${error.message}`);
      
      // 如果不是最后一次尝试，等待后重试
      if (attempt < maxRetries) {
        const delay = 2000 * attempt; // 递增延迟：2秒、4秒、6秒
        console.log(`[IMAGE-GEN] [${taskId}] ${delay / 1000} 秒后重试...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new Error(`下载图片失败 (重试 ${maxRetries} 次后): ${lastError.message}`);
}

/**
 * 保存图片到文件系统
 * @param {string} taskId - 任务ID
 * @param {string|Array<string>} imageData - 图片数据（URL 或 Base64）
 * @returns {Promise<Object>} 保存结果
 */
async function saveImage(taskId, imageData) {
  const taskDir = getTaskDir(taskId);
  await ensureDir(taskDir);

  // 如果 imageData 是数组，取第一个
  const image = Array.isArray(imageData) ? imageData[0] : imageData;

  let imagePath = null;
  let imageUrl = null;

  // 判断是 URL 还是 Base64
  if (typeof image === 'string') {
    if (image.startsWith('data:image')) {
      // Base64 格式
      console.log(`[IMAGE-GEN] [${taskId}] 检测到 Base64 格式图片`);
      
      // 移除数据 URL 前缀
      const base64Data = image.split(',')[1];
      const imageBuffer = Buffer.from(base64Data, 'base64');
      
      imagePath = path.join(taskDir, 'image.png');
      await fs.writeFile(imagePath, imageBuffer);
      
      imageUrl = `/api/temp/${taskId}/image.png`;
      
    } else if (image.startsWith('http://') || image.startsWith('https://')) {
      // URL 格式
      console.log(`[IMAGE-GEN] [${taskId}] 检测到 URL 格式图片: ${image}`);
      
      // 使用带重试机制的下载函数
      const imageBuffer = await downloadImageWithRetry(image, taskId);
      
      imagePath = path.join(taskDir, 'image.png');
      await fs.writeFile(imagePath, imageBuffer);
      
      imageUrl = `/api/temp/${taskId}/image.png`;
    } else {
      throw new Error(`不支持的图片格式: ${image.substring(0, 50)}...`);
    }
  }

  if (!imagePath) {
    throw new Error('无法保存图片：图片数据格式不正确');
  }

  const stats = await fs.stat(imagePath);
  console.log(`[IMAGE-GEN] [${taskId}] 图片已保存: ${imagePath} (大小: ${stats.size} 字节)`);

  return {
    imagePath: path.relative(getTempDir(), imagePath),
    imageUrl,
    fileSize: stats.size
  };
}

/**
 * 根据 context 将图片复制到目标位置
 * @param {string} taskId - 任务ID
 * @param {string} tempImagePath - 临时图片路径（相对于 temp 目录）
 * @param {Object} context - 上下文信息
 * @returns {Promise<Object>} 复制结果
 */
async function copyImageToDestination(taskId, tempImagePath, context) {
  const tempDir = getTempDir();
  const sourceImagePath = path.join(tempDir, tempImagePath);

  // 如果没有 context 或没有指定目标类型，直接返回临时路径
  if (!context || !context.source) {
    return {
      imagePath: tempImagePath,
      imageUrl: `/api/temp/${taskId}/image.png`,
      copied: false
    };
  }

  const { source, projectId } = context;

  // 根据 source 类型处理不同的目标位置
  if (source === 'frame-image') {
    // 定帧图片：复制到定帧目录
    const { storyboardId, frameId } = context;
    if (!projectId || !storyboardId || !frameId) {
      throw new Error('定帧图片生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const storyboardsDir = path.join(projectDir, '05_分镜任务');
    let frameDir = null;

    try {
      const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
          const storyboardData = await readJson(storyboardDataPath);
          if (storyboardData && storyboardData.id === storyboardId) {
            const framesDir = path.join(storyboardsDir, entry.name, '定帧图库');
            const frameEntries = await fs.readdir(framesDir, { withFileTypes: true });
            
            for (const frameEntry of frameEntries) {
              if (frameEntry.isDirectory()) {
                const frameDataPath = path.join(framesDir, frameEntry.name, '画面.json');
                const frameData = await readJson(frameDataPath);
                if (frameData && frameData.id === frameId) {
                  frameDir = path.join(framesDir, frameEntry.name);
                  break;
                }
              }
            }
          }
        }
      }
    } catch (error) {
      throw new Error('定帧目录不存在');
    }

    if (!frameDir) {
      throw new Error('定帧目录不存在');
    }

    // 创建 img 子目录
    const imgDir = path.join(frameDir, 'img');
    await ensureDir(imgDir);

    // 生成时间戳文件名（格式：画面_YYYYMMDD_HHMMSS.png）
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const timestamp = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    const imageFileName = `画面_${timestamp}.png`;
    const destImagePath = path.join(imgDir, imageFileName);
    
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');
    
    // 更新定帧的图片路径
    const frameDataPath = path.join(frameDir, '画面.json');
    const frameData = await readJson(frameDataPath);
    if (frameData) {
      frameData.imagePath = relativePath;
      await writeJson(frameDataPath, frameData);
    }

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else if (source === 'character-front') {
    // 角色正面图：复制到角色 img 目录
    const { characterId } = context;
    if (!projectId || !characterId) {
      throw new Error('角色正面图生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const charactersDir = path.join(projectDir, '02_角色资产');
    let charDir = null;

    try {
      const entries = await fs.readdir(charactersDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
          const charData = await readJson(charDataPath);
          if (charData && charData.id === characterId) {
            charDir = path.join(charactersDir, entry.name);
            break;
          }
        }
      }
    } catch (error) {
      throw new Error('角色目录不存在');
    }

    if (!charDir) {
      throw new Error('角色目录不存在');
    }

    const imgDir = path.join(charDir, 'img');
    await ensureDir(imgDir);

    const destImagePath = path.join(imgDir, 'front.png');
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else if (source === 'character-turnaround') {
    // 角色三视图：复制到角色 img 目录
    const { characterId } = context;
    if (!projectId || !characterId) {
      throw new Error('角色三视图生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const charactersDir = path.join(projectDir, '02_角色资产');
    let charDir = null;

    try {
      const entries = await fs.readdir(charactersDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
          const charData = await readJson(charDataPath);
          if (charData && charData.id === characterId) {
            charDir = path.join(charactersDir, entry.name);
            break;
          }
        }
      }
    } catch (error) {
      throw new Error('角色目录不存在');
    }

    if (!charDir) {
      throw new Error('角色目录不存在');
    }

    const imgDir = path.join(charDir, 'img');
    await ensureDir(imgDir);

    const destImagePath = path.join(imgDir, 'turnaround.png');
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else if (source === 'scene-main') {
    // 场景主图：复制到场景 img 目录
    const { sceneId } = context;
    if (!projectId || !sceneId) {
      throw new Error('场景主图生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const scenesDir = path.join(projectDir, '03_场景资产');
    let sceneDir = null;

    try {
      const entries = await fs.readdir(scenesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
          const sceneData = await readJson(sceneDataPath);
          if (sceneData && sceneData.id === sceneId) {
            sceneDir = path.join(scenesDir, entry.name);
            break;
          }
        }
      }
    } catch (error) {
      throw new Error('场景目录不存在');
    }

    if (!sceneDir) {
      throw new Error('场景目录不存在');
    }

    const imgDir = path.join(sceneDir, 'img');
    await ensureDir(imgDir);

    const destImagePath = path.join(imgDir, 'main.png');
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else if (source === 'scene-multi-angle') {
    // 多角度场景图：复制到场景 img 目录
    const { sceneId } = context;
    if (!projectId || !sceneId) {
      throw new Error('多角度场景图生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const scenesDir = path.join(projectDir, '03_场景资产');
    let sceneDir = null;

    try {
      const entries = await fs.readdir(scenesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
          const sceneData = await readJson(sceneDataPath);
          if (sceneData && sceneData.id === sceneId) {
            sceneDir = path.join(scenesDir, entry.name);
            break;
          }
        }
      }
    } catch (error) {
      throw new Error('场景目录不存在');
    }

    if (!sceneDir) {
      throw new Error('场景目录不存在');
    }

    const imgDir = path.join(sceneDir, 'img');
    await ensureDir(imgDir);

    const destImagePath = path.join(imgDir, 'multi_angle.png');
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else if (source === 'segment-frame') {
    // Segment 定帧图片：复制到 02_剧本结构/定帧工作台/{segmentId}/img/
    const { segmentId, shotId } = context;
    if (!projectId || !segmentId || !shotId) {
      throw new Error('Segment定帧图片生成缺少必要的上下文信息');
    }

    const projectDir = getProjectDir(projectId);
    const imgDir = path.join(projectDir, '02_剧本结构', '定帧工作台', segmentId, 'img');
    await ensureDir(imgDir);

    // 生成时间戳文件名（格式：shot_{shotId}_{YYYYMMDD_HHMMSS}.png）
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const timestamp = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    const imageFileName = `shot_${shotId}_${timestamp}.png`;
    const destImagePath = path.join(imgDir, imageFileName);
    
    await copyFile(sourceImagePath, destImagePath);

    const relativePath = path.relative(projectDir, destImagePath).replace(/\\/g, '/');

    return {
      imagePath: relativePath,
      imageUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destImagePath,
      copied: true
    };

  } else {
    // 未知的 source 类型，返回临时路径
    return {
      imagePath: tempImagePath,
      imageUrl: `/api/temp/${taskId}/image.png`,
      copied: false
    };
  }
}

/**
 * 处理图片生成任务
 * @param {Object} task - 任务数据
 * @returns {Promise<Object>} 生成结果
 */
async function processImageGeneration(task) {
  const { taskId, provider, mode, prompt, referenceImages, options, context } = task;

  console.log(`[IMAGE-GEN] [${taskId}] 开始处理任务: provider=${provider}, mode=${mode}`);
  console.log(`[IMAGE-GEN] [${taskId}] 提示词: ${prompt}`);

  try {
    // 创建 Provider 实例
    const providerInstance = createProvider(provider);

    // 获取 Provider 配置以确定并发限制
    const providerConfig = imageProvidersConfig[provider];
    if (providerConfig && providerConfig.maxConcurrent) {
      taskQueue.maxConcurrent = providerConfig.maxConcurrent;
    }

    let result;

    // 根据模式调用不同的方法
    if (mode === 'text-to-image') {
      // 文生图
      result = await providerInstance.textToImage(prompt, {
        aspectRatio: options.aspectRatio,
        resolution: options.resolution,
        size: options.size, // 支持即梦 4.5 的 size 参数
        enableBase64Output: options.enableBase64Output || false,
        enableSyncMode: true
      });
    } else if (mode === 'image-edit') {
      // 图生图
      if (!referenceImages || referenceImages.length === 0) {
        throw new Error('图生图模式需要提供参考图片');
      }
      result = await providerInstance.imageEdit(prompt, referenceImages, {
        aspectRatio: options.aspectRatio,
        resolution: options.resolution,
        size: options.size, // 支持即梦 4.5 的 size 参数
        enableBase64Output: options.enableBase64Output || false,
        enableSyncMode: true
      });
    } else {
      throw new Error(`不支持的生成模式: ${mode}`);
    }

    if (!result.success || !result.imageData || result.imageData.length === 0) {
      throw new Error('图片生成失败：未返回图片数据');
    }

    console.log(`[IMAGE-GEN] [${taskId}] API 调用成功，开始保存图片...`);

    // 保存图片到临时目录
    const saveResult = await saveImage(taskId, result.imageData);

    console.log(`[IMAGE-GEN] [${taskId}] 图片已保存至临时目录: ${saveResult.imagePath}`);

    // 根据 context 将图片复制到目标位置
    let finalResult = {
      imagePath: saveResult.imagePath,
      imageUrl: saveResult.imageUrl,
      fileSize: saveResult.fileSize,
      originalResponse: result.originalResponse
    };

    // 只有 skipCopy 不为 true 时才复制到目标位置
    if (context && context.source && !context.skipCopy) {
      try {
        const copyResult = await copyImageToDestination(taskId, saveResult.imagePath, context);
        finalResult = {
          ...finalResult,
          ...copyResult
        };
        console.log(`[IMAGE-GEN] [${taskId}] 图片已复制到目标位置: ${copyResult.imagePath}`);
      } catch (error) {
        console.error(`[IMAGE-GEN] [${taskId}] 复制图片到目标位置失败:`, error);
        // 即使复制失败，也返回临时路径，不抛出错误
      }
    }

    console.log(`[IMAGE-GEN] [${taskId}] 任务完成`);

    return finalResult;

  } catch (error) {
    console.error(`[IMAGE-GEN] [${taskId}] 任务处理失败:`, error);
    throw error;
  }
}

// 设置任务队列的处理器
taskQueue.setProcessor(processImageGeneration);

/**
 * 提交图片生成任务
 * @param {Object} params - 任务参数
 * @param {string} params.provider - Provider 名称
 * @param {string} params.mode - 生成模式 (text-to-image | image-edit)
 * @param {string} params.prompt - 提示词
 * @param {Array<string>} params.referenceImages - 参考图片（Base64 格式，图生图模式需要）
 * @param {Object} params.options - 生成选项
 * @param {Object} params.context - 上下文信息（可选）
 * @returns {Promise<string>} 返回 taskId
 */
export async function submitTask(params) {
  const { provider, mode, prompt, referenceImages = [], options = {}, context = {} } = params;

  // 参数验证
  if (!provider) {
    throw new Error('provider 参数不能为空');
  }
  if (!mode || !['text-to-image', 'image-edit'].includes(mode)) {
    throw new Error('mode 参数必须是 text-to-image 或 image-edit');
  }
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('prompt 参数不能为空');
  }
  if (mode === 'image-edit' && (!referenceImages || referenceImages.length === 0)) {
    throw new Error('图生图模式需要提供 referenceImages');
  }

  // 添加任务到队列
  const taskId = await taskQueue.addTask({
    provider,
    mode,
    prompt,
    referenceImages,
    options,
    context
  });

  console.log(`[IMAGE-GEN] [${taskId}] 任务已提交: provider=${provider}, mode=${mode}`);

  return taskId;
}

/**
 * 获取任务状态
 * @param {string} taskId - 任务ID
 * @returns {Promise<Object>} 任务状态和结果
 */
export async function getTaskStatus(taskId) {
  const task = await taskQueue.getTask(taskId);
  
  if (!task) {
    throw new Error(`任务不存在: ${taskId}`);
  }

  // 构建返回数据
  const result = {
    taskId: task.taskId,
    status: task.status,
    provider: task.provider,
    mode: task.mode,
    prompt: task.prompt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt
  };

  // 如果已完成，添加结果
  if (task.status === 'completed' && task.result) {
    result.result = {
      imageUrl: task.result.imageUrl,
      imagePath: task.result.imagePath,
      fileSize: task.result.fileSize
    };
    
    // 如果已复制到目标位置，添加目标路径信息
    if (task.result.copied && task.result.fullPath) {
      result.result.relativePath = task.result.imagePath;
      result.result.fullPath = task.result.fullPath;
    }
  }

  // 如果失败，添加错误信息
  if (task.status === 'failed' && task.error) {
    result.error = {
      message: task.error.message
    };
  }

  // 如果已取消
  if (task.status === 'cancelled') {
    result.message = '任务已取消';
  }

  return result;
}

/**
 * 取消任务
 * @param {string} taskId - 任务ID
 */
export async function cancelTask(taskId) {
  await taskQueue.cancelTask(taskId);
  console.log(`[IMAGE-GEN] [${taskId}] 任务已取消`);
}

/**
 * 初始化服务
 * 恢复未完成的任务
 */
export async function initialize() {
  console.log('[IMAGE-GEN] 初始化图片生成服务...');
  await taskQueue.recoverTasks();
  console.log('[IMAGE-GEN] 图片生成服务初始化完成');
}

