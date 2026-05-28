/**
 * 提示词注册表
 * 定义所有提示词的元信息和统一导出
 */

import { getPrompt as loadPrompt } from './loader.js';

/**
 * 提示词配置注册表
 * key: 提示词唯一标识
 * value: { name: 名称, file: 文件路径, variables: 支持的变量列表 }
 */
export const PROMPTS = {
  // ========== 01_剧本解析 ==========
  STORYBOARD_GEN: {
    name: '生成分镜列表',
    file: '01_剧本解析/生成分镜列表.txt',
    variables: ['scriptContent']
  },
  FRAME_GEN: {
    name: '细化定帧列表',
    file: '01_剧本解析/细化定帧列表.txt',
    variables: ['episode', 'title', 'description', 'scriptContent']
  },
  SCRIPT_PARSE: {
    name: '解析剧本结构',
    file: '01_剧本解析/解析剧本结构.txt',
    variables: ['rawScript']
  },
  SHOTS_GEN: {
    name: '生成分镜与拓扑',
    file: '01_剧本解析/生成分镜与拓扑.txt',
    variables: ['segmentTitle', 'segmentContent']
  },
  RENDER_PROMPT_GEN: {
    name: '生成渲染提示词',
    file: '01_剧本解析/生成渲染提示词.txt',
    variables: ['visualContent', 'notes', 'shotSpec', 'location', 'duration', 'layoutDescription', 'visualStyle', 'atmosphere', 'lighting', 'characterNodes', 'objectNodes', 'characters', 'spatialRelations', 'globalStyle']
  },

  // ========== 02_资产提取 ==========
  EXTRACT_CHARACTERS: {
    name: '提取角色',
    file: '02_资产提取/提取角色.txt',
    variables: ['scriptContent']
  },
  EXTRACT_SCENES: {
    name: '提取场景',
    file: '02_资产提取/提取场景.txt',
    variables: ['scriptContent']
  },
  EXTRACT_ITEMS: {
    name: '提取道具',
    file: '02_资产提取/提取道具.txt',
    variables: ['scriptContent']
  },

  // ========== 03_角色生成 ==========
  CHARACTER_FRONT: {
    name: '角色正面图',
    file: '03_角色生成/角色正面图.txt',
    variables: ['characterName', 'characterDescription']
  },
  CHARACTER_TURNAROUND: {
    name: '角色三视图',
    file: '03_角色生成/角色三视图.txt',
    variables: ['characterName', 'characterDescription']
  },

  // ========== 03_场景生成 ==========
  SCENE_MAIN: {
    name: '场景主图',
    file: '03_场景生成/场景图.txt',
    variables: ['sceneName', 'sceneDescription']
  },
  SCENE_MULTI_ANGLE: {
    name: '多角度场景图',
    file: '03_场景生成/多角度场景图.txt',
    variables: ['sceneName', 'sceneDescription']
  },

  // ========== 04_图片生成 ==========
  IMAGE_PROMPT_GEN: {
    name: '生成图片提示词',
    file: '04_图片生成/生成图片提示词.txt',
    variables: ['frameName', 'frameDescription', 'charactersInfo', 'scenesInfo', 'additionalInfo']
  },
  PROMPT_ENHANCE: {
    name: '增强提示词',
    file: '04_图片生成/增强提示词.txt',
    variables: ['promptToEnhance']
  },

  // ========== 05_故事板生成 ==========
  STORYBOARD_HORIZONTAL: {
    name: '横图故事板',
    file: '05_故事板生成/横图故事板.txt',
    variables: []
  },
  STORYBOARD_VERTICAL: {
    name: '竖图故事板',
    file: '05_故事板生成/竖图故事板.txt',
    variables: []
  }
};

/**
 * 根据 key 获取提示词
 * @param {string} key - 提示词标识（如 'STORYBOARD_GEN'）
 * @param {Object} variables - 变量键值对
 * @returns {Promise<{system: string, user: string} | string>} 提示词
 */
export async function getPrompt(key, variables = {}) {
  const config = PROMPTS[key];
  if (!config) {
    throw new Error(`未知的提示词标识: ${key}`);
  }
  
  return await loadPrompt(config.file, variables);
}

/**
 * 获取所有提示词配置（用于调试/管理界面）
 * @returns {Object} 提示词配置表
 */
export function getAllPromptConfigs() {
  return PROMPTS;
}

export default {
  PROMPTS,
  getPrompt,
  getAllPromptConfigs
};

