import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import mammoth from 'mammoth';
import {
  ensureDir,
  readJson,
  writeJson,
  readText,
  getProjectDir,
  removePath,
  fileExists
} from '../utils/fileHelper.js';
import AiCaller from './aiCaller.js';
import { createStoryboard } from './storyboardService.js';
import { getPrompt } from '../config/prompts/index.js';

/**
 * 读取剧本内容（辅助函数）
 */
async function readScriptContent(projectId) {
  const projectDir = getProjectDir(projectId);
  const scriptDir = path.join(projectDir, '01_剧本原件');
  
  try {
    const entries = await fs.readdir(scriptDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        const filePath = path.join(scriptDir, entry.name);
        
        if (fileName.endsWith('.txt') || fileName.endsWith('.md')) {
          return await readText(filePath);
        } else if (fileName.endsWith('.docx')) {
          const buffer = await fs.readFile(filePath);
          const result = await mammoth.extractRawText({ buffer });
          return result.value || '';
        }
      }
    }
  } catch (error) {
    console.warn(`[parseService] 无法读取剧本文件: ${error.message}`);
  }
  
  return '';
}

/**
 * AI 生成分镜列表
 */
export async function generateStoryboards(projectId) {
  const scriptContent = await readScriptContent(projectId);
  
  if (!scriptContent.trim()) {
    throw new Error('未找到剧本文件，请先上传剧本文件（支持 .txt、.md 或 .docx 格式）');
  }
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('STORYBOARD_GEN', {
    scriptContent
  });
  
  // 调用AI
  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'STORYBOARD_GEN',
      serviceName: 'STORYBOARD-GENERATE'
    });
  } catch (error) {
    throw new Error(`AI生成分镜失败: ${error.message}`);
  }
  
  // 解析AI返回的JSON
  let parseResult;
  try {
    let jsonStr = aiResponse.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parseResult = JSON.parse(jsonStr);
  } catch (error) {
    console.error('[parseService] AI返回的JSON解析失败:', aiResponse);
    throw new Error(`AI返回格式错误，无法解析JSON: ${error.message}`);
  }
  
  // 验证解析结果
  if (!parseResult.episodes || !Array.isArray(parseResult.episodes)) {
    throw new Error('AI返回的分镜列表格式错误');
  }
  
  // 创建分镜
  const storyboards = [];
  for (const ep of parseResult.episodes) {
    if (!ep.episode || !ep.title) {
      continue;
    }
    
    try {
      const storyboard = await createStoryboard(projectId, {
        episode: ep.episode,
        title: ep.title,
        description: ep.description || ''
      });
      storyboards.push(storyboard);
    } catch (error) {
      console.error(`[parseService] 创建分镜失败: ${ep.episode}_${ep.title}`, error);
    }
  }
  
  return storyboards;
}

/**
 * AI 生成细化定帧列表（不保存）
 * 结合分镜描述和完整剧本生成细化定帧
 */
export async function generateFramesFromStoryboard(projectId, storyboardId) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  // 读取分镜描述
  let storyboardData = null;
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const data = await readJson(storyboardDataPath);
        if (data && data.id === storyboardId) {
          storyboardData = data;
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('分镜不存在');
  }
  
  if (!storyboardData) {
    throw new Error('分镜不存在');
  }
  
  // 读取完整剧本
  const scriptContent = await readScriptContent(projectId);
  
  if (!scriptContent.trim()) {
    throw new Error('未找到剧本文件，请先上传剧本文件（支持 .txt、.md 或 .docx 格式）');
  }
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('FRAME_GEN', {
    episode: storyboardData.episode,
    title: storyboardData.title,
    description: storyboardData.description || '',
    scriptContent
  });

  // 调用AI
  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'FRAME_GEN',
      serviceName: 'FRAME-GENERATE'
    });
  } catch (error) {
    throw new Error(`AI生成定帧失败: ${error.message}`);
  }
  
  // 解析AI返回的JSON
  let parseResult;
  try {
    let jsonStr = aiResponse.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parseResult = JSON.parse(jsonStr);
  } catch (error) {
    console.error('[parseService] AI返回的JSON解析失败:', aiResponse);
    throw new Error(`AI返回格式错误，无法解析JSON: ${error.message}`);
  }
  
  // 验证解析结果
  if (!parseResult.frames || !Array.isArray(parseResult.frames)) {
    throw new Error('AI返回的定帧列表格式错误');
  }
  
  // 返回定帧列表（不保存，只返回）
  return parseResult.frames.map(frame => ({
    sequence: frame.sequence || '',
    name: frame.name || '未命名定帧',
    description: frame.description || ''
  })).filter(frame => frame.sequence && frame.name);
}

