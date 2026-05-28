import axios from 'axios';
import jwt from 'jsonwebtoken';
import BaseVideoProvider from './BaseVideoProvider.js';
import { logHttpRequest, logHttpResponse } from '../../utils/helpers.js';

/**
 * 快手可灵 (Kling) 视频生成 Provider
 * 基于可灵开放平台 API
 * https://klingai.kuaishou.com/
 */
export default class KlingProvider extends BaseVideoProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl;
    this.accessKey = config.accessKey;
    this.secretKey = config.secretKey;
    this.modelName = config.modelName || 'kling-v2-6';
    this.createTaskUrl = `${config.baseUrl}${config.endpoints.createTask}`;
    this.queryTaskUrl = `${config.baseUrl}${config.endpoints.queryTask}`;
    this.createTextTaskUrl = `${config.baseUrl}${config.endpoints.createTextTask}`;
    this.queryTextTaskUrl = `${config.baseUrl}${config.endpoints.queryTextTask}`;
    this.timeout = config.timeout || 30000;

    // 验证必需的配置
    if (!this.accessKey) {
      throw new Error('KLING_ACCESS_KEY 未设置，请在环境变量中配置');
    }
    if (!this.secretKey) {
      throw new Error('KLING_SECRET_KEY 未设置，请在环境变量中配置');
    }
  }

  /**
   * 生成 JWT Token 用于 API 鉴权
   * @returns {string} JWT Token 字符串
   */
  generateJwtToken() {
    // 确保 secretKey 是字符串格式
    const secretKey = String(this.secretKey || '');
    if (!secretKey) {
      throw new Error('KLING_SECRET_KEY 未设置或为空');
    }

    // 确保 accessKey 存在
    if (!this.accessKey) {
      throw new Error('KLING_ACCESS_KEY 未设置或为空');
    }

    const currentTime = Math.floor(Date.now() / 1000);
    const payload = {
      iss: this.accessKey,      // 发行者（issuer）
      exp: currentTime + 1800,  // 过期时间（30分钟后）
      nbf: currentTime - 5      // 开始生效时间（当前时间-5秒）
    };

    try {
      // 使用 secretKey 进行 HS256 签名生成 Token
      // jsonwebtoken 库会自动生成包含 alg: 'HS256', typ: 'JWT' 的 header
      // 注意：必须禁用 iat 自动添加，可灵 API 对 payload 结构有严格要求
      const token = jwt.sign(payload, secretKey, {
        algorithm: 'HS256',
        noTimestamp: true  // 禁用自动添加 iat 字段
      });

      // 调试日志（仅在开发环境）
      if (process.env.NODE_ENV === 'development') {
        console.log('[KLING] JWT Token 生成成功');
        console.log('[KLING] AccessKey:', this.accessKey ? `已设置（长度: ${this.accessKey.length}）` : '未设置');
        console.log('[KLING] SecretKey:', secretKey ? `已设置（长度: ${secretKey.length}）` : '未设置');
      }

      return token;
    } catch (error) {
      console.error('[KLING] JWT Token 生成失败:', error.message);
      console.error('[KLING] 错误详情:', error);
      throw new Error(`JWT Token 生成失败: ${error.message}`);
    }
  }

  /**
   * 图生视频
   * @param {string} prompt - 视频描述提示词
   * @param {string} sourceImage - 源图片（Base64 格式 data URL 或 URL）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（5 或 10 秒）
   * @param {string} options.mode - 生成模式（std 标准 / pro 专业）
   * @param {string} options.aspectRatio - 宽高比（16:9, 9:16, 1:1）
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

    console.log(`[KLING] 任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果
    const result = await this.pollTaskResult(externalTaskId, (status) => {
      console.log(`[KLING] 任务状态更新: ${status.status}`);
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
   * 创建图生视频任务
   * @param {Object} params - 任务参数
   * @returns {Promise<string>} 返回外部任务 ID
   */
  async createTask(params) {
    const { prompt, sourceImage, duration = 5, mode, aspectRatio } = params;

    // 生成 JWT Token
    const apiToken = this.generateJwtToken();

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    };

    // 处理图片格式
    // API 要求：不要在 Base64 字符串前添加 data:image/png;base64, 前缀
    let imageInput = sourceImage;
    
    if (sourceImage && sourceImage.startsWith('data:')) {
      // 提取纯 base64 部分（去除 data:image/xxx;base64, 前缀）
      imageInput = sourceImage.split(',')[1];
    }

    // 构建请求体
    const payload = {
      model_name: this.modelName,
      image: imageInput,
      duration: String(duration)  // 可灵 API 需要字符串格式
    };

    // 添加可选参数
    if (prompt) {
      payload.prompt = prompt;
    }

    if (params.negativePrompt) {
      payload.negative_prompt = params.negativePrompt;
    }

    // mode 参数处理：
    // - 对于 v2-6 模型，如果 mode 是 'std'，改为 'pro'（v2-6 不支持 std）
    // - 如果 mode 有值且有效，才添加到 payload
    if (mode) {
      let validMode = mode;
      // kling-v2-6 模型不支持 'std' 模式，如果传入 'std' 则使用 'pro'
      if (this.modelName === 'kling-v2-6' && mode === 'std') {
        console.log('[KLING] 警告: kling-v2-6 模型不支持 std 模式，自动切换为 pro 模式');
        validMode = 'pro';
      }
      payload.mode = validMode;
    }

    // cfg_scale 仅 V1.x 模型支持，V2.x 模型不支持
    // 根据模型版本判断是否添加
    if (params.cfgScale !== undefined && !this.modelName.startsWith('kling-v2')) {
      payload.cfg_scale = params.cfgScale;
    }

    if (aspectRatio) {
      payload.aspect_ratio = aspectRatio;
    }

    // 记录请求日志（隐藏图片数据）
    logHttpRequest('KLING', this.createTaskUrl, headers, {
      ...payload,
      image: imageInput ? `[图片数据，长度: ${imageInput.length} 字符]` : null
    });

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
      logHttpResponse('KLING', response.status, response.data, response.headers);

      // 检查 HTTP 状态码
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 检查业务错误码
      const result = response.data;
      if (result.code !== 0) {
        const errorMsg = result.message || '未知错误';
        const requestId = result.request_id || '';
        throw new Error(`API 调用失败 (code: ${result.code}): ${errorMsg}${requestId ? ` [request_id: ${requestId}]` : ''}`);
      }

      // 提取任务 ID
      const taskId = result.data?.task_id;
      
      if (!taskId) {
        throw new Error('API 响应中未找到任务 ID');
      }

      return taskId;

    } catch (error) {
      console.error('[KLING] 创建任务失败:', error);
      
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
   * @param {string} customQueryUrl - 可选的自定义查询 URL（用于文生视频任务）
   * @returns {Promise<Object>} 返回任务状态和结果
   */
  async queryTask(externalTaskId, customQueryUrl = null) {
    // 生成 JWT Token
    const apiToken = this.generateJwtToken();

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    };

    // 构建查询 URL（如果提供了自定义 URL 则使用，否则使用默认的图生视频查询 URL）
    const baseQueryUrl = customQueryUrl || this.queryTaskUrl;
    const queryUrl = `${baseQueryUrl}/${externalTaskId}`;

    try {
      const response = await axios.get(
        queryUrl,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 检查业务错误码
      const result = response.data;
      if (result.code !== 0) {
        const errorMsg = result.message || '未知错误';
        const requestId = result.request_id || '';
        throw new Error(`查询任务失败 (code: ${result.code}): ${errorMsg}${requestId ? ` [request_id: ${requestId}]` : ''}`);
      }

      // 解析响应数据
      const data = result.data;
      const taskStatus = data?.task_status;

      // 记录响应日志
      console.log(`[KLING] 查询任务 ${externalTaskId}: status=${taskStatus}`);

      // 映射可灵状态到内部状态
      // 官方状态枚举：submitted（已提交）、processing（处理中）、succeed（成功）、failed（失败）
      let status = 'processing';
      if (taskStatus === 'succeed') {
        status = 'completed';
      } else if (taskStatus === 'failed') {
        status = 'failed';
      } else if (taskStatus === 'submitted' || taskStatus === 'processing') {
        status = 'processing';
      }

      const queryResult = {
        status,
        externalTaskId,
        originalResponse: result
      };

      // 如果完成，提取视频 URL
      if (status === 'completed') {
        // 根据官方文档，视频 URL 在 task_result.videos[0].url
        const videoUrl = data?.task_result?.videos?.[0]?.url;
        
        if (videoUrl) {
          queryResult.videoUrl = videoUrl;
        } else {
          throw new Error('API 响应中未找到视频 URL');
        }
      }

      // 如果失败，提取错误信息
      if (status === 'failed') {
        queryResult.error = data?.task_status_msg || '视频生成失败';
      }

      return queryResult;

    } catch (error) {
      console.error('[KLING] 查询任务失败:', error);
      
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

  /**
   * 文生视频（纯文本生成视频）
   * @param {string} prompt - 视频描述提示词（必填）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（5 或 10 秒）
   * @param {string} options.mode - 生成模式（std 标准 / pro 专业）
   * @param {string} options.aspectRatio - 宽高比（16:9, 9:16, 1:1）
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async textToVideo(prompt, options = {}) {
    if (!prompt) {
      throw new Error('文生视频需要提供提示词（prompt）');
    }

    // 验证选项
    const validatedOptions = this.validateOptions(options);

    // 创建文生视频任务
    const externalTaskId = await this.createTextToVideoTask({
      prompt,
      ...validatedOptions
    });

    console.log(`[KLING] 文生视频任务已创建，外部任务ID: ${externalTaskId}`);

    // 轮询等待结果（使用文生视频的查询端点）
    const result = await this.pollTextToVideoTaskResult(externalTaskId, (status) => {
      console.log(`[KLING] 任务状态更新: ${status.status}`);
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
   * 轮询文生视频任务结果直到完成
   * @param {string} externalTaskId - 外部任务 ID
   * @param {Function} onStatusUpdate - 状态更新回调
   * @returns {Promise<Object>} 返回最终结果
   */
  async pollTextToVideoTaskResult(externalTaskId, onStatusUpdate = null) {
    const { pollInterval = 10000, maxPollTime = 600000 } = this.config;
    const startTime = Date.now();

    while (true) {
      // 检查是否超时
      if (Date.now() - startTime > maxPollTime) {
        throw new Error(`任务轮询超时（${maxPollTime / 1000}秒）`);
      }

      // 查询任务状态（使用文生视频的查询端点）
      const result = await this.queryTask(externalTaskId, this.queryTextTaskUrl);

      // 回调状态更新
      if (onStatusUpdate) {
        onStatusUpdate(result);
      }

      // 检查任务状态
      if (result.status === 'completed') {
        return result;
      } else if (result.status === 'failed') {
        throw new Error(result.error || '视频生成失败');
      }

      // 等待后继续轮询
      await this.sleep(pollInterval);
    }
  }

  /**
   * 创建文生视频任务
   * @param {Object} params - 任务参数
   * @param {string} params.prompt - 视频描述提示词（必填）
   * @param {number} params.duration - 视频时长（5 或 10 秒）
   * @param {string} params.mode - 生成模式
   * @param {string} params.aspectRatio - 宽高比
   * @returns {Promise<string>} 返回外部任务 ID
   */
  async createTextToVideoTask(params) {
    const { prompt, duration = 5, mode, aspectRatio } = params;

    if (!prompt) {
      throw new Error('文生视频需要提供提示词（prompt）');
    }

    // 生成 JWT Token
    const apiToken = this.generateJwtToken();

    // 构建请求头
    const headers = {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    };

    // 构建请求体（文生视频不包含 image 字段）
    const payload = {
      model_name: this.modelName,
      prompt: prompt,  // 文生视频时 prompt 必填
      duration: String(duration)  // 可灵 API 需要字符串格式
    };

    // 添加可选参数
    if (params.negativePrompt) {
      payload.negative_prompt = params.negativePrompt;
    }

    // mode 参数处理：
    // - 对于 v2-6 模型，如果 mode 是 'std'，改为 'pro'（v2-6 不支持 std）
    // - 如果 mode 有值且有效，才添加到 payload
    if (mode) {
      let validMode = mode;
      // kling-v2-6 模型不支持 'std' 模式，如果传入 'std' 则使用 'pro'
      if (this.modelName === 'kling-v2-6' && mode === 'std') {
        console.log('[KLING] 警告: kling-v2-6 模型不支持 std 模式，自动切换为 pro 模式');
        validMode = 'pro';
      }
      payload.mode = validMode;
    }

    // cfg_scale 仅 V1.x 模型支持，V2.x 模型不支持
    // 根据模型版本判断是否添加
    if (params.cfgScale !== undefined && !this.modelName.startsWith('kling-v2')) {
      payload.cfg_scale = params.cfgScale;
    }

    if (aspectRatio) {
      payload.aspect_ratio = aspectRatio;
    }

    // 记录请求日志
    logHttpRequest('KLING', this.createTextTaskUrl, headers, payload);

    try {
      const response = await axios.post(
        this.createTextTaskUrl,
        payload,
        {
          headers,
          timeout: this.timeout
        }
      );

      // 记录响应日志
      logHttpResponse('KLING', response.status, response.data, response.headers);

      // 检查 HTTP 状态码
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`API 返回错误状态码: ${response.status}`);
      }

      // 检查业务错误码
      const result = response.data;
      if (result.code !== 0) {
        const errorMsg = result.message || '未知错误';
        const requestId = result.request_id || '';
        throw new Error(`API 调用失败 (code: ${result.code}): ${errorMsg}${requestId ? ` [request_id: ${requestId}]` : ''}`);
      }

      // 提取任务 ID
      const taskId = result.data?.task_id;
      
      if (!taskId) {
        throw new Error('API 响应中未找到任务 ID');
      }

      return taskId;

    } catch (error) {
      console.error('[KLING] 创建文生视频任务失败:', error);
      
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        throw new Error(
          `API 调用失败 (${status}): ${errorData?.message || errorData?.error?.message || JSON.stringify(errorData) || '未知错误'}`
        );
      } else if (error.code === 'ECONNABORTED') {
        throw new Error(`请求超时 (${this.timeout}ms)`);
      } else {
        throw new Error(`创建文生视频任务失败: ${error.message}`);
      }
    }
  }
}

