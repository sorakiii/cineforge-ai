/**
 * 前端配置文件
 * 统一管理环境变量和配置项
 */

// API 基础 URL（用于 axios 请求）
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// 后端服务地址（用于静态资源 URL 拼接）
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

/**
 * 获取静态资源的完整 URL
 * @param {string} path - 资源路径（如 /api/data/xxx 或相对路径）
 * @returns {string} 完整的 URL
 */
export function getAssetUrl(path) {
  if (!path) return '';
  // 如果已经是完整的 http URL，直接返回
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  // 否则拼接后端地址
  return `${BACKEND_URL}${path}`;
}

export default {
  API_BASE_URL,
  BACKEND_URL,
  getAssetUrl,
};

