/**
 * 视频生成 Provider 抽象基类
 * 所有视频生成 Provider 都应该继承此类并实现相应方法
 */
export default class BaseVideoProvider {
  constructor(config) {
    this.config = config;
  }

  /**
   * 图生视频
   * @param {string} prompt - 视频描述提示词
   * @param {string} sourceImage - 源图片（Base64 格式 data URL）
   * @param {Object} options - 生成选项
   * @param {number} options.duration - 视频时长（秒）
   * @param {string} options.mode - 生成模式（std/pro）
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async imageToVideo(prompt, sourceImage, options = {}) {
    throw new Error('imageToVideo 方法必须由子类实现');
  }

  /**
   * 文生视频
   * @param {string} prompt - 视频描述提示词
   * @param {Object} options - 生成选项
   * @returns {Promise<Object>} 返回包含视频数据的对象
   */
  async textToVideo(prompt, options = {}) {
    throw new Error('textToVideo 方法必须由子类实现');
  }

  /**
   * 创建视频生成任务
   * @param {Object} params - 任务参数
   * @returns {Promise<string>} 返回外部任务 ID
   */
  async createTask(params) {
    throw new Error('createTask 方法必须由子类实现');
  }

  /**
   * 查询任务状态
   * @param {string} externalTaskId - 外部任务 ID
   * @returns {Promise<Object>} 返回任务状态和结果
   */
  async queryTask(externalTaskId) {
    throw new Error('queryTask 方法必须由子类实现');
  }

  /**
   * 轮询任务结果直到完成
   * @param {string} externalTaskId - 外部任务 ID
   * @param {Function} onStatusUpdate - 状态更新回调
   * @returns {Promise<Object>} 返回最终结果
   */
  async pollTaskResult(externalTaskId, onStatusUpdate = null) {
    const { pollInterval = 10000, maxPollTime = 600000 } = this.config;
    const startTime = Date.now();

    while (true) {
      // 检查是否超时
      if (Date.now() - startTime > maxPollTime) {
        throw new Error(`任务轮询超时（${maxPollTime / 1000}秒）`);
      }

      // 查询任务状态
      const result = await this.queryTask(externalTaskId);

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
   * 睡眠函数
   * @param {number} ms - 毫秒数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 验证选项参数
   * @param {Object} options - 选项对象
   * @returns {Object} 验证后的选项对象
   */
  validateOptions(options = {}) {
    const validated = { ...options };

    // 验证时长
    if (validated.duration) {
      if (this.config.supportedDurations && !this.config.supportedDurations.includes(validated.duration)) {
        throw new Error(
          `不支持的视频时长: ${validated.duration}秒。支持的值: ${this.config.supportedDurations.join(', ')}秒`
        );
      }
    }

    // 验证模式
    if (validated.mode) {
      if (this.config.supportedModes && !this.config.supportedModes.includes(validated.mode)) {
        throw new Error(
          `不支持的生成模式: ${validated.mode}。支持的值: ${this.config.supportedModes.join(', ')}`
        );
      }
    }

    return validated;
  }

  /**
   * 获取 Provider 名称
   * @returns {string}
   */
  getName() {
    return this.config.name;
  }
}

