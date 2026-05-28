import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';
import { logHttpRequest, logHttpResponse } from '../utils/helpers.js';
import aiConfigs from '../config/aiConfigs.js';
import { ensureDir, writeJson } from '../utils/fileHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// AI 调用日志目录
const AI_LOGS_DIR = path.join(__dirname, '..', 'temp', 'ai_logs');

/**
 * 通用AI调用服务类
 * 提供静态方法用于调用AI接口
 */
class AiCaller {
  // 配置常量 - 从环境变量读取
  static CHAT_BASE_URL = process.env.CHAT_BASE_URL ;
  static CHAT_API_KEY = process.env.CHAT_API_KEY ;

  /**
   * 保存 AI 调用日志到文件
   * @param {Object} logData - 日志数据
   * @param {string} serviceName - 服务名称
   */
  static async saveAiLog(logData, serviceName) {
    try {
      await ensureDir(AI_LOGS_DIR);
      
      // 生成文件名：服务名_时间戳.json
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `${serviceName}_${timestamp}.json`;
      const filePath = path.join(AI_LOGS_DIR, fileName);
      
      await writeJson(filePath, logData);
      console.log(`[${serviceName}] AI调用日志已保存: ${filePath}`);
    } catch (error) {
      console.error(`[${serviceName}] 保存AI调用日志失败:`, error.message);
      // 日志保存失败不影响主流程
    }
  }

  /**
   * 获取指定服务的AI配置
   * @param {string} serviceName - 服务名称（配置键名）
   * @returns {Object} 合并后的配置对象，包含 model, temperature, maxTokens, timeout, responseFormat
   */
  static getConfig(serviceName = 'default') {
    const defaultConfig = aiConfigs.default || {};
    const serviceConfig = aiConfigs[serviceName] || {};
    
    // 合并配置：服务配置覆盖默认配置
    return {
      model: serviceConfig.model || defaultConfig.model || 'gpt-4o',
      temperature: serviceConfig.temperature ?? defaultConfig.temperature ?? 0.7,
      maxTokens: serviceConfig.maxTokens || defaultConfig.maxTokens || 6000,
      timeout: serviceConfig.timeout || defaultConfig.timeout || 60000,
      responseFormat: serviceConfig.responseFormat ?? defaultConfig.responseFormat ?? null
    };
  }