/**
 * AI 提取角色列表（不保存）
 */
export async function extractCharactersFromScript(projectId) {
  const scriptContent = await readScriptContent(projectId);
  
  if (!scriptContent.trim()) {
    throw new Error('未找到剧本文件，请先上传剧本文件');
  }
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('EXTRACT_CHARACTERS', {
    scriptContent
  });
  
  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'EXTRACT_CHARACTERS',
      serviceName: 'EXTRACT-CHARACTERS'
    });
  } catch (error) {
    throw new Error(`AI提取角色失败: ${error.message}`);
  }
  
  let parseResult;
  try {
    let jsonStr = aiResponse.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parseResult = JSON.parse(jsonStr);
  } catch (error) {
    console.error('[parseService] AI返回的JSON解析失败:', aiResponse);
    throw new Error(`AI返回格式错误，无法解析JSON: ${error.message}`);
  }
  
  if (!parseResult.characters || !Array.isArray(parseResult.characters)) {
    return [];
  }
  
  return parseResult.characters.map(char => ({
    name: char.name || '未命名角色',
    description: char.description || ''
  }));
}

/**
 * AI 提取场景列表（不保存）
 */
export async function extractScenesFromScript(projectId) {
  const scriptContent = await readScriptContent(projectId);
  
  if (!scriptContent.trim()) {
    throw new Error('未找到剧本文件，请先上传剧本文件');
  }
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('EXTRACT_SCENES', {
    scriptContent
  });
  
  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'EXTRACT_SCENES',
      serviceName: 'EXTRACT-SCENES'
    });
  } catch (error) {
    throw new Error(`AI提取场景失败: ${error.message}`);
  }
  
  let parseResult;
  try {
    let jsonStr = aiResponse.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parseResult = JSON.parse(jsonStr);
  } catch (error) {
    console.error('[parseService] AI返回的JSON解析失败:', aiResponse);
    throw new Error(`AI返回格式错误，无法解析JSON: ${error.message}`);
  }
  
  if (!parseResult.scenes || !Array.isArray(parseResult.scenes)) {
    return [];
  }
  
  return parseResult.scenes.map(scene => ({
    name: scene.name || '未命名场景',
    description: scene.description || ''
  }));
}

/**
 * AI 提取道具列表（不保存）
 */
export async function extractItemsFromScript(projectId) {
  const scriptContent = await readScriptContent(projectId);
  
  if (!scriptContent.trim()) {
    throw new Error('未找到剧本文件，请先上传剧本文件');
  }
  
  // 从提示词配置加载
  const { system: systemPrompt, user: userPrompt } = await getPrompt('EXTRACT_ITEMS', {
    scriptContent
  });
  
  let aiResponse;
  try {
    aiResponse = await AiCaller.callAi(systemPrompt, userPrompt, {
      configName: 'EXTRACT_ITEMS',
      serviceName: 'EXTRACT-ITEMS'
    });
  } catch (error) {
    throw new Error(`AI提取道具失败: ${error.message}`);
  }
  
  let parseResult;
  try {
    let jsonStr = aiResponse.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parseResult = JSON.parse(jsonStr);
  } catch (error) {
    console.error('[parseService] AI返回的JSON解析失败:', aiResponse);
    throw new Error(`AI返回格式错误，无法解析JSON: ${error.message}`);
  }
  
  if (!parseResult.items || !Array.isArray(parseResult.items)) {
    return [];
  }
  
  return parseResult.items.map(item => ({
    name: item.name || '未命名道具',
    description: item.description || ''
  }));
}

/**
 * 批量添加角色
 */
