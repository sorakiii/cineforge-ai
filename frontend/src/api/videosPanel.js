/**
 * 视频管理面板 API
 */
import client from './client';

/**
 * 获取项目所有分镜的视频数据
 * @param {string} projectId - 项目ID
 */
export const getAllSegmentsVideoData = async (projectId) => {
  const response = await client.get(`/segments/projects/${projectId}/all-videos`);
  return response;
};

/**
 * 获取项目进行中的视频任务
 * @param {string} projectId - 项目ID
 */
export const getPendingVideoTasks = async (projectId) => {
  const response = await client.get(`/video-gen/tasks?projectId=${projectId}`);
  return response;
};

/**
 * 提交视频生成任务
 * @param {Object} data - 任务数据
 * @param {string} data.provider - Provider 名称 (kling)
 * @param {string} data.mode - 生成模式 (image-to-video)
 * @param {string} data.prompt - 提示词
 * @param {string} data.sourceImage - 源图片（Base64 格式）
 * @param {Object} data.options - 生成选项 { duration, mode }
 * @param {Object} data.context - 上下文信息 { projectId, segmentId, shotId, source }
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

/**
 * 更新单个定帧的视频配置（frame 级别独立配置）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} frameId - Frame ID（'original' 或裁剪图 ID）
 * @param {Object} config - 视频配置 { prompt, duration, mode }
 */
export const updateFrameVideoConfig = async (projectId, segmentId, shotId, frameId, config) => {
  const response = await client.put(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/frames/${frameId}/video-config`,
    { config }
  );
  return response;
};

