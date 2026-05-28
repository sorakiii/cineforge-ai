import client from './client';

// 创建定帧
export const createFrame = async (data) => {
  const response = await client.post('/frames', data);
  return response;
};

// 获取定帧详情
export const getFrame = async (id, projectId, storyboardId) => {
  const response = await client.get(`/frames/${id}`, {
    params: { projectId, storyboardId },
  });
  return response;
};

// 生成提示词
export const generatePrompt = async (frameId, data) => {
  const response = await client.post(`/frames/${frameId}/generate-prompt`, data);
  return response;
};

// 生成图片
export const generateImage = async (frameId, data) => {
  const response = await client.post(`/frames/${frameId}/generate-image`, data);
  return response;
};

// 生成视频（异步任务）
export const generateVideo = async (frameId, data) => {
  const response = await client.post(`/frames/${frameId}/generate-video`, data);
  return response;
};

// 查询图片任务状态
export const getImageTaskStatus = async (taskId) => {
  const response = await client.get(`/image-gen/${taskId}`);
  return response;
};

// 查询视频任务状态
export const getVideoTaskStatus = async (taskId) => {
  const response = await client.get(`/video-gen/${taskId}`);
  return response;
};

// 获取可用的图片生成接口列表
export const getImageProviders = async () => {
  const response = await client.get('/image-gen/providers');
  return response;
};

// 获取可用的视频生成接口列表
export const getVideoProviders = async () => {
  const response = await client.get('/video-gen/providers');
  return response;
};

/**
 * 提交图片生成任务
 * @param {Object} params - 任务参数
 * @param {string} params.provider - Provider 名称 (如 "gemini-3-pro")
 * @param {string} params.mode - 生成模式 ("text-to-image" | "image-edit")
 * @param {string} params.prompt - 提示词
 * @param {Array<string>} params.referenceImages - 参考图片（Base64 格式，图生图模式需要）
 * @param {Object} params.options - 生成选项 (aspectRatio, resolution 等)
 * @param {Object} params.context - 上下文信息（可选）
 * @returns {Promise<{taskId: string, status: string}>}
 */
export const submitImageGenTask = async (params) => {
  const response = await client.post('/image-gen', params);
  return response;
};

/**
 * 轮询等待图片生成任务完成
 * @param {string} taskId - 任务ID
 * @param {Object} options - 选项
 * @param {number} options.interval - 轮询间隔（毫秒），默认 2000
 * @param {number} options.timeout - 超时时间（毫秒），默认 300000 (5分钟)
 * @param {function} options.onProgress - 进度回调
 * @returns {Promise<Object>} 任务结果
 */
export const waitForImageTask = async (taskId, options = {}) => {
  const { interval = 2000, timeout = 300000, onProgress } = options;
  const startTime = Date.now();

  while (true) {
    const status = await getImageTaskStatus(taskId);
    
    if (onProgress) {
      onProgress(status);
    }

    if (status.status === 'completed') {
      return status;
    }

    if (status.status === 'failed') {
      throw new Error(status.error?.message || '图片生成失败');
    }

    if (status.status === 'cancelled') {
      throw new Error('任务已取消');
    }

    if (Date.now() - startTime > timeout) {
      throw new Error('图片生成超时');
    }

    await new Promise(resolve => setTimeout(resolve, interval));
  }
};

