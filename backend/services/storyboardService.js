import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import {
  ensureDir,
  readJson,
  writeJson,
  getProjectDir
} from '../utils/fileHelper.js';

/**
 * 获取分镜列表
 */
export async function getStoryboards(projectId) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  const storyboards = [];
  
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(storyboardDataPath);
        if (storyboardData) {
          // 为每个定帧扫描 img 文件夹
          const framesDir = path.join(storyboardsDir, entry.name, '定帧图库');
          try {
            const frameEntries = await fs.readdir(framesDir, { withFileTypes: true });
            
            // 遍历每个定帧目录
            for (const frameEntry of frameEntries) {
              if (frameEntry.isDirectory()) {
                const frameDataPath = path.join(framesDir, frameEntry.name, '画面.json');
                try {
                  const frameData = await readJson(frameDataPath);
                  if (frameData && storyboardData.frames) {
                    // 找到对应的 frame 对象并合并完整数据
                    const frameIndex = storyboardData.frames.findIndex(f => f.id === frameData.id);
                    if (frameIndex !== -1) {
                      const frameDir = path.join(framesDir, frameEntry.name);
                      const images = await scanFrameImages(projectId, frameDir);
                      // 合并画面.json中的完整数据（包括 prompt、imageGenConfig、videoGenConfig 等）
                      storyboardData.frames[frameIndex] = {
                        ...storyboardData.frames[frameIndex],
                        ...frameData,
                        images,
                      };
                    }
                  }
                } catch (error) {
                  // 忽略单个定帧的错误
                }
              }
            }
          } catch (error) {
            // 定帧图库目录不存在时忽略错误
          }
          
          storyboards.push(storyboardData);
        } else {
          // 如果没有 JSON 文件，从目录名解析
          const parts = entry.name.split('_');
          if (parts.length >= 2) {
            storyboards.push({
              id: uuidv4(),
              projectId,
              episode: parts[0],
              title: parts.slice(1).join('_'),
              description: '',
              frames: []
            });
          }
        }
      }
    }
  } catch (error) {
    // 目录不存在时返回空数组
  }
  
  return storyboards.sort((a, b) => {
    // 按集数排序（使用自然数字排序，确保 2 排在 10 前面）
    const epA = a.episode || '';
    const epB = b.episode || '';
    return epA.localeCompare(epB, undefined, { numeric: true });
  });
}

/**
 * 创建分镜
 */
export async function createStoryboard(projectId, { episode, title, description }) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  await ensureDir(storyboardsDir);
  
  const storyboardId = uuidv4();
  const storyboardDirName = `${episode}_${title}`;
  const storyboardDir = path.join(storyboardsDir, storyboardDirName);
  await ensureDir(storyboardDir);
  
  const storyboard = {
    id: storyboardId,
    projectId,
    episode,
    title,
    description: description || '',
    frames: [],
    createdAt: new Date().toISOString()
  };
  
  await writeJson(path.join(storyboardDir, '分镜描述.json'), storyboard);
  
  return storyboard;
}

/**
 * 扫描定帧的 img 文件夹获取所有图片
 */
async function scanFrameImages(projectId, frameDir) {
  const projectDir = getProjectDir(projectId);
  const imgDir = path.join(frameDir, 'img');
  const images = [];
  
  try {
    const imgEntries = await fs.readdir(imgDir, { withFileTypes: true });
    for (const imgEntry of imgEntries) {
      if (imgEntry.isFile()) {
        const fileName = imgEntry.name.toLowerCase();
        // 只包含图片文件
        if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
          const relativePath = path.relative(projectDir, path.join(imgDir, imgEntry.name)).replace(/\\/g, '/');
          images.push({
            fileName: imgEntry.name,
            path: relativePath,
            url: `/api/data/${projectId}/${relativePath}`
          });
        }
      }
    }
    // 按文件名倒序排列（最新的在前）
    images.sort((a, b) => b.fileName.localeCompare(a.fileName));
  } catch (error) {
    // img 目录不存在时返回空数组
  }
  
  return images;
}