export async function addCharacters(projectId, characters) {
  if (!Array.isArray(characters) || characters.length === 0) {
    throw new Error('角色列表不能为空');
  }
  
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  await ensureDir(charactersDir);
  
  const addedCharacters = [];
  
  for (const char of characters) {
    if (!char.name) {
      continue;
    }
    
    const charId = uuidv4();
    const charDir = path.join(charactersDir, char.name);
    await ensureDir(charDir);
    await ensureDir(path.join(charDir, 'img'));
    
    const charData = {
      id: charId,
      name: char.name,
      description: char.description || '',
      settings: char.settings || {}
    };
    
    await writeJson(path.join(charDir, '角色设定.json'), charData);
    
    addedCharacters.push({
      ...charData,
      projectId,
      previewImage: null
    });
  }
  
  return addedCharacters;
}

/**
 * 批量添加场景
 */
export async function addScenes(projectId, scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0) {
    throw new Error('场景列表不能为空');
  }
  
  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  await ensureDir(scenesDir);
  
  const addedScenes = [];
  
  for (const scene of scenes) {
    if (!scene.name) {
      continue;
    }
    
    const sceneId = uuidv4();
    const sceneDir = path.join(scenesDir, `场景_${scene.name}`);
    await ensureDir(sceneDir);
    await ensureDir(path.join(sceneDir, 'img'));
    
    const sceneData = {
      id: sceneId,
      name: scene.name,
      description: scene.description || '',
      settings: scene.settings || {}
    };
    
    await writeJson(path.join(sceneDir, '场景设定.json'), sceneData);
    
    addedScenes.push({
      ...sceneData,
      projectId,
      previewImage: null
    });
  }
  
  return addedScenes;
}

/**
 * 批量添加道具
 */
export async function addItems(projectId, items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('道具列表不能为空');
  }
  
  const projectDir = getProjectDir(projectId);
  const itemsDir = path.join(projectDir, '04_物品资产');
  await ensureDir(itemsDir);
  
  const addedItems = [];
  
  for (const item of items) {
    if (!item.name) {
      continue;
    }
    
    const itemId = uuidv4();
    const itemDir = path.join(itemsDir, `道具_${item.name}`);
    await ensureDir(itemDir);
    await ensureDir(path.join(itemDir, 'img'));
    
    const itemData = {
      id: itemId,
      name: item.name,
      description: item.description || ''
    };
    
    await writeJson(path.join(itemDir, '道具说明.json'), itemData);
    
    addedItems.push({
      ...itemData,
      projectId,
      previewImage: null
    });
  }
  
  return addedItems;
}

/**
 * 扫描角色目录的 img 文件夹，获取图片信息
 * 在 URL 中附带文件修改时间以破解浏览器缓存
 */
async function scanCharacterImages(projectId, characterName) {
  const projectDir = getProjectDir(projectId);
  const imgDir = path.join(projectDir, '02_角色资产', characterName, 'img');
  const images = [];
  
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        const relativePath = `02_角色资产/${characterName}/img/${entry.name}`;
        const filePath = path.join(imgDir, entry.name);
        
        // 只包含图片文件
        if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
          // 获取文件修改时间用于缓存破解
          let mtime = Date.now();
          try {
            const stats = await fs.stat(filePath);
            mtime = Math.floor(stats.mtimeMs);
          } catch (err) {
            // 如果获取失败，使用当前时间
          }
          
          const imageInfo = {
            fileName: entry.name,
            url: `/api/data/${projectId}/${relativePath}?t=${mtime}`,
            type: null
          };
          
          // 识别特殊类型的图片
          if (fileName === 'front.png' || fileName === 'front.jpg') {
            imageInfo.type = 'front';
          } else if (fileName === 'turnaround.png' || fileName === 'turnaround.jpg') {
            imageInfo.type = 'turnaround';
          }
          
          images.push(imageInfo);
        }
      }
    }
    // 按文件名排序
    images.sort((a, b) => a.fileName.localeCompare(b.fileName));
  } catch (error) {
    // img 目录不存在时返回空数组
  }
  
  return images;
}

/**
 * 获取角色列表
 */
export async function getCharacters(projectId) {
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  const characters = [];
  
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        if (charData) {
          // 扫描 img 目录获取图片
          const images = await scanCharacterImages(projectId, entry.name);
          
          characters.push({
            ...charData,
            projectId,
            images
          });
        }
      }
    }
  } catch (error) {
    // 目录不存在时返回空数组
  }
  
  return characters;
}

