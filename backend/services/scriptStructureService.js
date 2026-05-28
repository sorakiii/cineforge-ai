/**
 * 剧本结构服务
 * 提供剧本分镜数据的持久化读写功能
 */

import path from 'path';
import {
  readJson,
  writeJson,
  getProjectDir
} from '../utils/fileHelper.js';

/**
 * 获取剧本结构数据
 * @param {string} projectId - 项目ID
 * @returns {Promise<{segments: Array, updatedAt: string|null}>}
 */
export async function getScriptStructure(projectId) {
  const filePath = path.join(getProjectDir(projectId), '02_剧本结构', 'segments.json');
  const data = await readJson(filePath);
  
  if (!data) {
    return { segments: [], updatedAt: null };
  }
  
  // 修复中间状态：检测并重置异常的"生成中"状态
  // 当用户在请求过程中退出页面时，状态可能卡在 GENERATING_SHOTS 或 GENERATING_PROMPTS
  if (data.segments && data.segments.length > 0) {
    data.segments = data.segments.map(segment => {
      // 如果状态是 GENERATING_SHOTS 但没有 shots 数据，重置为 PENDING
      if (segment.status === 'GENERATING_SHOTS' && (!segment.shots || segment.shots.length === 0)) {
        return { ...segment, status: 'PENDING' };
      }
      // 如果状态是 GENERATING_PROMPTS，重置为 DRAFTING_SHOTS（因为已经有 shots 了）
      if (segment.status === 'GENERATING_PROMPTS') {
        return { ...segment, status: 'DRAFTING_SHOTS' };
      }
      return segment;
    });
  }
  
  return data;
}

/**
 * 保存剧本结构数据
 * @param {string} projectId - 项目ID
 * @param {Object} data - 剧本结构数据
 * @param {Array} data.segments - 场次列表
 * @returns {Promise<{segments: Array, updatedAt: string}>}
 */
export async function saveScriptStructure(projectId, data) {
  const filePath = path.join(getProjectDir(projectId), '02_剧本结构', 'segments.json');
  const saveData = {
    segments: data.segments || [],
    updatedAt: new Date().toISOString()
  };
  await writeJson(filePath, saveData);
  return saveData;
}

/**
 * 更新单个 segment
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - Segment ID
 * @param {Object} updates - 要更新的字段
 * @returns {Promise<{segments: Array, updatedAt: string}>}
 */
export async function updateSegment(projectId, segmentId, updates) {
  const data = await getScriptStructure(projectId);
  const segmentIndex = data.segments.findIndex(s => s.id === segmentId);
  if (segmentIndex === -1) {
    throw new Error(`Segment ${segmentId} not found`);
  }
  data.segments[segmentIndex] = { ...data.segments[segmentIndex], ...updates };
  return saveScriptStructure(projectId, data);
}

export default {
  getScriptStructure,
  saveScriptStructure,
  updateSegment
};

