/**
 * 剧本分析服务
 * 提供剧本解析、分镜生成、提示词生成等功能
 */

import AiCaller from './aiCaller.js';
import { getPrompt } from '../config/prompts/index.js';
import {
  extractCharactersFromScript,
  extractScenesFromScript,
  addCharacters,
  addScenes
} from './parseService.js';

// 全局风格块
const GLOBAL_STYLE_BLOCK = "低饱和胶片电影感，写实高清，8K，民俗惊悚克制";

/**
 * 清理并解析 AI 返回的 JSON
 */
function cleanAndParseJSON(str) {
  try {
    let cleaned = str.replace(/```json/g, '').replace(/```/g, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    } else {
      throw new Error("No JSON object found");
    }
    return JSON.parse(cleaned);
  } catch (e) {
    console.error("[scriptAnalysisService] JSON Parse Error. Raw string:", str);
    throw new Error("AI response format error.");
  }
}

/**
 * 解析剧本结构
 * 将原始剧本拆分为多个场次(SCENE)
 * @param {string} rawScript - 原始剧本内容
 * @returns {Promise<{segments: Array}>}
 */
export async function parseScriptStructure(rawScript) {
  if (!rawScript || !rawScript.trim()) {
    throw new Error('剧本内容不能为空');
  }

  const { system: systemPrompt, user: userPrompt } = await getPrompt('SCRIPT_PARSE', {
    rawScript
  });

  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'SCRIPT_PARSE',
      serviceName: 'SCRIPT-PARSE'
    });
  } catch (error) {
    throw new Error(`AI解析剧本失败: ${error.message}`);
  }

  const result = cleanAndParseJSON(aiResponse);
  
  // 确保所有 segment 都有 type: "SCENE"
  result.segments = result.segments?.map(s => ({ ...s, type: 'SCENE' })) || [];
  
  return result;
}

/**
 * 生成分镜列表和空间拓扑
 * @param {string} segmentTitle - 场次标题
 * @param {string} segmentContent - 场次内容
 * @returns {Promise<{sceneMap: Object, shots: Array}>}
 */
export async function generateShotList(segmentTitle, segmentContent) {
  if (!segmentTitle || !segmentContent) {
    throw new Error('场次标题和内容不能为空');
  }

  const { system: systemPrompt, user: userPrompt } = await getPrompt('SHOTS_GEN', {
    segmentTitle,
    segmentContent
  });

  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'SHOTS_GEN',
      serviceName: 'SHOTS-GENERATE'
    });
  } catch (error) {
    throw new Error(`AI生成分镜失败: ${error.message}`);
  }

  return cleanAndParseJSON(aiResponse);
}

/**
 * 生成单个分镜的渲染提示词
 * @param {Object} shot - 分镜对象
 * @param {Object} sceneMap - 场景空间拓扑
 * @returns {Promise<Object>} renderPrompt 对象
 */
export async function regenerateSinglePrompt(shot, sceneMap) {
  // 提取本分镜涉及的人物节点
  const characterNodes = sceneMap.nodes?.filter(node => 
    node.type === 'CHARACTER' && 
    shot.characters?.some(charName => charName.includes(node.name) || node.name.includes(charName))
  ) || [];

  // 提取本分镜涉及的物体节点（道具和场景）
  const objectNodes = sceneMap.nodes?.filter(node => 
    node.type === 'PROP' || node.type === 'SETTING'
  ) || [];

  // 构建空间位置关系描述
  const spatialRelations = [];
  characterNodes.forEach(char => {
    spatialRelations.push(`${char.name}位于${char.gridPosition}`);
  });
  objectNodes.forEach(obj => {
    spatialRelations.push(`${obj.name}位于${obj.gridPosition}`);
  });

  // 构建提示词变量
  const variables = {
    visualContent: shot.visualContent || '',
    notes: shot.notes || '无',
    shotSpec: shot.shotSpec || '中景',
    location: shot.location || '',
    duration: shot.duration || '2s',
    layoutDescription: sceneMap.layoutDescription || '',
    visualStyle: sceneMap.visualStyle || '',
    atmosphere: sceneMap.atmosphere || '',
    lighting: sceneMap.lighting || '',
    characterNodes: characterNodes.length > 0 
      ? characterNodes.map(node => `- ${node.name}（${node.description}，类型：${node.type}，位置：${node.gridPosition}）`).join('\n')
      : '本分镜中未明确涉及场景拓扑中的人物节点',
    objectNodes: objectNodes.length > 0 
      ? objectNodes.map(node => `- ${node.name}（${node.description}，类型：${node.type}，位置：${node.gridPosition}）`).join('\n')
      : '本分镜中未明确涉及场景拓扑中的物体节点',
    characters: shot.characters?.length > 0 ? shot.characters.join('、') : '无明确角色',
    spatialRelations: spatialRelations.length > 0 
      ? spatialRelations.map(rel => `- ${rel}`).join('\n')
      : '请根据分镜内容和场景环境描述推断位置关系',
    globalStyle: GLOBAL_STYLE_BLOCK
  };

  const { system: systemPrompt, user: userPrompt } = await getPrompt('RENDER_PROMPT_GEN', variables);

  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'RENDER_PROMPT_GEN',
      serviceName: 'RENDER-PROMPT-GENERATE'
    });
  } catch (error) {
    // 降级方案：生成一个基础提示词
    console.error("[scriptAnalysisService] Prompt generation error:", error);
    const fallbackPrompt = `${shot.location}，镜头：${shot.shotSpec}，${shot.visualContent}，${GLOBAL_STYLE_BLOCK}`;
    return {
      style: sceneMap.visualStyle || '',
      perspective: shot.shotSpec || '',
      fullPrompt: fallbackPrompt,
      coreSubject: shot.characters?.[0] || "场景",
      coreAction: "静态",
      coreAtmosphere: sceneMap.atmosphere || ''
    };
  }

  const result = cleanAndParseJSON(aiResponse);
  
  // 优先使用 fullPrompt，如果没有则组合各个 block
  let finalPrompt = result.fullPrompt || '';
  
  if (!finalPrompt) {
    const blocks = [
      result.styleBlock,
      result.perspectiveBlock,
      result.objectsBlock,
      result.charactersBlock,
      result.spatialRelationBlock
    ].filter(Boolean);
    
    finalPrompt = blocks.join('，') + `，${GLOBAL_STYLE_BLOCK}`;
  } else {
    // 确保包含全局风格
    if (!finalPrompt.includes("写实高清") && !finalPrompt.includes(GLOBAL_STYLE_BLOCK)) {
      finalPrompt += `，${GLOBAL_STYLE_BLOCK}`;
    }
  }

  return {
    style: sceneMap.visualStyle || '',
    perspective: shot.shotSpec || '',
    fullPrompt: finalPrompt,
    coreSubject: result.coreSubject || shot.characters?.[0] || "场景",
    coreAction: "静态",
    coreAtmosphere: sceneMap.atmosphere || '',
    // 保留结构化的详细信息
    styleBlock: result.styleBlock,
    perspectiveBlock: result.perspectiveBlock,
    objectsBlock: result.objectsBlock,
    charactersBlock: result.charactersBlock,
    spatialRelationBlock: result.spatialRelationBlock
  };
}

