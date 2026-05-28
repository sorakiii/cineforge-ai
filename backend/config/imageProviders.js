/**
 * 图片生成 Provider 配置文件
 * 为不同的图片生成服务配置不同的参数
 */
export default {
  'gemini-3-pro': {
    name: 'Gemini 3 Pro',
    baseUrl: 'https://api.302.ai',
    apiKey: process.env.GEMINI_API_KEY,
    endpoints: {
      textToImage: '/ws/api/v3/google/nano-banana-pro/text-to-image',
      imageEdit: '/ws/api/v3/google/nano-banana-pro/edit'
    },
    supportedAspectRatios: ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    supportedResolutions: ['1k', '2k', '4k'],
    timeout: 300000,  // 5分钟
    maxConcurrent: 10   // 最大并发数
  },
  'seedream-4-5': {
    name: '即梦 4.5',
    baseUrl: 'https://ark.cn-beijing.volces.com',
    apiKey: process.env.SEEDREAM_API_KEY,
    model: 'doubao-seedream-4-5-251128',
    endpoints: {
      generate: '/api/v3/images/generations'
    },
    // 方式1: 分辨率 (2K, 4K)
    // 方式2: 宽高像素值 - 总像素范围 [3686400, 16777216]，宽高比范围 [1/16, 16]
    supportedSizes: ['2K', '4K'],
    // 预定义的宽高像素值映射（宽高比 -> 像素尺寸）
    sizePresets: {
      '1:1': '2048x2048',
      '4:3': '2304x1728',
      '3:4': '1728x2304',
      '16:9': '2560x1440',
      '9:16': '1440x2560',
      '3:2': '2496x1664',
      '2:3': '1664x2496',
      '21:9': '3024x1296'
    },
    timeout: 120000,  // 2分钟
    maxConcurrent: 10   // 最大并发数
  }
};

