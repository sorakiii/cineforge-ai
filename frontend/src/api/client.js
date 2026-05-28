import axios from 'axios';
import { API_BASE_URL } from '@/lib/config';

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 300000, // 5 分钟超时，给 AI 调用足够时间
});

// 请求拦截器
client.interceptors.request.use(
  (config) => {
    // 如果是 FormData，让浏览器自动设置 Content-Type（包括 boundary）
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
client.interceptors.response.use(
  (response) => {
    // 后端返回格式: { success: true, data: ..., message: ... }
    if (response.data && response.data.success !== undefined) {
      return response.data.data; // 直接返回 data 字段
    }
    return response.data;
  },
  (error) => {
    const message = error.response?.data?.message || error.message || '请求失败';
    return Promise.reject(new Error(message));
  }
);

export default client;

