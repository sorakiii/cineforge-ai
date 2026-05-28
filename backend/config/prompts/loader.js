/**
 * 提示词加载器
 * 读取 txt 文件，解析 ===SYSTEM=== 和 ===USER=== 分隔符
 * 支持 {{变量名}} 占位符替换
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 读取并解析提示词文件
 * @param {string} filePath - 相对于 prompts 目录的文件路径
 * @returns {Promise<{system: string, user: string} | string>} 解析后的提示词
 */
export async function loadPromptFile(filePath) {
  const fullPath = path.join(__dirname, filePath);
  
  try {
    const content = await fs.readFile(fullPath, 'utf-8');
    
    // 检查是否包含分隔标记
    const hasSystemMarker = content.includes('===SYSTEM===');
    const hasUserMarker = content.includes('===USER===');
    
    if (hasSystemMarker && hasUserMarker) {
      // 解析 SYSTEM 和 USER 部分
      const systemMatch = content.match(/===SYSTEM===([\s\S]*?)(?====USER===|$)/);
      const userMatch = content.match(/===USER===([\s\S]*?)$/);
      
      return {
        system: systemMatch ? systemMatch[1].trim() : '',
        user: userMatch ? userMatch[1].trim() : ''
      };
    } else if (hasSystemMarker) {
      // 只有 SYSTEM 部分
      const systemMatch = content.match(/===SYSTEM===([\s\S]*?)$/);
      return {
        system: systemMatch ? systemMatch[1].trim() : content.trim(),
        user: ''
      };
    } else if (hasUserMarker) {
      // 只有 USER 部分
      const userMatch = content.match(/===USER===([\s\S]*?)$/);
      return {
        system: '',
        user: userMatch ? userMatch[1].trim() : content.trim()
      };
    } else {
      // 没有分隔标记，整个文件作为模板
      return content.trim();
    }
  } catch (error) {
    throw new Error(`读取提示词文件失败 [${filePath}]: ${error.message}`);
  }
}

/**
 * 替换模板中的变量占位符
 * @param {string} template - 包含 {{变量名}} 占位符的模板
 * @param {Object} variables - 变量键值对
 * @returns {string} 替换后的字符串
 */
export function replaceVariables(template, variables = {}) {
  if (!template) return '';
  
  return template.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    if (variables.hasOwnProperty(varName)) {
      return variables[varName] !== undefined && variables[varName] !== null 
        ? String(variables[varName]) 
        : '';
    }
    // 如果变量未提供，保留原占位符（方便调试）
    console.warn(`[PromptLoader] 变量未提供: ${varName}`);
    return match;
  });
}

/**
 * 获取提示词（主要入口函数）
 * @param {string} filePath - 相对于 prompts 目录的文件路径
 * @param {Object} variables - 变量键值对
 * @returns {Promise<{system: string, user: string} | string>} 替换变量后的提示词
 */
export async function getPrompt(filePath, variables = {}) {
  const promptData = await loadPromptFile(filePath);
  
  if (typeof promptData === 'string') {
    // 单一模板文件
    return replaceVariables(promptData, variables);
  } else {
    // SYSTEM + USER 结构
    return {
      system: replaceVariables(promptData.system, variables),
      user: replaceVariables(promptData.user, variables)
    };
  }
}

export default {
  loadPromptFile,
  replaceVariables,
  getPrompt
};

