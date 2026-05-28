/**
 * 图片生成 Provider 抽象基类
 * 所有图片生成 Provider 都应该继承此类并实现相应方法
 */
export default class BaseImageProvider {
  constructor(config) {
    this.config = config;
  }

  /**
   * 文生图
   * @param {string} prompt - 图片描述提示词
   * @param {Object} options - 生成选项
   * @param {string} options.aspectRatio - 宽高比
   * @param {string} options.resolution - 分辨率
   * @param {boolean} options.enableBase64Output - 是否返回 Base64
   * @returns {Promise<Object>} 返回包含图片数据的对象
   */
  async textToImage(prompt, options = {}) {
    throw new Error('textToImage 方法必须由子类实现');
  }

  /**
   * 图生图
   * @param {string} prompt - 图片描述提示词
   * @param {Array<string>} referenceImages - 参考图片数组（Base64 格式）
   * @param {Object} options - 生成选项
   * @returns {Promise<Object>} 返回包含图片数据的对象
   */
  async imageEdit(prompt, referenceImages = [], options = {}) {
    throw new Error('imageEdit 方法必须由子类实现');
  }

  /**
   * 验证选项参数
   * @param {Object} options - 选项对象
   * @returns {Object} 验证后的选项对象
   */
  validateOptions(options = {}) {
    const validated = { ...options };

    // 验证宽高比
    if (validated.aspectRatio) {
      if (!this.config.supportedAspectRatios.includes(validated.aspectRatio)) {
        throw new Error(
          `不支持的宽高比: ${validated.aspectRatio}。支持的值: ${this.config.supportedAspectRatios.join(', ')}`
        );
      }
    }

    // 验证分辨率
    if (validated.resolution) {
      if (!this.config.supportedResolutions.includes(validated.resolution)) {
        throw new Error(
          `不支持的分辨率: ${validated.resolution}。支持的值: ${this.config.supportedResolutions.join(', ')}`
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