/**
 * 根据ID获取单个角色
 */
export async function getCharacterById(projectId, characterId) {
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        
        if (charData && charData.id === characterId) {
          // 扫描 img 目录获取图片
          const images = await scanCharacterImages(projectId, entry.name);
          
          return {
            ...charData,
            projectId,
            images
          };
        }
      }
    }
  } catch (error) {
    // 目录不存在或读取失败
  }
  
  return null;
}

/**
 * 删除角色
 */
export async function deleteCharacter(projectId, characterId) {
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        
        if (charData && charData.id === characterId) {
          // 删除整个角色目录
          const charDir = path.join(charactersDir, entry.name);
          await removePath(charDir);
          return true;
        }
      }
    }
  } catch (error) {
    throw new Error(`删除角色失败: ${error.message}`);
  }
  
  throw new Error('角色不存在');
}

/**
 * 更新角色信息
 * @param {string} projectId - 项目ID
 * @param {string} characterId - 角色ID
 * @param {Object} updates - 更新的字段 { description, name, settings }
 * @returns {Promise<Object>} 更新后的角色数据
 */
export async function updateCharacter(projectId, characterId, updates) {
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        
        if (charData && charData.id === characterId) {
          // 更新允许的字段
          const updatedData = {
            ...charData,
            ...(updates.description !== undefined && { description: updates.description }),
            ...(updates.name !== undefined && { name: updates.name }),
            ...(updates.settings !== undefined && { settings: updates.settings }),
          };
          
          // 保存更新后的数据
          await writeJson(charDataPath, updatedData);
          
          // 返回更新后的完整角色数据
          const images = await scanCharacterImages(projectId, entry.name);
          return {
            ...updatedData,
            projectId,
            images
          };
        }
      }
    }
  } catch (error) {
    throw new Error(`更新角色失败: ${error.message}`);
  }
  
  throw new Error('角色不存在');
}

/**
 * 保存裁剪后的图片到角色 img 目录
 * @param {string} projectId - 项目ID
 * @param {string} characterId - 角色ID
 * @param {string} imageData - Base64 图片数据
 * @returns {Promise<Object>} 保存结果
 */
export async function saveCroppedImage(projectId, characterId, imageData) {
  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  let charDir = null;
  let characterName = null;

  // 查找角色目录
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        
        if (charData && charData.id === characterId) {
          charDir = path.join(charactersDir, entry.name);
          characterName = entry.name;
          break;
        }
      }
    }
  } catch (error) {
    throw new Error(`查找角色目录失败: ${error.message}`);
  }

  if (!charDir || !characterName) {
    throw new Error('角色不存在');
  }

  // 确保 img 目录存在
  const imgDir = path.join(charDir, 'img');
  await ensureDir(imgDir);

  // 扫描已有的 crop_*.png 文件，找到最大序号
  let maxIndex = 0;
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const match = entry.name.match(/^crop_(\d+)\.png$/i);
        if (match) {
          const index = parseInt(match[1], 10);
          if (index > maxIndex) {
            maxIndex = index;
          }
        }
      }
    }
  } catch (error) {
    // 如果读取失败，从 0 开始
  }

  // 生成新文件名
  const fileName = `crop_${maxIndex + 1}.png`;
  const filePath = path.join(imgDir, fileName);

  // 解析 Base64 数据
  const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
  const imageBuffer = Buffer.from(base64Data, 'base64');

  // 保存文件
  await fs.writeFile(filePath, imageBuffer);

  // 生成相对路径和 URL
  const relativePath = `02_角色资产/${characterName}/img/${fileName}`;
  const url = `/api/data/${projectId}/${relativePath}`;

  return {
    fileName,
    url,
    relativePath,
    fullPath: filePath
  };
}

/**
 * 批量保存裁剪后的图片到角色 img 目录
 * @param {string} projectId - 项目ID
 * @param {string} characterId - 角色ID
 * @param {Array<string>} imagesData - Base64 图片数据数组
 * @returns {Promise<Array<Object>>} 保存结果数组
 */