/**
 * 批量生成提示词
 * @param {Array} shots - 分镜列表
 * @param {Object} sceneMap - 场景空间拓扑
 * @returns {Promise<Array>} 带有 renderPrompt 的分镜列表
 */
export async function batchGeneratePrompts(shots, sceneMap) {
  if (!shots || !Array.isArray(shots) || shots.length === 0) {
    throw new Error('分镜列表不能为空');
  }

  const promptPromises = shots.map(async (shot) => {
    try {
      const newPromptData = await regenerateSinglePrompt(shot, sceneMap);
      return { ...shot, renderPrompt: newPromptData };
    } catch (e) {
      console.error(`[scriptAnalysisService] 生成分镜 ${shot.shotId} 提示词失败:`, e);
      return shot;
    }
  });

  return await Promise.all(promptPromises);
}

/**
 * 完整解析剧本（解析结构 + 提取并保存角色和场景）
 * @param {string} projectId - 项目ID
 * @param {string} rawScript - 原始剧本内容
 * @param {Object} options - 可选配置
 * @param {boolean} options.extractCharacters - 是否提取角色，默认 true
 * @param {boolean} options.extractScenes - 是否提取场景，默认 true
 * @returns {Promise<{segments: Array, characters: Array, scenes: Array}>}
 */
export async function parseScriptFull(projectId, rawScript, options = {}) {
  if (!projectId) {
    throw new Error('项目ID不能为空');
  }

  if (!rawScript || !rawScript.trim()) {
    throw new Error('剧本内容不能为空');
  }

  const {
    extractCharacters: shouldExtractCharacters = true,
    extractScenes: shouldExtractScenes = true
  } = options;

  // 1. 解析剧本结构
  const structureResult = await parseScriptStructure(rawScript);
  const segments = structureResult.segments || [];

  // 2. 并行提取角色和场景（如果启用）
  const extractPromises = [];
  if (shouldExtractCharacters) {
    extractPromises.push(
      extractCharactersFromScript(projectId)
        .then(characters => ({ type: 'characters', data: characters }))
        .catch(error => {
          console.error('[scriptAnalysisService] 提取角色失败:', error);
          return { type: 'characters', data: [], error: error.message };
        })
    );
  }
  if (shouldExtractScenes) {
    extractPromises.push(
      extractScenesFromScript(projectId)
        .then(scenes => ({ type: 'scenes', data: scenes }))
        .catch(error => {
          console.error('[scriptAnalysisService] 提取场景失败:', error);
          return { type: 'scenes', data: [], error: error.message };
        })
    );
  }

  const extractResults = await Promise.all(extractPromises);
  let characters = [];
  let scenes = [];

  // 3. 处理提取结果并保存
  const savePromises = [];
  for (const result of extractResults) {
    if (result.type === 'characters' && result.data.length > 0 && !result.error) {
      characters = result.data;
      savePromises.push(
        addCharacters(projectId, characters)
          .then(saved => ({ type: 'characters', saved }))
          .catch(error => {
            console.error('[scriptAnalysisService] 保存角色失败:', error);
            return { type: 'characters', saved: [], error: error.message };
          })
      );
    } else if (result.type === 'scenes' && result.data.length > 0 && !result.error) {
      scenes = result.data;
      savePromises.push(
        addScenes(projectId, scenes)
          .then(saved => ({ type: 'scenes', saved }))
          .catch(error => {
            console.error('[scriptAnalysisService] 保存场景失败:', error);
            return { type: 'scenes', saved: [], error: error.message };
          })
      );
    }
  }

  // 并行保存
  await Promise.all(savePromises);

  return {
    segments,
    characters,
    scenes
  };
}

export default {
  parseScriptStructure,
  generateShotList,
  regenerateSinglePrompt,
  batchGeneratePrompts,
  parseScriptFull
};

