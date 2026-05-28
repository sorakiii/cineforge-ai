/**
 * 剧本分析 API
 * 提供剧本解析和剧本结构持久化功能
 */

import client from './client';

/**
 * 解析剧本结构
 * @param {string} rawScript - 原始剧本内容
 * @returns {Promise<{segments: Array}>}
 */
export async function parseScriptStructure(rawScript) {
  return client.post('/script/parse', { rawScript });
}

/**
 * 完整解析剧本：解析结构 + 提取并保存角色和场景
 * @param {string} projectId - 项目ID
 * @param {string} rawScript - 原始剧本内容
 * @param {Object} options - 可选配置
 * @param {boolean} options.extractCharacters - 是否提取角色，默认 true
 * @param {boolean} options.extractScenes - 是否提取场景，默认 true
 * @returns {Promise<{segments: Array, characters: Array, scenes: Array}>}
 */
export async function parseScriptFull(projectId, rawScript, options = {}) {
  return client.post('/script/parse-full', {
    projectId,
    rawScript,
    options
  });
}

/**
 * 获取剧本结构数据
 * @param {string} projectId - 项目ID
 * @returns {Promise<{segments: Array, updatedAt: string|null}>}
 */
export async function getScriptStructure(projectId) {
  return client.get(`/projects/${projectId}/script-structure`);
}

/**
 * 保存剧本结构数据
 * @param {string} projectId - 项目ID
 * @param {Object} data - 剧本结构数据
 * @param {Array} data.segments - 场次列表
 * @returns {Promise<{segments: Array, updatedAt: string}>}
 */
export async function saveScriptStructure(projectId, data) {
  return client.put(`/projects/${projectId}/script-structure`, data);
}

export default {
  parseScriptStructure,
  parseScriptFull,
  getScriptStructure,
  saveScriptStructure
};