export async function saveCroppedImages(projectId, characterId, imagesData) {
  if (!Array.isArray(imagesData) || imagesData.length === 0) {
    throw new Error('图片数据不能为空');
  }

  const projectDir = getProjectDir(projectId);
  const charactersDir = path.join(projectDir, '02_角色资产');
  let charDir = null;
  let characterName = null;

  // 查找角色目录
  try {
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const charDataPath = path.join(charactersDir, entry.name, '角色设定.json');
        const charData = await readJson(charDataPath);
        
        if (charData && charData.id === characterId) {
          charDir = path.join(charactersDir, entry.name);
          characterName = entry.name;
          break;
        }
      }
    }
  } catch (error) {
    throw new Error(`查找角色目录失败: ${error.message}`);
  }

  if (!charDir || !characterName) {
    throw new Error('角色不存在');
  }

  // 确保 img 目录存在
  const imgDir = path.join(charDir, 'img');
  await ensureDir(imgDir);

  // 扫描已有的 crop_*.png 文件，找到最大序号
  let maxIndex = 0;
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const match = entry.name.match(/^crop_(\d+)\.png$/i);
        if (match) {
          const index = parseInt(match[1], 10);
          if (index > maxIndex) {
            maxIndex = index;
          }
        }
      }
    }
  } catch (error) {
    // 如果读取失败，从 0 开始
  }

  // 批量保存所有图片
  const results = [];
  for (let i = 0; i < imagesData.length; i++) {
    const imageData = imagesData[i];
    const fileName = `crop_${maxIndex + i + 1}.png`;
    const filePath = path.join(imgDir, fileName);

    // 解析 Base64 数据
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // 保存文件
    await fs.writeFile(filePath, imageBuffer);

    // 生成相对路径和 URL
    const relativePath = `02_角色资产/${characterName}/img/${fileName}`;
    const url = `/api/data/${projectId}/${relativePath}`;

    results.push({
      fileName,
      url,
      relativePath,
      fullPath: filePath
    });
  }

  return results;
}

/**
 * 批量保存场景裁剪后的图片
 * @param {string} projectId - 项目ID
 * @param {string} sceneId - 场景ID
 * @param {string[]} imagesData - Base64 编码的图片数据数组
 * @returns {Promise<Array>} 保存结果数组
 */
export async function saveSceneCroppedImages(projectId, sceneId, imagesData) {
  if (!Array.isArray(imagesData) || imagesData.length === 0) {
    throw new Error('图片数据不能为空');
  }

  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  let sceneDir = null;
  let sceneDirName = null;

  // 查找场景目录
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        
        if (sceneData && sceneData.id === sceneId) {
          sceneDir = path.join(scenesDir, entry.name);
          sceneDirName = entry.name;
          break;
        }
      }
    }
  } catch (error) {
    throw new Error(`查找场景目录失败: ${error.message}`);
  }

  if (!sceneDir || !sceneDirName) {
    throw new Error('场景不存在');
  }

  // 确保 img 目录存在
  const imgDir = path.join(sceneDir, 'img');
  await ensureDir(imgDir);

  // 扫描已有的 crop_*.png 文件，找到最大序号
  let maxIndex = 0;
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const match = entry.name.match(/^crop_(\d+)\.png$/i);
        if (match) {
          const index = parseInt(match[1], 10);
          if (index > maxIndex) {
            maxIndex = index;
          }
        }
      }
    }
  } catch (error) {
    // 如果读取失败，从 0 开始
  }

  // 批量保存所有图片
  const results = [];
  for (let i = 0; i < imagesData.length; i++) {
    const imageData = imagesData[i];
    const fileName = `crop_${maxIndex + i + 1}.png`;
    const filePath = path.join(imgDir, fileName);

    // 解析 Base64 数据
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // 保存文件
    await fs.writeFile(filePath, imageBuffer);

    // 生成相对路径和 URL
    const relativePath = `03_场景资产/${sceneDirName}/img/${fileName}`;
    const url = `/api/data/${projectId}/${relativePath}`;

    results.push({
      fileName,
      url,
      relativePath,
      fullPath: filePath
    });
  }

  return results;
}