/**
 * 获取分镜详情
 */
export async function getStoryboardById(projectId, storyboardId) {
  // getStoryboards 已经合并了画面.json中的完整数据（包括 prompt、imageGenConfig、videoGenConfig 等）
  const storyboards = await getStoryboards(projectId);
  const storyboard = storyboards.find(sb => sb.id === storyboardId);
  
  return storyboard || null;
}

/**
 * 创建定帧
 */
export async function createFrame(projectId, storyboardId, { sequence, name, description }) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  // 查找分镜目录
  let storyboardDir = null;
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(storyboardDataPath);
        if (storyboardData && storyboardData.id === storyboardId) {
          storyboardDir = path.join(storyboardsDir, entry.name);
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('分镜不存在');
  }
  
  if (!storyboardDir) {
    throw new Error('分镜不存在');
  }
  
  const frameId = uuidv4();
  const framesDir = path.join(storyboardDir, '定帧图库');
  await ensureDir(framesDir);
  
  const frameDirName = `定帧_${sequence}_${name}`;
  const frameDir = path.join(framesDir, frameDirName);
  await ensureDir(frameDir);
  await ensureDir(path.join(frameDir, 'img'));
  await ensureDir(path.join(frameDir, '衍生视频'));
  
  const frame = {
    id: frameId,
    storyboardId,
    sequence,
    name,
    description: description || '',
    prompt: null,
    imagePath: null,
    videos: [],
    createdAt: new Date().toISOString()
  };
  
  await writeJson(path.join(frameDir, '画面.json'), frame);
  
  // 更新分镜数据
  const storyboardDataPath = path.join(storyboardDir, '分镜描述.json');
  const storyboardData = await readJson(storyboardDataPath);
  if (storyboardData) {
    if (!storyboardData.frames) {
      storyboardData.frames = [];
    }
    storyboardData.frames.push(frame);
    await writeJson(storyboardDataPath, storyboardData);
  }
  
  return frame;
}

/**
 * 获取定帧详情
 */
export async function getFrameById(projectId, storyboardId, frameId) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(storyboardDataPath);
        if (storyboardData && storyboardData.id === storyboardId) {
          const framesDir = path.join(storyboardsDir, entry.name, '定帧图库');
          const frameEntries = await fs.readdir(framesDir, { withFileTypes: true });
          
          for (const frameEntry of frameEntries) {
            if (frameEntry.isDirectory()) {
              const frameDataPath = path.join(framesDir, frameEntry.name, '画面.json');
              const frameData = await readJson(frameDataPath);
              if (frameData && frameData.id === frameId) {
                // 扫描 img 文件夹获取所有图片
                const frameDir = path.join(framesDir, frameEntry.name);
                const imgDir = path.join(frameDir, 'img');
                const images = [];
                
                try {
                  const imgEntries = await fs.readdir(imgDir, { withFileTypes: true });
                  for (const imgEntry of imgEntries) {
                    if (imgEntry.isFile()) {
                      const fileName = imgEntry.name.toLowerCase();
                      // 只包含图片文件
                      if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
                        const relativePath = path.relative(projectDir, path.join(imgDir, imgEntry.name)).replace(/\\/g, '/');
                        images.push({
                          fileName: imgEntry.name,
                          path: relativePath,
                          url: `/api/data/${projectId}/${relativePath}`
                        });
                      }
                    }
                  }
                  // 按文件名倒序排列（最新的在前）
                  images.sort((a, b) => b.fileName.localeCompare(a.fileName));
                } catch (error) {
                  // img 目录不存在时忽略错误
                }
                
                return {
                  ...frameData,
                  images: images
                };
              }
            }
          }
        }
      }
    }
  } catch (error) {
    // 忽略错误
  }
  
  return null;
}

/**
 * 更新定帧
 */
