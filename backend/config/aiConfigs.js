/**
 * AI模型配置文件
 * 为不同的提示词场景配置独立的模型参数
 * 
 * 配置项说明：
 *   - model: AI模型名称
 *   - temperature: 温度参数 (0-1)，越低越稳定，越高越有创意
 *   - maxTokens: 最大输出token数
 *   - timeout: 超时时间，单位毫秒 (1分钟=60000, 10分钟=600000)
 *   - responseFormat: 响应格式，{ type: 'json_object' } 强制JSON输出，null 为普通文本
 */
export default {
  // ==================== 默认配置 ====================
  // 当未找到指定配置时使用的兜底配置
  default: {
    model: 'gpt-4o',
    temperature: 0.7,
    maxTokens: 6000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: null       // 默认不强制格式
  },

  // ==================== 01_剧本解析 ====================
  
  // 生成分镜列表 - 将剧本拆分为分镜场次
  STORYBOARD_GEN: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证结构稳定
    maxTokens: 32000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 细化定帧列表 - 将分镜细化为具体定帧
  FRAME_GEN: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证输出一致性
    maxTokens: 32000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 解析剧本结构 - 解析原始剧本的场次结构
  SCRIPT_PARSE: {
    model: 'gpt-5.2',
    temperature: 0.7,          // 低温度保证解析准确
    maxTokens: 32000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 生成分镜与拓扑 - 生成分镜及角色/道具关系拓扑
  SHOTS_GEN: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证拓扑结构正确
    maxTokens: 32000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 生成渲染提示词 - 为分镜生成详细的渲染描述
  RENDER_PROMPT_GEN: {
    model: 'gpt-5.2',
    temperature: 0.5,          // 中等温度平衡准确性和创意
    maxTokens: 32000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // ==================== 02_资产提取 ====================
  
  // 提取角色 - 从剧本中识别和提取角色信息
  EXTRACT_CHARACTERS: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证提取准确
    maxTokens: 16000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 提取场景 - 从剧本中识别和提取场景信息
  EXTRACT_SCENES: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证提取准确
    maxTokens: 16000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // 提取道具 - 从剧本中识别和提取道具信息
  EXTRACT_ITEMS: {
    model: 'gpt-5.2',
    temperature: 0.3,          // 低温度保证提取准确
    maxTokens: 16000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: { type: 'json_object' }
  },

  // ==================== 03_角色生成 ====================
  
  // 角色正面图 - 生成角色正面图的图像提示词
  CHARACTER_FRONT: {
    model: 'gpt-4o',
    temperature: 0.8,          // 较高温度增加创意描述
    maxTokens: 4000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: null       // 纯文本提示词输出
  },

  // 角色三视图 - 生成角色三视图的图像提示词
  CHARACTER_TURNAROUND: {
    model: 'gpt-4o',
    temperature: 0.8,          // 较高温度增加创意描述
    maxTokens: 4000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: null       // 纯文本提示词输出
  },

  // ==================== 04_图片生成 ====================
  
  // 生成图片提示词 - 为定帧生成图像生成提示词
  IMAGE_PROMPT_GEN: {
    model: 'gpt-4o',
    temperature: 0.8,          // 较高温度增加视觉创意
    maxTokens: 4000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: null       // 纯文本提示词输出
  },

  // 增强提示词 - 优化和增强已有的提示词
  PROMPT_ENHANCE: {
    model: 'gpt-4o',
    temperature: 0.8,          // 较高温度增加创意发挥
    maxTokens: 4000,
    timeout: 1000 * 60 * 10,   // 10分钟
    responseFormat: null       // 纯文本提示词输出
  }
};