/**
 * 扫描场景目录的 img 文件夹，获取图片信息
 * 在 URL 中附带文件修改时间以破解浏览器缓存
 */
async function scanSceneImages(projectId, sceneDirName) {
  const projectDir = getProjectDir(projectId);
  const imgDir = path.join(projectDir, '03_场景资产', sceneDirName, 'img');
  const images = [];
  
  try {
    const entries = await fs.readdir(imgDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        const relativePath = `03_场景资产/${sceneDirName}/img/${entry.name}`;
        const filePath = path.join(imgDir, entry.name);
        
        // 只包含图片文件
        if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
          // 获取文件修改时间用于缓存破解
          let mtime = Date.now();
          try {
            const stats = await fs.stat(filePath);
            mtime = Math.floor(stats.mtimeMs);
          } catch (err) {
            // 如果获取失败，使用当前时间
          }
          
          const imageInfo = {
            fileName: entry.name,
            url: `/api/data/${projectId}/${relativePath}?t=${mtime}`,
            type: null
          };
          
          // 识别特殊类型的图片
          if (fileName === 'main.png' || fileName === 'main.jpg') {
            imageInfo.type = 'main';
          } else if (fileName === 'multi_angle.png' || fileName === 'multi_angle.jpg') {
            imageInfo.type = 'multi_angle';
          }
          
          images.push(imageInfo);
        }
      }
    }
    // 按文件名排序
    images.sort((a, b) => a.fileName.localeCompare(b.fileName));
  } catch (error) {
    // img 目录不存在时返回空数组
  }
  
  return images;
}

/**
 * 获取场景列表
 */
export async function getScenes(projectId) {
  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  const scenes = [];
  
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        if (sceneData) {
          // 扫描 img 目录获取图片
          const images = await scanSceneImages(projectId, entry.name);
          
          scenes.push({
            ...sceneData,
            projectId,
            previewImage: null,
            images
          });
        }
      }
    }
  } catch (error) {
    // 目录不存在时返回空数组
  }
  
  return scenes;
}

/**
 * 根据ID获取单个场景
 */
export async function getSceneById(projectId, sceneId) {
  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        
        if (sceneData && sceneData.id === sceneId) {
          // 扫描 img 目录获取图片
          const images = await scanSceneImages(projectId, entry.name);
          
          return {
            ...sceneData,
            projectId,
            images
          };
        }
      }
    }
  } catch (error) {
    // 目录不存在或读取失败
  }
  
  return null;
}

/**
 * 删除场景
 */
export async function deleteScene(projectId, sceneId) {
  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        
        if (sceneData && sceneData.id === sceneId) {
          // 删除整个场景目录
          const sceneDir = path.join(scenesDir, entry.name);
          await removePath(sceneDir);
          return true;
        }
      }
    }
  } catch (error) {
    throw new Error(`删除场景失败: ${error.message}`);
  }
  
  throw new Error('场景不存在');
}

/**
 * 更新场景信息
 * @param {string} projectId - 项目ID
 * @param {string} sceneId - 场景ID
 * @param {Object} updates - 更新的字段 { description, name, settings }
 * @returns {Promise<Object>} 更新后的场景数据
 */
export async function updateScene(projectId, sceneId, updates) {
  const projectDir = getProjectDir(projectId);
  const scenesDir = path.join(projectDir, '03_场景资产');
  
  try {
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const sceneDataPath = path.join(scenesDir, entry.name, '场景设定.json');
        const sceneData = await readJson(sceneDataPath);
        
        if (sceneData && sceneData.id === sceneId) {
          // 更新允许的字段
          const updatedData = {
            ...sceneData,
            ...(updates.description !== undefined && { description: updates.description }),
            ...(updates.name !== undefined && { name: updates.name }),
            ...(updates.settings !== undefined && { settings: updates.settings }),
          };
          
          // 保存更新后的数据
          await writeJson(sceneDataPath, updatedData);
          
          // 返回更新后的完整场景数据
          const images = await scanSceneImages(projectId, entry.name);
          return {
            ...updatedData,
            projectId,
            images
          };
        }
      }
    }
  } catch (error) {
    throw new Error(`更新场景失败: ${error.message}`);
  }
  
  throw new Error('场景不存在');
}

