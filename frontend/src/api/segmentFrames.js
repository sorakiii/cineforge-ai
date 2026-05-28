/**
 * Segment 定帧工作台 API
 */
import client from './client';

/**
 * 获取 Segment 的定帧数据
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 */
export const getSegmentFrameData = async (projectId, segmentId) => {
  const response = await client.get(`/segments/projects/${projectId}/segments/${segmentId}/frame-data`);
  return response;
};

/**
 * 更新单个 shot 的配置
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Object} config - 配置数据
 */
export const updateShotConfig = async (projectId, segmentId, shotId, config) => {
  const response = await client.put(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/config`,
    { config }
  );
  return response;
};

/**
 * AI 增强提示词
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} currentPrompt - 当前提示词
 */
export const enhanceShotPrompt = async (projectId, segmentId, shotId, currentPrompt) => {
  const response = await client.post(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/enhance`,
    { currentPrompt }
  );
  return response;
};

/**
 * 生成图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Object} data - 生成参数
 */
export const generateShotImage = async (projectId, segmentId, shotId, data) => {
  const response = await client.post(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/generate-image`,
    data
  );
  return response;
};

/**
 * 查询图片生成任务状态
 * @param {string} taskId - 任务ID
 */
export const getImageTaskStatus = async (taskId) => {
  const response = await client.get(`/image-gen/${taskId}`);
  return response;
};

// ==================== 定帧管理面板 API ====================

/**
 * 获取项目所有分镜的定帧数据汇总
 * @param {string} projectId - 项目ID
 */
export const getAllSegmentsFrameData = async (projectId) => {
  const response = await client.get(`/segments/projects/${projectId}/all-frames`);
  return response;
};

/**
 * 保存裁剪后的图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {Array<string>} images - Base64 编码的图片数组
 */
export const saveCroppedImages = async (projectId, segmentId, shotId, images) => {
  const response = await client.post(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/crop`,
    { images }
  );
  return response;
};

/**
 * 删除裁剪图片
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} cropId - 裁剪图片ID
 */
export const deleteCroppedImage = async (projectId, segmentId, shotId, cropId) => {
  const response = await client.delete(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/crop/${cropId}`
  );
  return response;
};

/**
 * 更新选中的定帧（多选）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string[]} selectedFrames - 选中的定帧ID数组 (包含 "original" 或 cropId)
 */
export const updateSelectedFrames = async (projectId, segmentId, shotId, selectedFrames) => {
  const response = await client.put(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/selected-frames`,
    { selectedFrames }
  );
  return response;
};

/**
 * 保存延展图（AI 生成的故事板图片）
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} image - Base64 编码的图片
 */
export const saveExtendedImage = async (projectId, segmentId, shotId, image) => {
  const response = await client.post(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/extend`,
    { image }
  );
  return response;
};

/**
 * 生成延展图（AI 故事板生成）
 * 根据参考图片方向自动选择横图/竖图提示词
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {string} shotId - Shot ID
 * @param {string} referenceImage - 参考图片的 Base64 数据
 * @returns {Promise<{taskId: string, status: string}>}
 */
export const generateExtendImage = async (projectId, segmentId, shotId, referenceImage) => {
  const response = await client.post(
    `/segments/projects/${projectId}/segments/${segmentId}/shots/${shotId}/generate-extend`,
    { referenceImage }
  );
  return response;
};

