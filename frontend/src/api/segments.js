/**
 * 场次(Segments) API
 * 提供场次相关的接口：分镜生成、提示词生成等
 */

import client from './client';

/**
 * 生成分镜列表和空间拓扑
 * @param {string} projectId - 项目ID
 * @param {string} segmentId - 场次ID
 * @param {string} segmentTitle - 场次标题
 * @param {string} segmentContent - 场次内容
 * @returns {Promise<{sceneMap: Object, shots: Array}>}
 */
export async function generateShotList(projectId, segmentId, segmentTitle, segmentContent) {
  return client.post('/segments/generate-shots', { projectId, segmentId, segmentTitle, segmentContent });
}

/**
 * 批量生成渲染提示词
 * @param {Array} shots - 分镜列表
 * @param {Object} sceneMap - 场景拓扑
 * @returns {Promise<Array>} 带有 renderPrompt 的分镜列表
 */
export async function batchGeneratePrompts(shots, sceneMap) {
  return client.post('/segments/batch-prompts', { shots, sceneMap });
}

/**
 * 重新生成单个分镜的渲染提示词
 * @param {Object} shot - 分镜对象
 * @param {Object} sceneMap - 场景拓扑
 * @returns {Promise<Object>} renderPrompt 对象
 */
export async function regenerateSinglePrompt(shot, sceneMap) {
  return client.post('/segments/regenerate-prompt', { shot, sceneMap });
}

export default {
  generateShotList,
  batchGeneratePrompts,
  regenerateSinglePrompt
};