/**
 * 获取道具列表
 */
export async function getItems(projectId) {
  const projectDir = getProjectDir(projectId);
  const itemsDir = path.join(projectDir, '04_物品资产');
  const items = [];
  
  try {
    const entries = await fs.readdir(itemsDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const itemDataPath = path.join(itemsDir, entry.name, '道具说明.json');
        const itemData = await readJson(itemDataPath);
        if (itemData) {
          items.push({
            ...itemData,
            projectId,
            previewImage: null
          });
        }
      }
    }
  } catch (error) {
    // 目录不存在时返回空数组
  }
  
  return items;
}

/**
 * 解码 multer 中的中文文件名
 * multer 使用 latin1 编码，需要转换为 utf8
 */
function decodeFileName(fileName) {
  try {
    return Buffer.from(fileName, 'latin1').toString('utf8');
  } catch (error) {
    return fileName;
  }
}

/**
 * 上传剧本文件
 */
export async function uploadScript(projectId, file) {
  const projectDir = getProjectDir(projectId);
  const scriptDir = path.join(projectDir, '01_剧本原件');
  
  // 确保目录存在
  await ensureDir(scriptDir);
  
  // 优先使用解码后的文件名，否则自行解码
  const fileName = file.decodedOriginalname || decodeFileName(file.originalname);
  
  // 验证文件类型
  const allowedExtensions = ['.txt', '.md', '.docx'];
  const fileExt = path.extname(fileName).toLowerCase();
  
  if (!allowedExtensions.includes(fileExt)) {
    throw new Error('不支持的文件格式，仅支持 .txt、.md 和 .docx 格式');
  }
  
  const filePath = path.join(scriptDir, fileName);
  
  // 如果文件已存在，先删除旧文件
  try {
    await fs.unlink(filePath);
  } catch (error) {
    // 文件不存在时忽略错误
  }
  
  // 保存文件
  await fs.writeFile(filePath, file.buffer);
  
  // 获取文件信息
  const stats = await fs.stat(filePath);
  
  return {
    fileName,
    filePath,
    size: stats.size,
    uploadedAt: new Date().toISOString()
  };
}

/**
 * 获取剧本文件信息
 */
export async function getScriptInfo(projectId) {
  const projectDir = getProjectDir(projectId);
  const scriptDir = path.join(projectDir, '01_剧本原件');
  
  try {
    const entries = await fs.readdir(scriptDir, { withFileTypes: true });
    
    // 查找剧本文件
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        if (fileName.endsWith('.txt') || fileName.endsWith('.md') || fileName.endsWith('.docx')) {
          const filePath = path.join(scriptDir, entry.name);
          const stats = await fs.stat(filePath);
          
          return {
            fileName: entry.name,
            size: stats.size,
            uploadedAt: stats.birthtime.toISOString(),
            modifiedAt: stats.mtime.toISOString()
          };
        }
      }
    }
  } catch (error) {
    // 目录不存在或读取失败
    return null;
  }
  
  return null;
}

/**
 * 获取剧本内容
 */
export async function getScriptContent(projectId) {
  const projectDir = getProjectDir(projectId);
  const scriptDir = path.join(projectDir, '01_剧本原件');
  
  try {
    const entries = await fs.readdir(scriptDir, { withFileTypes: true });
    
    // 查找剧本文件
    for (const entry of entries) {
      if (entry.isFile()) {
        const fileName = entry.name.toLowerCase();
        const filePath = path.join(scriptDir, entry.name);
        
        if (fileName.endsWith('.txt') || fileName.endsWith('.md')) {
          // 读取文本文件
          const content = await readText(filePath);
          return {
            content: content || '',
            format: fileName.endsWith('.txt') ? 'txt' : 'md'
          };
        } else if (fileName.endsWith('.docx')) {
          // 读取 Word 文档
          const buffer = await fs.readFile(filePath);
          const result = await mammoth.extractRawText({ buffer });
          return {
            content: result.value || '',
            format: 'docx'
          };
        }
      }
    }
  } catch (error) {
    console.error('[parseService] 读取剧本内容失败:', error);
    throw new Error(`读取剧本内容失败: ${error.message}`);
  }
  
  return {
    content: '',
    format: null
  };
}

