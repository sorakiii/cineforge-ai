import axios from 'axios';
import BaseVideoProvider from './BaseVideoProvider.js';
import { logHttpRequest, logHttpResponse } from '../../utils/helpers.js';

/**
 * Sora-2 视频生成 Provider
 * 基于 Sora-2 API
 * 参考文档：
 * - 文生视频：https://gpt-best.apifox.cn/api-358024351
 * - 图生视频：https://gpt-best.apifox.cn/api-358024500
 * - 查询任务：https://gpt-best.apifox.cn/api-358024353
 */
export default class Sora2Provider extends BaseVideoProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.model = config.model || 'sora-2';
    this.createTaskUrl = `${config.baseUrl}${config.endpoints.createTask}`;
    this.queryTaskUrl = `${config.baseUrl}${config.endpoints.queryTask}`;
    this.timeout = config.timeout || 30000;

    // 验证必需的配置
    if (!this.apiKey) {
      throw new Error('SORA2_API_KEY 未设置，请在环境变量中配置');
    }
  }

  /**
   * 图生视频
   * @param {string} prompt - 视频描述提示词
   * @param {string} sourceImage - 源图片（Base64 格式 data URL 或 URL）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（10, 15, 25 秒）
   * @param {string} options.aspectRatio - 宽高比（16:9, 9:16）
   * @param {boolean} options.hd - 是否高清（仅 sora-2-pro 支持）
   * @param {boolean} options.watermark - 是否添加水印
   * @param {boolean} options.private - 是否隐藏视频
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async imageToVideo(prompt, sourceImage, options = {}) {
    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 创建任务
    const externalTaskId = await this.createTask({
      prompt,
      sourceImage,
      ...validatedOptions
    });

    console.log(`[SORA2] 图生视频任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果
    const result = await this.pollTaskResult(externalTaskId, (status) => {
      console.log(`[SORA2] 任务状态更新: ${status.status}`);
    });

    return {
      success: true,
      videoUrl: result.videoUrl,
      videoData: result.videoData,
      externalTaskId,
      originalResponse: result.originalResponse
    };
  }

  /**
   * 文生视频（纯文本生成视频）
   * @param {string} prompt - 视频描述提示词（必填）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（10, 15, 25 秒）
   * @param {string} options.aspectRatio - 宽高比（16:9, 9:16）
   * @param {boolean} options.hd - 是否高清（仅 sora-2-pro 支持）
   * @param {boolean} options.watermark - 是否添加水印
   * @param {boolean} options.private - 是否隐藏视频
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async textToVideo(prompt, options = {}) {
    if (!prompt) {
      throw new Error('文生视频需要提供提示词（prompt）');
    }

    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 创建文生视频任务
    const externalTaskId = await this.createTask({
      prompt,
      ...validatedOptions
    });

    console.log(`[SORA2] 文生视频任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果
    const result = await this.pollTaskResult(externalTaskId, (status) => {
      console.log(`[SORA2] 任务状态更新: ${status.status}`);
    });

    return {
      success: true,
      videoUrl: result.videoUrl,
      videoData: result.videoData,
      externalTaskId,
      originalResponse: result.originalResponse
    };
  }

  /**
   * 创建视频生成任务（文生视频或图生视频）
   * @param {Object} params - 任务参数
   * @param {string} params.prompt - 视频描述提示词（必填）
   * @param {string} params.sourceImage - 源图片（图生视频时必填，Base64 或 URL）
   * @param {number} params.duration - 视频时长（10, 15, 25 秒）
   * @param {string} params.aspectRatio - 宽高比（16:9, 9:16）
   * @param {boolean} params.hd - 是否高清（仅 sora-2-pro 支持）
   * @param {boolean} params.watermark - 是否添加水印
   * @param {boolean} params.private - 是否隐藏视频
   * @returns {Promise<string>} 返回外部任务 ID
   */
  async createTask(params) {
    const { prompt, sourceImage, duration, aspectRatio, hd, watermark, private: isPrivate } = params;

    if (!prompt) {
      throw new Error('提示词（prompt）不能为空');
    }

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };

    // 构建请求体
    const payload = {
      prompt: prompt,
      model: this.model
    };

    // 添加图片（图生视频）
    if (sourceImage) {
      // 处理图片格式：支持 URL 或 Base64
      let imageInput = sourceImage;
      
      // 如果是 data URL，提取纯 base64 部分
      if (sourceImage.startsWith('data:')) {
        imageInput = sourceImage.split(',')[1];
      }
      
      payload.images = [imageInput];
    }

    // 添加可选参数
    if (aspectRatio) {
      payload.aspect_ratio = aspectRatio;
    }

    if (hd !== undefined) {
      payload.hd = hd;
    }

    if (duration) {
      payload.duration = String(duration);  // API 需要字符串格式
    }

    if (watermark !== undefined) {
      payload.watermark = watermark;
    }

    if (isPrivate !== undefined) {
      payload.private = isPrivate;
    }

    // 记录请求日志（隐藏图片数据）
    const logPayload = { ...payload };
    if (logPayload.images) {
      logPayload.images = logPayload.images.map(img => 
        img.length > 100 ? `[图片数据，长度: ${img.length} 字符]` : img
      );
    }
    logHttpRequest('SORA2', this.createTaskUrl, headers, logPayload);

    try {
      const response = await axios.post(
        this.createTaskUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('SORA2', response.status, response.data, response.headers);

      // 检查 HTTP 状态码
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 提取任务 ID
      const result = response.data;
      const taskId = result?.task_id;
      
      if (!taskId) {
        throw new Error('API 响应中未找到任务 ID');
      }

      return taskId;

    } catch (error) {
      console.error('[SORA2] 创建任务失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.message || errorData?.error?.message || JSON.stringify(errorData) || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`请求超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`创建任务失败: ${error.message}`);
      }
    }
  }

  /**
   * 查询任务状态
   * @param {string} externalTaskId - 外部任务 ID
   * @returns {Promise<Object>} 返回任务状态和结果
   */
  async queryTask(externalTaskId) {
    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };

    // 构建查询 URL
    const queryUrl = `${this.queryTaskUrl}/${externalTaskId}`;

    try {
      const response = await axios.get(
        queryUrl,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('SORA2', response.status, response.data, response.headers);

      // 检查 HTTP 状态码
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 解析响应数据
      const result = response.data;
      const status = result?.status;

      // 记录响应日志
      console.log(`[SORA2] 查询任务 ${externalTaskId}: status=${status}`);

      // 映射 Sora-2 状态到内部状态
      // 官方状态枚举：NOT_START（未开始）、IN_PROGRESS（正在执行）、SUCCESS（执行完成）、FAILURE（失败）
      let internalStatus = 'processing';
      if (status === 'SUCCESS') {
        internalStatus = 'completed';
      } else if (status === 'FAILURE') {
        internalStatus = 'failed';
      } else if (status === 'NOT_START' || status === 'IN_PROGRESS') {
        internalStatus = 'processing';
      }

      const queryResult = {
        status: internalStatus,
        externalTaskId,
        originalResponse: result
      };

      // 如果完成，提取视频 URL
      if (internalStatus === 'completed') {
        // 根据官方文档，视频 URL 在 data.output
        const videoUrl = result?.data?.output;
        
        if (videoUrl) {
          queryResult.videoUrl = videoUrl;
        } else {
          throw new Error('API 响应中未找到视频 URL');
        }
      }

      // 如果失败，提取错误信息
      if (internalStatus === 'failed') {
        queryResult.error = result?.fail_reason || '视频生成失败';
      }

      // 添加进度信息（如果有）
      if (result?.progress) {
        queryResult.progress = result.progress;
      }

      return queryResult;

    } catch (error) {
      console.error('[SORA2] 查询任务失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `查询任务失败 (${status}): ${errorData?.message || errorData?.error?.message || JSON.stringify(errorData) || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`查询超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`查询任务失败: ${error.message}`);
      }
    }
  }
}