export async function updateFrame(projectId, storyboardId, frameId, updates) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  let frameDataPath = null;
  
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const storyboardDataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(storyboardDataPath);
        if (storyboardData && storyboardData.id === storyboardId) {
          const framesDir = path.join(storyboardsDir, entry.name, '定帧图库');
          const frameEntries = await fs.readdir(framesDir, { withFileTypes: true });
          
          for (const frameEntry of frameEntries) {
            if (frameEntry.isDirectory()) {
              const pathToCheck = path.join(framesDir, frameEntry.name, '画面.json');
              const frameData = await readJson(pathToCheck);
              if (frameData && frameData.id === frameId) {
                frameDataPath = pathToCheck;
                break;
              }
            }
          }
        }
      }
    }
  } catch (error) {
    throw new Error('定帧不存在');
  }
  
  if (!frameDataPath) {
    throw new Error('定帧不存在');
  }
  
  const frameData = await readJson(frameDataPath);
  const updatedFrame = {
    ...frameData,
    ...updates,
    updatedAt: new Date().toISOString()
  };
  
  await writeJson(frameDataPath, updatedFrame);
  
  return updatedFrame;
}

/**
 * 更新分镜
 */
export async function updateStoryboard(projectId, storyboardId, updates) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  let storyboardDir = null;
  let storyboardDataPath = null;
  let oldDirName = null;
  
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const dataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(dataPath);
        if (storyboardData && storyboardData.id === storyboardId) {
          storyboardDir = path.join(storyboardsDir, entry.name);
          storyboardDataPath = dataPath;
          oldDirName = entry.name;
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('分镜不存在');
  }
  
  if (!storyboardDir || !storyboardDataPath) {
    throw new Error('分镜不存在');
  }
  
  // 读取当前数据
  const storyboardData = await readJson(storyboardDataPath);
  
  // 更新数据
  const updatedStoryboard = {
    ...storyboardData,
    ...updates,
    updatedAt: new Date().toISOString()
  };
  
  // 如果集数或标题改变，需要重命名目录
  const newEpisode = updates.episode || storyboardData.episode;
  const newTitle = updates.title || storyboardData.title;
  const newDirName = `${newEpisode}_${newTitle}`;
  
  if (newDirName !== oldDirName) {
    const newStoryboardDir = path.join(storyboardsDir, newDirName);
    await fs.rename(storyboardDir, newStoryboardDir);
    storyboardDataPath = path.join(newStoryboardDir, '分镜描述.json');
  }
  
  await writeJson(storyboardDataPath, updatedStoryboard);
  
  return updatedStoryboard;
}

/**
 * 删除分镜
 */
export async function deleteStoryboard(projectId, storyboardId) {
  const projectDir = getProjectDir(projectId);
  const storyboardsDir = path.join(projectDir, '05_分镜任务');
  
  let storyboardDir = null;
  
  try {
    const entries = await fs.readdir(storyboardsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const dataPath = path.join(storyboardsDir, entry.name, '分镜描述.json');
        const storyboardData = await readJson(dataPath);
        if (storyboardData && storyboardData.id === storyboardId) {
          storyboardDir = path.join(storyboardsDir, entry.name);
          break;
        }
      }
    }
  } catch (error) {
    throw new Error('分镜不存在');
  }
  
  if (!storyboardDir) {
    throw new Error('分镜不存在');
  }
  
  // 递归删除分镜目录
  await fs.rm(storyboardDir, { recursive: true, force: true });
  
  return { success: true };
}

/**
 * 批量创建定帧
 */
export async function createFramesBatch(projectId, storyboardId, frames) {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('定帧列表不能为空');
  }
  
  const createdFrames = [];
  
  for (const frame of frames) {
    if (!frame.sequence || !frame.name) {
      continue;
    }
    
    try {
      const createdFrame = await createFrame(projectId, storyboardId, {
        sequence: frame.sequence,
        name: frame.name,
        description: frame.description || ''
      });
      createdFrames.push(createdFrame);
    } catch (error) {
      console.error(`[storyboardService] 创建定帧失败: ${frame.sequence}_${frame.name}`, error);
    }
  }
  
  return createdFrames;
}

