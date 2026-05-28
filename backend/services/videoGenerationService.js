import axios from 'axios';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { createVideoProvider } from './providers/index.js';
import videoTaskQueue from './videoTaskQueue.js';
import { ensureDir, writeJson, readJson, getProjectDir } from '../utils/fileHelper.js';
import videoProvidersConfig from '../config/videoProviders.js';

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
 * 保存视频到文件系统
 * @param {string} taskId - 任务ID
 * @param {string} videoUrl - 视频 URL
 * @returns {Promise<Object>} 保存结果
 */
async function saveVideo(taskId, videoUrl) {
  const taskDir = getTaskDir(taskId);
  await ensureDir(taskDir);

  let videoPath = null;
  let localVideoUrl = null;

  try {
    // 下载视频
    console.log(`[VIDEO-GEN] [${taskId}] 开始下载视频: ${videoUrl}`);
    
    const response = await axios.get(videoUrl, {
      responseType: 'arraybuffer',
      timeout: 120000  // 2分钟超时
    });

    videoPath = path.join(taskDir, 'video.mp4');
    await fs.writeFile(videoPath, Buffer.from(response.data));

    localVideoUrl = `/api/temp/${taskId}/video.mp4`;

    const stats = await fs.stat(videoPath);
    console.log(`[VIDEO-GEN] [${taskId}] 视频已保存: ${videoPath} (大小: ${stats.size} 字节)`);

    return {
      videoPath: path.relative(getTempDir(), videoPath),
      videoUrl: localVideoUrl,
      fileSize: stats.size
    };

  } catch (error) {
    throw new Error(`下载视频失败: ${error.message}`);
  }
}

/**
 * 根据 context 将视频复制到目标位置
 * @param {string} taskId - 任务ID
 * @param {string} tempVideoPath - 临时视频路径（相对于 temp 目录）
 * @param {Object} context - 上下文信息
 * @returns {Promise<Object>} 复制结果
 */
async function copyVideoToDestination(taskId, tempVideoPath, context) {
  const tempDir = getTempDir();
  const sourceVideoPath = path.join(tempDir, tempVideoPath);

  // 如果没有 context 或没有指定目标类型，直接返回临时路径
  if (!context || !context.source) {
    return {
      videoPath: tempVideoPath,
      videoUrl: `/api/temp/${taskId}/video.mp4`,
      copied: false
    };
  }

  const { source, projectId, segmentId, shotId, frameId } = context;

  // Segment 视频：复制到 segment shot 目录
  if (source === 'segment-video' && projectId && segmentId && shotId) {
    const projectDir = getProjectDir(projectId);
    const segmentDir = path.join(projectDir, '02_剧本结构', '定帧工作台', segmentId);
    const shotDir = path.join(segmentDir, shotId);

    try {
      await ensureDir(shotDir);
    } catch (error) {
      throw new Error('Shot 目录不存在');
    }

    // 创建视频目录
    const videosDir = path.join(shotDir, 'videos');
    await ensureDir(videosDir);

    // 生成时间戳文件名
    const timestamp = Date.now();
    const videoFileName = `视频_${timestamp}.mp4`;
    const destVideoPath = path.join(videosDir, videoFileName);

    // 复制视频文件
    await fs.copyFile(sourceVideoPath, destVideoPath);

    const relativePath = path.relative(projectDir, destVideoPath).replace(/\\/g, '/');

    // 保存视频元数据 JSON（包含 frameId）
    const videoId = uuidv4();
    const videoMetadata = {
      id: videoId,
      taskId,
      shotId,
      frameId: frameId || 'original',  // 关联到具体的定帧
      name: `视频_${timestamp}`,
      videoPath: `videos/${videoFileName}`,
      prompt: context.prompt || '',
      status: 'completed',
      provider: context.provider || 'sora2',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString()
    };

    const metadataPath = path.join(videosDir, `视频_${timestamp}.json`);
    await writeJson(metadataPath, videoMetadata);

    console.log(`[VIDEO-GEN] [${taskId}] 视频已复制到项目目录: ${relativePath} (frameId: ${frameId || 'original'})`);

    return {
      videoPath: relativePath,
      videoUrl: `/api/data/${projectId}/${relativePath}`,
      fullPath: destVideoPath,
      metadataPath: metadataPath,
      videoMetadata,
      copied: true
    };
  }

  // 未知的 source 类型，返回临时路径
  return {
    videoPath: tempVideoPath,
    videoUrl: `/api/temp/${taskId}/video.mp4`,
    copied: false
  };
}

/**
 * 处理视频生成任务
 * @param {Object} task - 任务数据
 * @returns {Promise<Object>} 生成结果
 */
