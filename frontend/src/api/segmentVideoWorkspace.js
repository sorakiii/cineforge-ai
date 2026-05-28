/**
 * Segment 视频工作台 API
 */
import client from './client';

/**
 * 获取 Segment 所有 shot 的图片列表
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 */
export const getSegmentShotImages = async (projectId, segmentId) => {
  const response = await client.get(`/segments/projects/${projectId}/segments/${segmentId}/shots/images`);
  return response;
};

/**
 * 获取 Segment 所有 shot 的视频列表
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 */
export const getSegmentShotVideos = async (projectId, segmentId) => {
  const response = await client.get(`/segments/projects/${projectId}/segments/${segmentId}/shots/videos`);
  return response;
};

/**
 * 更新单个 shot 的视频生成配置
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Object} config - 视频配置数据
 */
export const updateShotVideoConfig = async (projectId, segmentId, shotId, config) => {
  const response = await client.put(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/video-config`,
    { config }
  );
  return response;
};

