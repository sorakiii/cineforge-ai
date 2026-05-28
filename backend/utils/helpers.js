/**
 * HTTP 请求日志辅助函数
 */

/**
 * 记录HTTP请求日志
 * @param {string} serviceName - 服务名称
 * @param {string} url - 请求URL
 * @param {Object} headers - 请求头（会隐藏敏感信息）
 * @param {Object} body - 请求体
 */
export function logHttpRequest(serviceName, url, headers, body) {
  // 隐藏敏感信息
  const safeHeaders = { ...headers };
  if (safeHeaders.Authorization) {
    safeHeaders.Authorization = 'Bearer ***';
  }

  console.log(`[${serviceName}] HTTP Request:`, {
    url,
    headers: safeHeaders,
    body: body ? JSON.stringify(body, null, 2) : null
  });
}

/**
 * 记录HTTP响应日志
 * @param {string} serviceName - 服务名称
 * @param {number} status - 响应状态码
 * @param {Object} data - 响应数据
 * @param {Object} headers - 响应头
 */
export function logHttpResponse(serviceName, status, data, headers) {
  console.log(`[${serviceName}] HTTP Response:`, {
    status,
    headers: headers || {},
    data: data ? (typeof data === 'string' ? data.substring(0, 200) : JSON.stringify(data).substring(0, 200)) : null
  });
}

