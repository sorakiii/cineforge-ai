import axios from 'axios';
import BaseImageProvider from './BaseImageProvider.js';
import { logHttpRequest, logHttpResponse } from '../../utils/helpers.js';

/**
 * Gemini 3 Pro 图片生成 Provider
 * 基于 302.AI 的 Gemini-3-Pro 同步图片生成 API
 */
export default class Gemini3ProProvider extends BaseImageProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.textToImageUrl = `${config.baseUrl}${config.endpoints.textToImage}`;
    this.imageEditUrl = `${config.baseUrl}${config.endpoints.imageEdit}`;
    this.timeout = config.timeout || 300000;

    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY 未设置，请在环境变量中配置');
    }
  }

  /**
   * 文生图
   * @param {string} prompt - 图片描述提示词
   * @param {Object} options - 生成选项
   * @returns {Promise<Object>} 返回包含图片数据的对象
   */
  async textToImage(prompt, options = {}) {
    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };

    // 构建请求体
    const payload = {
      prompt
    };

    // 添加可选参数
    if (validatedOptions.aspectRatio) {
      payload.aspect_ratio = validatedOptions.aspectRatio;
    }
    if (validatedOptions.resolution) {
      payload.resolution = validatedOptions.resolution;
    }
    if (validatedOptions.enableSyncMode !== undefined) {
      payload.enable_sync_mode = validatedOptions.enableSyncMode;
    } else {
      payload.enable_sync_mode = true; // 默认启用同步模式
    }
    if (validatedOptions.enableBase64Output !== undefined) {
      payload.enable_base64_output = validatedOptions.enableBase64Output;
    }
    if (validatedOptions.callback) {
      payload.callback = validatedOptions.callback;
    }

    // 记录请求日志
    logHttpRequest('GEMINI-3-PRO', this.textToImageUrl, headers, payload);

    try {
      // 发送 POST 请求
      const response = await axios.post(
        this.textToImageUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('GEMINI-3-PRO', response.status, response.data, response.headers);

      // 检查响应状态
      if (response.data.code && response.data.code !== 200) {
        throw new Error(response.data.message || 'API 调用失败');
      }

      // 提取图片数据
      const imageData = this.extractImageData(response.data);

      return {
        success: true,
        imageData,
        originalResponse: response.data
      };

    } catch (error) {
      console.error('[GEMINI-3-PRO] 文生图失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.message || errorData?.error || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`请求超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`文生图失败: ${error.message}`);
      }
    }
  }

  /**
   * 图生图
   * @param {string} prompt - 图片描述提示词
   * @param {Array<string>} referenceImages - 参考图片数组（Base64 格式，格式为 data:image/<格式>;base64,<base64_data>）
   * @param {Object} options - 生成选项
   * @returns {Promise<Object>} 返回包含图片数据的对象
   */
  async imageEdit(prompt, referenceImages = [], options = {}) {
    if (!referenceImages || referenceImages.length === 0) {
      throw new Error('图生图模式需要提供参考图片');
    }

    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };

    // 构建请求体
    const payload = {
      prompt,
      images: referenceImages  // 图片 Base64 数据数组
    };

    // 添加可选参数
    if (validatedOptions.aspectRatio) {
      payload.aspect_ratio = validatedOptions.aspectRatio;
    }
    if (validatedOptions.resolution) {
      payload.resolution = validatedOptions.resolution;
    }
    if (validatedOptions.enableSyncMode !== undefined) {
      payload.enable_sync_mode = validatedOptions.enableSyncMode;
    } else {
      payload.enable_sync_mode = true; // 默认启用同步模式
    }
    if (validatedOptions.enableBase64Output !== undefined) {
      payload.enable_base64_output = validatedOptions.enableBase64Output;
    }
    if (validatedOptions.callback) {
      payload.callback = validatedOptions.callback;
    }

    // 记录请求日志
    logHttpRequest('GEMINI-3-PRO', this.imageEditUrl, headers, {
      ...payload,
      images: referenceImages.map(img => `[Base64数据，长度: ${img.length} 字符]`)
    });

    try {
      // 发送 POST 请求
      const response = await axios.post(
        this.imageEditUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('GEMINI-3-PRO', response.status, response.data, response.headers);

      // 检查响应状态
      if (response.data.code && response.data.code !== 200) {
        throw new Error(response.data.message || 'API 调用失败');
      }

      // 提取图片数据
      const imageData = this.extractImageData(response.data);

      return {
        success: true,
        imageData,
        originalResponse: response.data
      };

    } catch (error) {
      console.error('[GEMINI-3-PRO] 图生图失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.message || errorData?.error || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`请求超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`图生图失败: ${error.message}`);
      }
    }
  }

  /**
   * 从 API 响应中提取图片 URL 或 Base64 数据
   * @param {Object} result - API 响应数据
   * @returns {Array<string>} 图片 URL 或 Base64 数据列表
   */
  extractImageData(result) {
    const imageDataList = [];

    // 尝试多种可能的响应格式
    if (result.data && typeof result.data === 'object') {
      const data = result.data;

      // 检查 outputs 字段
      if (data.outputs && Array.isArray(data.outputs)) {
        imageDataList.push(...data.outputs);
      }
      // 检查 output 字段（单数形式）
      else if (data.output) {
        if (Array.isArray(data.output)) {
          imageDataList.push(...data.output);
        } else if (typeof data.output === 'string') {
          imageDataList.push(data.output);
        }
      }
    }

    // 直接检查 outputs 字段
    if (result.outputs && Array.isArray(result.outputs)) {
      imageDataList.push(...result.outputs);
    }

    // 过滤掉空值并替换 URL 域名
    const filtered = imageDataList
      .filter(item => item && typeof item === 'string')
      .map(item => item.replace('https://file.302.ai', 'https://file.302ai.cn'));

    if (filtered.length === 0) {
      throw new Error('API 响应中未找到图片数据');
    }

    return filtered;
  }
}

