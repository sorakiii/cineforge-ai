import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import {
  ensureDir,
  readJson,
  writeJson,
  fileExists,
  removePath,
  getDataDir,
  getProjectDir
} from '../utils/fileHelper.js';

/**
 * 创建项目
 */
export async function createProject(name, description) {
  const projectId = uuidv4();
  const projectDir = path.join(getDataDir(), projectId);
  
  // 创建项目目录
  await ensureDir(projectDir);
  
  const project = {
    id: projectId,
    name,
    description: description || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'draft'
  };
  
  // 保存项目元数据
  const projectMetaPath = path.join(projectDir, 'project.json');
  await writeJson(projectMetaPath, project);
  
  return project;
}

/**
 * 获取项目列表
 */
export async function getProjectList() {
  const dataDir = getDataDir();
  const projects = [];
  
  try {
    const entries = await fs.readdir(dataDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const projectMetaPath = path.join(dataDir, entry.name, 'project.json');
        const project = await readJson(projectMetaPath);
        if (project) {
          projects.push(project);
        }
      }
    }
  } catch (error) {
    // 数据目录不存在时返回空数组
  }
  
  return projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/**
 * 获取项目详情
 */
export async function getProjectById(projectId) {
  const projectDir = path.join(getDataDir(), projectId);
  const projectMetaPath = path.join(projectDir, 'project.json');
  
  const project = await readJson(projectMetaPath);
  if (!project) {
    return null;
  }
  
  return project;
}

/**
 * 更新项目
 */
export async function updateProject(projectId, updates) {
  const project = await getProjectById(projectId);
  if (!project) {
    return null;
  }
  
  const updatedProject = {
    ...project,
    ...updates,
    updatedAt: new Date().toISOString()
  };
  
  const projectDir = path.join(getDataDir(), projectId);
  const projectMetaPath = path.join(projectDir, 'project.json');
  await writeJson(projectMetaPath, updatedProject);
  
  return updatedProject;
}

/**
 * 删除项目
 */
export async function deleteProject(projectId) {
  const projectDir = path.join(getDataDir(), projectId);
  await removePath(projectDir);
  return true;
}

/**
 * 获取分镜配置
 */
export async function getStoryboardSettings(projectId) {
  const project = await getProjectById(projectId);
  if (!project) {
    return null;
  }
  
  // 返回配置，如果不存在则返回默认值
  const defaultSettings = {
    globalPrompt: '二次元动漫风格视频，Live 2D效果，扁平的漫画动画，',
    aspectRatio: '16:9'
  };
  
  return project.storyboardSettings || defaultSettings;
}

/**
 * 更新分镜配置
 */
export async function updateStoryboardSettings(projectId, settings) {
  const project = await getProjectById(projectId);
  if (!project) {
    return null;
  }
  
  const updatedProject = {
    ...project,
    storyboardSettings: {
      globalPrompt: settings.globalPrompt || '',
      aspectRatio: settings.aspectRatio || '16:9'
    },
    updatedAt: new Date().toISOString()
  };
  
  const projectDir = path.join(getDataDir(), projectId);
  const projectMetaPath = path.join(projectDir, 'project.json');
  await writeJson(projectMetaPath, updatedProject);
  
  return updatedProject.storyboardSettings;
}

/**
 * 获取项目统计信息
 */
export async function getProjectStats(projectId) {
  const projectDir = getProjectDir(projectId);
  
  const stats = {
    script: 1, // 固定返回1
    characters: 0,
    scenes: 0,
    items: 0,
    storyboards: 0
  };
  
  // 统计角色数量 (02_角色资产)
  try {
    const charactersDir = path.join(projectDir, '02_角色资产');
    const entries = await fs.readdir(charactersDir, { withFileTypes: true });
    stats.characters = entries.filter(entry => entry.isDirectory()).length;
  } catch (error) {
    // 目录不存在时保持为0
  }
  
  // 统计场景数量 (03_场景资产)
  try {
    const scenesDir = path.join(projectDir, '03_场景资产');
    const entries = await fs.readdir(scenesDir, { withFileTypes: true });
    stats.scenes = entries.filter(entry => entry.isDirectory()).length;
  } catch (error) {
    // 目录不存在时保持为0
  }
  
  // 统计物品数量 (04_物品资产)
  try {
    const itemsDir = path.join(projectDir, '04_物品资产');
    const entries = await fs.readdir(itemsDir, { withFileTypes: true });
    stats.items = entries.filter(entry => entry.isDirectory()).length;
  } catch (error) {
    // 目录不存在时保持为0
  }
  
  // 统计分镜数量 (05_分镜任务)
  try {
    const storyboardsDir = path.join(projectDir, '05_分镜任务');
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    stats.storyboards = entries.filter(entry => entry.isDirectory()).length;
  } catch (error) {
    // 目录不存在时保持为0
  }
  
  return stats;
}