  /**
   * 调用AI接口的通用方法
   * @param {string} systemPrompt - 系统提示词
   * @param {string} userPrompt - 用户提示词
   * @param {Object} options - 可选参数
   * @param {string} options.model - AI模型名称，默认为 'gpt-4o'
   * @param {number} options.temperature - 温度参数，默认为 0.7
   * @param {number} options.maxTokens - 最大token数，默认为 6000
   * @param {number} options.timeout - 超时时间（毫秒），默认为 60000
   * @param {string} options.serviceName - 服务名称，用于日志记录，默认为 'AI-CALLER'
   * @param {string} options.configName - 配置名称，用于从aiConfigs获取配置，默认为 'default'
   * @param {Object} options.responseFormat - 响应格式，如 { type: 'json_object' } 强制JSON输出
   * @returns {Promise<string>} AI返回的字符串内容
   * @throws {Error} 当API调用失败时抛出错误
   */
  static async callAi(systemPrompt, userPrompt, options = {}) {
    try {
      // 参数验证
      if (!systemPrompt || !userPrompt) {
        throw new Error('系统提示词和用户提示词不能为空');
      }

      // 获取配置
      const configName = options.configName || 'default';
      const config = this.getConfig(configName);

      // 设置参数，options中的参数优先于配置文件
      const {
        model = config.model,
        temperature = config.temperature,
        maxTokens = config.maxTokens,
        timeout = config.timeout,
        serviceName = 'AI-CALLER',
        responseFormat = config.responseFormat
      } = options;

      // 构建API URL
      const apiUrl = `${this.CHAT_BASE_URL.replace(/\/$/, '')}/chat/completions`;

      // 构建消息数组
      const messages = [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: userPrompt
        }
      ];

      // 构建请求体
      const body = {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(responseFormat && { response_format: responseFormat })
      };

      // 构建请求头
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.CHAT_API_KEY}`,
      };

      // 记录请求日志
      logHttpRequest(serviceName, apiUrl, headers, body);

      console.log(`[${serviceName}] 开始调用AI接口，模型: ${model}`);
      const startTime = Date.now();

      // 发送HTTP请求
      const apiResp = await axios.post(apiUrl, body, { headers, timeout });

      const endTime = Date.now();
      const processingTime = ((endTime - startTime) / 1000).toFixed(1);

      // 记录响应日志
      logHttpResponse(serviceName, apiResp.status, apiResp.data, apiResp.headers);

      // 解析响应数据
      const data = apiResp.data || {};
      const choice = data?.choices?.[0];
      const content = choice?.message?.content || '';
      const finishReason = choice?.finish_reason || '';

      // 验证返回内容
      if (!content.trim()) {
        throw new Error(`AI接口返回空内容，finish_reason: ${finishReason}`);
      }

      console.log(`[${serviceName}] AI调用完成，耗时: ${processingTime}秒`);

      // 保存 AI 调用日志
      const logData = {
        timestamp: new Date().toISOString(),
        serviceName,
        configName,
        model,
        temperature,
        maxTokens,
        processingTime: `${processingTime}秒`,
        request: {
          systemPrompt,
          userPrompt,
          responseFormat
        },
        response: {
          content,
          finishReason,
          usage: data.usage || null
        }
      };
      
      // 异步保存日志，不阻塞返回
      this.saveAiLog(logData, serviceName).catch(() => {});

      return content;

    } catch (error) {
      console.error(`[${options.serviceName || 'AI-CALLER'}] AI接口调用失败:`, error);
      
      // 根据错误类型返回不同的错误信息
      if (error.response) {
        // HTTP错误响应
        const status = error.response.status;
        const statusText = error.response.statusText;
        const errorData = error.response.data;
        
        let errorMessage = `AI接口调用失败 (${status} ${statusText})`;
        if (errorData && errorData.error && errorData.error.message) {
          errorMessage += `: ${errorData.error.message}`;
        }
        
        throw new Error(errorMessage);
      } else if (error.request) {
        // 网络错误
        throw new Error('网络连接失败，请检查网络连接或API服务状态');
      } else if (error.code === 'ECONNABORTED') {
        // 超时错误
        throw new Error(`请求超时 (${options.timeout || 60000}ms)，请稍后重试`);
      } else {
        // 其他错误
        throw new Error(`AI接口调用失败: ${error.message}`);
      }
    }
  }

  /**
   * 批量调用AI接口的通用方法
   * @param {Array} prompts - 提示词数组，每个元素包含 {systemPrompt, userPrompt, options}
   * @param {string} serviceName - 服务名称，用于日志记录
   * @returns {Promise<Array>} AI返回的字符串数组
   */
  static async batchCallAi(prompts, serviceName = 'AI-CALLER-BATCH') {
    try {
      if (!Array.isArray(prompts) || prompts.length === 0) {
        throw new Error('提示词数组不能为空');
      }

      console.log(`[${serviceName}] 开始批量调用AI接口，共 ${prompts.length} 个请求`);

      const results = [];
      for (let i = 0; i < prompts.length; i++) {
        const { systemPrompt, userPrompt, options = {} } = prompts[i];
        const result = await this.callAi(systemPrompt, userPrompt, {
          ...options,
          serviceName: `${serviceName}-${i + 1}`
        });
        results.push(result);
      }

      console.log(`[${serviceName}] 批量调用完成，成功处理 ${results.length} 个请求`);
      return results;

    } catch (error) {
      console.error(`[${serviceName}] 批量调用失败:`, error);
      throw error;
    }
  }
}

export default AiCaller;

