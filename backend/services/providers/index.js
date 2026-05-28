import imageProvidersConfig from '../../config/imageProviders.js';
import videoProvidersConfig from '../../config/videoProviders.js';
import BaseImageProvider from './BaseImageProvider.js';
import Gemini3ProProvider from './Gemini3ProProvider.js';
import Seedream45Provider from './Seedream45Provider.js';
import KlingProvider from './KlingProvider.js';
import Sora2Provider from './Sora2Provider.js';
import DoubaoSeedanceProvider from './DoubaoSeedanceProvider.js';

/**
 * 图片 Provider 工厂函数
 * 根据 provider 名称创建对应的 Provider 实例
 * 
 * @param {string} providerName - Provider 名称，如 'gemini-3-pro'
 * @returns {BaseImageProvider} Provider 实例
 * @throws {Error} 当 provider 不存在时抛出错误
 */
export function createProvider(providerName) {
  const config = imageProvidersConfig[providerName];
  
  if (!config) {
    const availableProviders = Object.keys(imageProvidersConfig).join(', ');
    throw new Error(
      `未知的 Provider: ${providerName}。可用的 Provider: ${availableProviders}`
    );
  }

  // Provider 映射
  const providerMap = {
    'gemini-3-pro': Gemini3ProProvider,
    'seedream-4-5': Seedream45Provider
  };

  const ProviderClass = providerMap[providerName];
  
  if (!ProviderClass) {
    throw new Error(`Provider ${providerName} 尚未实现`);
  }

  return new ProviderClass(config);
}

/**
 * 获取所有可用的图片 Provider 列表
 * @returns {Array<Object>} Provider 信息列表
 */
export function getAvailableProviders() {
  return Object.entries(imageProvidersConfig).map(([key, config]) => ({
    id: key,
    name: config.name,
    supportedAspectRatios: config.supportedAspectRatios,
    supportedResolutions: config.supportedResolutions,
    supportedSizes: config.supportedSizes  // 即梦 4.5 使用 supportedSizes
  }));
}

/**
 * 视频 Provider 工厂函数
 * 根据 provider 名称创建对应的视频 Provider 实例
 * 
 * @param {string} providerName - Provider 名称，如 'kling'
 * @returns {BaseVideoProvider} Provider 实例
 * @throws {Error} 当 provider 不存在时抛出错误
 */
export function createVideoProvider(providerName) {
  const config = videoProvidersConfig[providerName];
  
  if (!config) {
    const availableProviders = Object.keys(videoProvidersConfig).join(', ');
    throw new Error(
      `未知的视频 Provider: ${providerName}。可用的 Provider: ${availableProviders}`
    );
  }

  // 视频 Provider 映射
  const providerMap = {
    'kling': KlingProvider,
    'sora2': Sora2Provider,
    'doubao-seedance': DoubaoSeedanceProvider
  };

  const ProviderClass = providerMap[providerName];
  
  if (!ProviderClass) {
    throw new Error(`视频 Provider ${providerName} 尚未实现`);
  }

  return new ProviderClass(config);
}

/**
 * 获取所有可用的视频 Provider 列表
 * @returns {Array<Object>} Provider 信息列表
 */
export function getAvailableVideoProviders() {
  return Object.entries(videoProvidersConfig).map(([key, config]) => ({
    id: key,
    name: config.name,
    supportedDurations: config.supportedDurations,
    supportedModes: config.supportedModes
  }));
}

