import axios from 'axios';
import BaseVideoProvider from './BaseVideoProvider.js';
import { logHttpRequest, logHttpResponse } from '../../utils/helpers.js';

/**
 * 火山引擎 即梦1.0pro fast 视频生成 Provider
 * 基于火山引擎 API
 * https://www.volcengine.com/docs/82379/1520757
 */
export default class DoubaoSeedanceProvider extends BaseVideoProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.model = config.model || 'doubao-seedance-1-0-pro-fast-251015';
    this.createTaskUrl = `${config.baseUrl}${config.endpoints.createTask}`;
    this.queryTaskUrl = `${config.baseUrl}${config.endpoints.queryTask}`;
    this.timeout = config.timeout || 60000;

    // 默认参数
    this.defaultResolution = config.defaultResolution || '1080p';
    this.defaultRatio = config.defaultRatio || 'adaptive';
    this.defaultDuration = config.defaultDuration || 5;
    this.defaultFps = config.defaultFps || 24;

    // 验证必需的配置
    if (!this.apiKey) {
      throw new Error('DOUBAO_SEEDANCE_API_KEY 未设置，请在环境变量中配置');
    }
  }

  /**
   * 构建包含参数的提示词
   * @param {string} prompt - 基础提示词
   * @param {Object} options - 参数选项
   * @returns {string} 包含参数的完整提示词
   */
  buildPromptWithParams(prompt, options = {}) {
    const {
      resolution = this.defaultResolution,
      ratio = this.defaultRatio,
      duration = this.defaultDuration,
      fps = this.defaultFps,
      seed,
      cameraFixed = false,
      watermark = false
    } = options;

    const params = [];

    if (resolution) {
      params.push(`--rs ${resolution}`);
    }

    if (ratio) {
      params.push(`--rt ${ratio}`);
    }

    if (duration !== undefined) {
      params.push(`--dur ${duration}`);
    }

    if (fps !== undefined) {
      params.push(`--fps ${fps}`);
    }

    if (seed !== undefined && seed !== -1) {
      params.push(`--seed ${seed}`);
    }

    if (cameraFixed) {
      params.push('--cf');
    }

    if (watermark) {
      params.push('--wm');
    }

    if (params.length > 0) {
      return `${prompt || ''} ${params.join(' ')}`.trim();
    }

    return prompt || '';
  }

  /**
   * 图生视频
   * @param {string} prompt - 视频描述提示词
   * @param {string} sourceImage - 源图片（Base64 格式 data URL 或 URL）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（2-12秒，默认5秒）
   * @param {string} options.resolution - 分辨率（480p, 720p, 1080p）
   * @param {string} options.ratio - 宽高比（16:9, 9:16, 1:1, adaptive）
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

    console.log(`[DOUBAO-SEEDANCE] 任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果
    const result = await this.pollTaskResult(externalTaskId, (status) => {
      console.log(`[DOUBAO-SEEDANCE] 任务状态更新: ${status.status}`);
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
   * 文生视频
   * @param {string} prompt - 视频描述提示词（必填）
   * @param {Object} options - 生成选项
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async textToVideo(prompt, options = {}) {
    if (!prompt) {
      throw new Error('文生视频需要提供提示词（prompt）');
    }

    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 创建文生视频任务（不传图片）
    const externalTaskId = await this.createTask({
      prompt,
      sourceImage: null,
      ...validatedOptions
    });

    console.log(`[DOUBAO-SEEDANCE] 文生视频任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果
    const result = await this.pollTaskResult(externalTaskId, (status) => {
      console.log(`[DOUBAO-SEEDANCE] 任务状态更新: ${status.status}`);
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
   * 创建视频生成任务
   * @param {Object} params - 任务参数
   * @returns {Promise<string>} 返回外部任务 ID
   */
  async createTask(params) {
    const { prompt, sourceImage, duration = 5, resolution, ratio } = params;

    // 构建请求头
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`
    };

    // 构建 content 数组
    const content = [];

    // 添加图片信息（如果有）
    if (sourceImage) {
      let imageData = sourceImage;

      // 处理图片格式 - 确保是 data URL 格式
      if (!sourceImage.startsWith('data:')) {
        // 如果是纯 base64，添加前缀
        imageData = `data:image/jpeg;base64,${sourceImage}`;
      }

      content.push({
        type: 'image_url',
        image_url: {
          url: imageData
        }
      });
    }

    // 构建包含参数的提示词
    const fullPrompt = this.buildPromptWithParams(prompt, {
      resolution,
      ratio,
      duration,
      fps: this.defaultFps
    });

    // 添加文本信息
    if (fullPrompt) {
      content.push({
        type: 'text',
        text: fullPrompt
      });
    }

    // 构建请求体
    const requestBody = {
      model: this.model,
      content: content
    };

    // 添加可选参数
    if (this.config.serviceTier) {
      requestBody.service_tier = this.config.serviceTier;
    }

    if (this.config.executionExpiresAfter) {
      requestBody.execution_expires_after = this.config.executionExpiresAfter;
    }

    // 记录请求日志（隐藏图片数据）
    const logPayload = {
      ...requestBody,
      content: content.map(c => {
        if (c.type === 'image_url') {
          return { type: 'image_url', image_url: { url: `[图片数据，长度: ${c.image_url.url.length} 字符]` } };
        }
        return c;
      })
    };
    logHttpRequest('DOUBAO-SEEDANCE', this.createTaskUrl, headers, logPayload);

    try {
      const response = await axios.post(
        this.createTaskUrl,
        requestBody,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('DOUBAO-SEEDANCE', response.status, response.data, response.headers);

      // 检查 HTTP 状态码
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 提取任务 ID
      const result = response.data;
      const taskId = result.id;

      if (!taskId) {
        throw new Error('API 响应中未找到任务 ID');
      }

      return taskId;

    } catch (error) {
      console.error('[DOUBAO-SEEDANCE] 创建任务失败:', error);

      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.error?.message || errorData?.message || JSON.stringify(errorData) || '未知错误'}`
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
      'Authorization': `Bearer ${this.apiKey}`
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

      // 解析响应数据
      const result = response.data;
      const taskStatus = result.status;

      // 记录响应日志
      console.log(`[DOUBAO-SEEDANCE] 查询任务 ${externalTaskId}: status=${taskStatus}`);

      // 映射即梦状态到内部状态
      // 官方状态枚举：queued（排队中）、running（运行中）、succeeded（成功）、failed（失败）、expired（过期）
      let status = 'processing';
      if (taskStatus === 'succeeded') {
        status = 'completed';
      } else if (taskStatus === 'failed') {
        status = 'failed';
      } else if (taskStatus === 'expired') {
        status = 'failed';
      } else if (taskStatus === 'queued' || taskStatus === 'running') {
        status = 'processing';
      }

      const queryResult = {
        status,
        externalTaskId,
        originalResponse: result
      };

      // 如果完成，提取视频 URL
      if (status === 'completed') {
        // 根据文档，视频 URL 在 content.video_url 或 content.url 中
        let videoUrl = null;

        if (result.content) {
          videoUrl = result.content.video_url || result.content.url;
        }

        // 兼容其他可能的响应格式
        if (!videoUrl && result.output) {
          videoUrl = result.output.video_url || result.output.url;
        }

        if (videoUrl) {
          queryResult.videoUrl = videoUrl;
        } else {
          throw new Error('API 响应中未找到视频 URL');
        }
      }

      // 如果失败，提取错误信息
      if (status === 'failed') {
        queryResult.error = result.error?.message || result.message || '视频生成失败';
      }

      return queryResult;

    } catch (error) {
      console.error('[DOUBAO-SEEDANCE] 查询任务失败:', error);

      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `查询任务失败 (${status}): ${errorData?.error?.message || errorData?.message || JSON.stringify(errorData) || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`查询超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`查询任务失败: ${error.message}`);
      }
    }
  }
}

