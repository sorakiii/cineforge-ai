/**
 * 视频生成 Provider 配置文件
 * 为不同的视频生成服务配置不同的参数
 */
export default {
  'kling': {
    name: '快手可灵',
    baseUrl: 'https://api-beijing.klingai.com',
    accessKey: process.env.KLING_ACCESS_KEY,
    secretKey: process.env.KLING_SECRET_KEY,
    modelName: 'kling-v2-6',  // 默认模型版本
    endpoints: {
      createTask: '/v1/videos/image2video',
      queryTask: '/v1/videos/image2video',
      createTextTask: '/v1/videos/text2video',   // 文生视频创建任务端点
      queryTextTask: '/v1/videos/text2video'     // 文生视频查询任务端点
    },
    // 支持的视频时长（秒）
    supportedDurations: [5, 10],
    // 支持的视频模式
    supportedModes: ['std', 'pro'],
    // 单次 API 请求超时时间
    timeout: 30000,
    // 轮询间隔（毫秒）
    pollInterval: 10000,
    // 最大轮询等待时间（毫秒）- 10分钟
    maxPollTime: 600000,
    // 最大并发任务数
    maxConcurrent: 2
  },
  'sora2': {
    name: 'Sora-2',
    baseUrl: process.env.SORA2_BASE_URL || 'https://ai.t8star.cn',
    apiKey: process.env.SORA2_API_KEY,
    model: process.env.SORA2_MODEL || 'sora-2',  // 默认模型：sora-2 或 sora-2-pro
    endpoints: {
      createTask: '/v2/videos/generations',
      queryTask: '/v2/videos/generations'
    },
    // 支持的视频时长（秒）
    supportedDurations: [10, 15, 25],
    // 支持的模型
    supportedModels: ['sora-2', 'sora-2-pro'],
    // 单次 API 请求超时时间
    timeout: 30000,
    // 轮询间隔（毫秒）
    pollInterval: 15000,
    // 最大轮询等待时间（毫秒）- 50分钟（考虑高清和长视频生成时间）
    maxPollTime: 3000000,
    // 最大并发任务数
    maxConcurrent: 2
  },
  'doubao-seedance': {
    name: '即梦1.0pro fast',
    baseUrl: 'https://ark.cn-beijing.volces.com',
    apiKey: process.env.DOUBAO_SEEDANCE_API_KEY,
    model: 'doubao-seedance-1-0-pro-fast-251015',
    endpoints: {
      createTask: '/api/v3/contents/generations/tasks',
      queryTask: '/api/v3/contents/generations/tasks'
    },
    // 支持的视频时长（秒）- 2~12秒
    supportedDurations: [5, 10],
    // 支持的分辨率
    supportedResolutions: ['480p', '720p', '1080p'],
    // 支持的宽高比
    supportedRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9', 'adaptive'],
    // 默认参数
    defaultResolution: '1080p',
    defaultRatio: 'adaptive',
    defaultDuration: 5,
    defaultFps: 24,
    // 服务等级：'default'（在线推理）或 'flex'（离线推理，价格50%）
    serviceTier: 'default',
    // 任务超时阈值（秒）- 48小时
    executionExpiresAfter: 172800,
    // 单次 API 请求超时时间
    timeout: 60000,
    // 轮询间隔（毫秒）
    pollInterval: 15000,
    // 最大轮询等待时间（毫秒）- 10分钟
    maxPollTime: 600000,
    // 最大并发任务数
    maxConcurrent: 2
  }
};