async function processVideoGeneration(task) {
  const { taskId, provider, mode, prompt, sourceImage, options, context } = task;

  console.log(`[VIDEO-GEN] [${taskId}] 开始处理任务: provider=${provider}, mode=${mode}`);
  console.log(`[VIDEO-GEN] [${taskId}] 提示词: ${prompt}`);

  try {
    // 创建 Provider 实例
    const providerInstance = createVideoProvider(provider);

    // 获取 Provider 配置以确定并发限制
    const providerConfig = videoProvidersConfig[provider];
    if (providerConfig && providerConfig.maxConcurrent) {
      videoTaskQueue.maxConcurrent = providerConfig.maxConcurrent;
    }

    let result;

    // 根据模式调用不同的方法
    if (mode === 'image-to-video') {
      // 图生视频
      if (!sourceImage) {
        throw new Error('图生视频模式需要提供源图片');
      }
      result = await providerInstance.imageToVideo(prompt, sourceImage, options);
    } else if (mode === 'text-to-video') {
      // 文生视频
      result = await providerInstance.textToVideo(prompt, options);
    } else {
      throw new Error(`不支持的生成模式: ${mode}`);
    }

    if (!result.success || !result.videoUrl) {
      throw new Error('视频生成失败：未返回视频数据');
    }

    console.log(`[VIDEO-GEN] [${taskId}] API 调用成功，视频 URL: ${result.videoUrl}`);

    // 保存视频到临时目录
    const saveResult = await saveVideo(taskId, result.videoUrl);

    console.log(`[VIDEO-GEN] [${taskId}] 视频已保存至临时目录: ${saveResult.videoPath}`);

    // 根据 context 将视频复制到目标位置
    let finalResult = {
      videoPath: saveResult.videoPath,
      videoUrl: saveResult.videoUrl,
      fileSize: saveResult.fileSize,
      externalTaskId: result.externalTaskId,
      originalResponse: result.originalResponse
    };

    if (context && context.source) {
      try {
        const copyResult = await copyVideoToDestination(taskId, saveResult.videoPath, {
          ...context,
          prompt,
          provider
        });
        finalResult = {
          ...finalResult,
          ...copyResult
        };
        console.log(`[VIDEO-GEN] [${taskId}] 视频已复制到目标位置: ${copyResult.videoPath}`);
      } catch (error) {
        console.error(`[VIDEO-GEN] [${taskId}] 复制视频到目标位置失败:`, error);
        // 即使复制失败，也返回临时路径，不抛出错误
      }
    }

    console.log(`[VIDEO-GEN] [${taskId}] 任务完成`);

    return finalResult;

  } catch (error) {
    console.error(`[VIDEO-GEN] [${taskId}] 任务处理失败:`, error);
    throw error;
  }
}

// 设置任务队列的处理器
videoTaskQueue.setProcessor(processVideoGeneration);

/**
 * 提交视频生成任务
 * @param {Object} params - 任务参数
 * @param {string} params.provider - Provider 名称
 * @param {string} params.mode - 生成模式 (image-to-video | text-to-video)
 * @param {string} params.prompt - 提示词
 * @param {string} params.sourceImage - 源图片（Base64 格式，图生视频模式需要）
 * @param {Object} params.options - 生成选项
 * @param {Object} params.context - 上下文信息（可选）
 * @returns {Promise<string>} 返回 taskId
 */
export async function submitVideoTask(params) {
  const { provider, mode = 'image-to-video', prompt, sourceImage, options = {}, context = {} } = params;

  // 参数验证
  if (!provider) {
    throw new Error('provider 参数不能为空');
  }
  if (!mode || !['image-to-video', 'text-to-video'].includes(mode)) {
    throw new Error('mode 参数必须是 image-to-video 或 text-to-video');
  }
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('prompt 参数不能为空');
  }
  if (mode === 'image-to-video' && !sourceImage) {
    throw new Error('图生视频模式需要提供 sourceImage');
  }

  // 添加任务到队列
  const taskId = await videoTaskQueue.addTask({
    provider,
    mode,
    prompt,
    sourceImage,
    options,
    context
  });

  console.log(`[VIDEO-GEN] [${taskId}] 任务已提交: provider=${provider}, mode=${mode}`);

  return taskId;
}

/**
 * 获取任务状态
 * @param {string} taskId - 任务ID
 * @returns {Promise<Object>} 任务状态和结果
 */
export async function getVideoTaskStatus(taskId) {
  const task = await videoTaskQueue.getTask(taskId);
  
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
      videoUrl: task.result.videoUrl,
      videoPath: task.result.videoPath,
      fileSize: task.result.fileSize
    };
    
    // 如果已复制到目标位置，添加目标路径信息
    if (task.result.copied && task.result.fullPath) {
      result.result.relativePath = task.result.videoPath;
      result.result.fullPath = task.result.fullPath;
      result.result.videoMetadata = task.result.videoMetadata;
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
export async function cancelVideoTask(taskId) {
  await videoTaskQueue.cancelTask(taskId);
  console.log(`[VIDEO-GEN] [${taskId}] 任务已取消`);
}

/**
 * 获取项目的进行中视频任务
 * @param {string} projectId - 项目ID
 * @returns {Promise<Array>} 进行中的任务列表
 */
export async function getProjectVideoTasks(projectId) {
  if (!projectId) {
    throw new Error('projectId 参数不能为空');
  }

  // 获取该项目所有任务
  const allTasks = await videoTaskQueue.getTasksByContext(projectId);
  
  // 筛选进行中的任务（pending, processing）
  const pendingTasks = allTasks.filter(task => 
    task.status === 'pending' || task.status === 'processing'
  );

  // 返回简化的任务信息
  return pendingTasks.map(task => ({
    taskId: task.taskId,
    status: task.status,
    provider: task.provider,
    mode: task.mode,
    prompt: task.prompt,
    context: task.context,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt
  }));
}

/**
 * 初始化服务
 * 恢复未完成的任务
 */
export async function initializeVideoService() {
  console.log('[VIDEO-GEN] 初始化视频生成服务...');
  await videoTaskQueue.recoverTasks();
  console.log('[VIDEO-GEN] 视频生成服务初始化完成');
}
