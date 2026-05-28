import client from './client';

/**
 * 提交视频生成任务
 * @param {Object} data - 任务数据
 * @param {string} data.provider - Provider 名称
 * @param {string} data.mode - 生成模式 (image-to-video | text-to-video)
 * @param {string} data.prompt - 提示词
 * @param {string} data.sourceImage - 源图片（Base64 格式）
 * @param {Object} data.options - 生成选项
 * @param {Object} data.context - 上下文信息
 */
export const submitVideoTask = async (data) => {
  const response = await client.post('/video-gen', data);
  return response;
};

/**
 * 查询视频生成任务状态
 * @param {string} taskId - 任务ID
 */
export const getVideoTaskStatus = async (taskId) => {
  const response = await client.get(`/video-gen/${taskId}`);
  return response;
};

/**
 * 取消视频生成任务
 * @param {string} taskId - 任务ID
 */
export const cancelVideoTask = async (taskId) => {
  const response = await client.delete(`/video-gen/${taskId}`);
  return response;
};
