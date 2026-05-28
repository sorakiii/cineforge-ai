import axios from 'axios';
import BaseImageProvider from './BaseImageProvider.js';
import { logHttpRequest, logHttpResponse } from '../../utils/helpers.js';

/**
 * 即梦 4.5 (Seedream 4.5) 图片生成 Provider
 * 基于火山引擎 Seedream 4.5 图片生成 API
 * https://www.volcengine.com/docs/82379/1541523?lang=zh
 */
export default class Seedream45Provider extends BaseImageProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.generateUrl = `${config.baseUrl}${config.endpoints.generate}`;
    this.timeout = config.timeout || 120000;
    this.supportedSizes = config.supportedSizes || ['2K', '4K'];
    // 预定义的宽高像素值映射（宽高比 -> 像素尺寸）
    this.sizePresets = config.sizePresets || {
      '1:1': '2048x2048',
      '4:3': '2304x1728',
      '3:4': '1728x2304',
      '16:9': '2560x1440',
      '9:16': '1440x2560',
      '3:2': '2496x1664',
      '2:3': '1664x2496',
      '21:9': '3024x1296'
    };
    // 即梦 4.5 像素限制：总像素 [3686400, 16777216]，宽高比 [1/16, 16]
    this.minTotalPixels = 3686400;
    this.maxTotalPixels = 16777216;
    this.minAspectRatio = 1 / 16;
    this.maxAspectRatio = 16;
  }

  /**
   * 解析尺寸字符串为宽高
   * @param {string} sizeStr - 尺寸字符串，如 '768x1344'
   * @returns {Object|null} { width, height } 或 null
   */
  parseSize(sizeStr) {
    if (!sizeStr || typeof sizeStr !== 'string') return null;
    const match = sizeStr.match(/^(\d+)x(\d+)$/i);
    if (match) {
      return { width: parseInt(match[1], 10), height: parseInt(match[2], 10) };
    }
    return null;
  }

  /**
   * 检查像素尺寸是否符合即梦 4.5 的要求
   * @param {number} width - 宽度
   * @param {number} height - 高度
   * @returns {boolean}
   */
  isValidPixelSize(width, height) {
    const totalPixels = width * height;
    const aspectRatio = width / height;
    return (
      totalPixels >= this.minTotalPixels &&
      totalPixels <= this.maxTotalPixels &&
      aspectRatio >= this.minAspectRatio &&
      aspectRatio <= this.maxAspectRatio
    );
  }

  /**
   * 根据宽高比找到最接近的预设尺寸
   * @param {number} width - 原始宽度
   * @param {number} height - 原始高度
   * @returns {string} 最接近的预设尺寸
   */
  findClosestPresetSize(width, height) {
    const targetRatio = width / height;
    let closestPreset = '2048x2048';
    let minDiff = Infinity;

    for (const [ratioStr, sizeStr] of Object.entries(this.sizePresets)) {
      const parsed = this.parseSize(sizeStr);
      if (!parsed) continue;
      
      const presetRatio = parsed.width / parsed.height;
      const diff = Math.abs(presetRatio - targetRatio);
      
      if (diff < minDiff) {
        minDiff = diff;
        closestPreset = sizeStr;
      }
    }

    console.log(`[SEEDREAM-4-5] 尺寸转换: ${width}x${height} (比例 ${targetRatio.toFixed(3)}) -> ${closestPreset}`);
    return closestPreset;
  }

  /**
   * 验证选项参数（重写基类方法以支持 size 参数）
   * @param {Object} options - 选项对象
   * @returns {Object} 验证后的选项对象
   */
  validateOptions(options = {}) {
    const validated = { ...options };

    // 处理 size 参数
    if (validated.size) {
      // 检查是否是支持的分辨率标识（2K, 4K）
      if (this.supportedSizes.includes(validated.size) || this.supportedSizes.includes(validated.size.toUpperCase())) {
        validated.size = validated.size.toUpperCase();
        return validated;
      }

      // 检查是否是像素尺寸格式（如 768x1344）
      const parsed = this.parseSize(validated.size);
      if (parsed) {
        // 检查是否符合即梦 4.5 的像素限制
        if (this.isValidPixelSize(parsed.width, parsed.height)) {
          // 符合要求，直接使用
          return validated;
        } else {
          // 不符合要求，转换为最接近的预设尺寸
          validated.size = this.findClosestPresetSize(parsed.width, parsed.height);
          return validated;
        }
      }

      // 检查是否是预设的宽高比
      if (this.sizePresets[validated.size]) {
        validated.size = this.sizePresets[validated.size];
        return validated;
      }

      // 无法识别的尺寸格式，使用默认值
      console.warn(`[SEEDREAM-4-5] 无法识别的尺寸格式: ${validated.size}，使用默认值 2K`);
      validated.size = '2K';
    }

    // 如果提供了 aspectRatio，转换为对应的像素尺寸
    if (validated.aspectRatio && !validated.size) {
      if (this.sizePresets[validated.aspectRatio]) {
        validated.size = this.sizePresets[validated.aspectRatio];
      } else {
        // 尝试解析宽高比并找到最接近的预设
        const ratioMatch = validated.aspectRatio.match(/^(\d+):(\d+)$/);
        if (ratioMatch) {
          const w = parseInt(ratioMatch[1], 10);
          const h = parseInt(ratioMatch[2], 10);
          validated.size = this.findClosestPresetSize(w, h);
        }
      }
    }

    // 如果提供了 resolution，转换为 size
    if (validated.resolution && !validated.size) {
      validated.size = validated.resolution.toUpperCase();
    }

    return validated;
  }

  /**
   * 文生图
   * @param {string} prompt - 图片描述提示词
   * @param {Object} options - 生成选项
   * @param {string} options.size - 图片尺寸，如 '2K', '1024x1024' 等
   * @param {number} options.n - 生成图片数量，默认 1
   * @param {boolean} options.watermark - 是否添加水印，默认 false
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
      model: this.model,
      prompt: prompt,
      size: validatedOptions.size || '2K',
      n: validatedOptions.n || 1,
      watermark: validatedOptions.watermark !== undefined ? validatedOptions.watermark : false
    };

    // 记录请求日志
    logHttpRequest('SEEDREAM-4-5', this.generateUrl, headers, payload);

    try {
      // 发送 POST 请求
      const response = await axios.post(
        this.generateUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('SEEDREAM-4-5', response.status, response.data, response.headers);

      // 检查响应状态（axios 在非 2xx 状态码时会自动抛出错误，这里手动检查以提供更明确的错误信息）
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 提取图片数据
      const imageData = this.extractImageData(response.data);

      return {
        success: true,
        imageData,
        originalResponse: response.data
      };

    } catch (error) {
      console.error('[SEEDREAM-4-5] 文生图失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.error?.message || errorData?.message || JSON.stringify(errorData) || '未知错误'}`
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

    // 处理参考图片格式（支持多图融合）
    // 即梦4.5 API需要完整的data URL格式：data:image/<格式>;base64,<Base64编码>
    // 格式必须是小写，如 data:image/png;base64,xxx
    const processedImages = referenceImages.map(img => {
      if (img && img.startsWith('data:')) {
        // 确保图片格式是小写的（API要求）
        return img.replace(
          /^data:image\/([^;]+);base64,/i,
          (match, format) => `data:image/${format.toLowerCase()};base64,`
        );
      }
      return img;
    });

    // 构建请求体
    // 根据火山引擎官方文档，多图融合时 image 字段传数组，需要设置 sequential_image_generation: "disabled"
    const payload = {
      model: this.model,
      prompt: prompt,
      // 单张图片时保持字符串格式，多张图片时使用数组格式
      image: processedImages.length === 1 ? processedImages[0] : processedImages,
      size: validatedOptions.size || '2K',
      n: validatedOptions.n || 1,
      watermark: validatedOptions.watermark !== undefined ? validatedOptions.watermark : false
    };

    // 多图融合时需要禁用组图输出模式
    if (processedImages.length > 1) {
      payload.sequential_image_generation = 'disabled';
    }

    // 记录请求日志（隐藏 Base64 数据）
    const logPayload = {
      ...payload,
      image: Array.isArray(payload.image) 
        ? payload.image.map(img => `[Base64数据，长度: ${img?.length || 0} 字符]`)
        : (payload.image ? `[Base64数据，长度: ${payload.image.length} 字符]` : null)
    };
    logHttpRequest('SEEDREAM-4-5', this.generateUrl, headers, logPayload);

    try {
      // 发送 POST 请求
      const response = await axios.post(
        this.generateUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('SEEDREAM-4-5', response.status, response.data, response.headers);

      // 检查响应状态（axios 在非 2xx 状态码时会自动抛出错误，这里手动检查以提供更明确的错误信息）
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 提取图片数据
      const imageData = this.extractImageData(response.data);

      return {
        success: true,
        imageData,
        originalResponse: response.data
      };

    } catch (error) {
      console.error('[SEEDREAM-4-5] 图生图失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.error?.message || errorData?.message || JSON.stringify(errorData) || '未知错误'}`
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

    // 即梦 4.5 API 响应格式: { data: [{ url: '...' }] } 或 { data: [{ b64_json: '...' }] }
    if (result.data && Array.isArray(result.data)) {
      for (const item of result.data) {
        if (item.url) {
          // URL 格式
          imageDataList.push(item.url);
        } else if (item.b64_json) {
          // Base64 格式，转换为 data URL
          imageDataList.push(`data:image/png;base64,${item.b64_json}`);
        } else if (item.image_url) {
          // 备用字段名
          imageDataList.push(item.image_url);
        }
      }
    }

    // 如果直接包含 image_url 字段（单张图片的情况）
    if (result.image_url) {
      imageDataList.push(result.image_url);
    }

    // 过滤掉空值
    const filtered = imageDataList.filter(
      item => item && typeof item === 'string'
    );

    if (filtered.length === 0) {
      throw new Error('API 响应中未找到图片数据');
    }

    return filtered;
  }
}

