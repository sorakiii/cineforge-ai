import client from './client';

// 获取项目列表
export const getProjects = async () => {
  const response = await client.get('/projects');
  return response;
};

// 获取项目详情
export const getProject = async (id) => {
  const response = await client.get(`/projects/${id}`);
  return response;
};

// 创建项目
export const createProject = async (name, description) => {
  const response = await client.post('/projects', {
    name,
    description: description || '',
  });
  return response;
};

// 删除项目
export const deleteProject = async (id) => {
  const response = await client.delete(`/projects/${id}`);
  return response;
};

// 获取角色列表
export const getCharacters = async (id) => {
  const response = await client.get(`/projects/${id}/characters`);
  return response;
};

// 获取场景列表
export const getScenes = async (id) => {
  const response = await client.get(`/projects/${id}/scenes`);
  return response;
};

// 获取道具列表
export const getItems = async (id) => {
  const response = await client.get(`/projects/${id}/items`);
  return response;
};

// 获取分镜列表
export const getStoryboards = async (id) => {
  const response = await client.get(`/projects/${id}/storyboards`);
  return response;
};

// 创建分镜
export const createStoryboard = async (id, data) => {
  const response = await client.post(`/projects/${id}/storyboards`, data);
  return response;
};

// 更新分镜
export const updateStoryboard = async (storyboardId, projectId, data) => {
  const response = await client.put(`/storyboards/${storyboardId}`, {
    projectId,
    ...data
  });
  return response;
};

// 删除分镜
export const deleteStoryboard = async (storyboardId, projectId) => {
  const response = await client.delete(`/storyboards/${storyboardId}`, {
    params: { projectId }
  });
  return response;
};

// 获取项目统计信息
export const getProjectStats = async (id) => {
  const response = await client.get(`/projects/${id}/stats`);
  return response;
};

// 上传剧本文件
export const uploadScript = async (id, file) => {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await client.post(`/projects/${id}/script/upload`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response;
};

// 获取剧本内容和文件信息
export const getScript = async (id) => {
  const response = await client.get(`/projects/${id}/script`);
  return response;
};

// 生成分镜列表
export const generateStoryboards = async (id) => {
  const response = await client.post(`/projects/${id}/generate-storyboards`);
  return response;
};

// 提取角色列表
export const extractCharacters = async (id) => {
  const response = await client.post(`/projects/${id}/extract/characters`);
  return response;
};

// 提取场景列表
export const extractScenes = async (id) => {
  const response = await client.post(`/projects/${id}/extract/scenes`);
  return response;
};

// 提取道具列表
export const extractItems = async (id) => {
  const response = await client.post(`/projects/${id}/extract/items`);
  return response;
};

// 批量添加角色
export const addCharacters = async (id, characters) => {
  const response = await client.post(`/projects/${id}/characters`, { characters });
  return response;
};

// 批量添加场景
export const addScenes = async (id, scenes) => {
  const response = await client.post(`/projects/${id}/scenes`, { scenes });
  return response;
};

// 删除场景
export const deleteScene = async (projectId, sceneId) => {
  const response = await client.delete(`/projects/${projectId}/scenes/${sceneId}`);
  return response;
};

// 更新场景信息
export const updateScene = async (projectId, sceneId, data) => {
  const response = await client.put(`/projects/${projectId}/scenes/${sceneId}`, data);
  return response;
};

// 生成场景主图
export const generateSceneMain = async (projectId, sceneId) => {
  const response = await client.post(`/projects/${projectId}/scenes/${sceneId}/generate-main`);
  return response;
};

// 生成多角度场景图
export const generateSceneMultiAngle = async (projectId, sceneId, options = {}) => {
  const response = await client.post(
    `/projects/${projectId}/scenes/${sceneId}/generate-multi-angle`,
    { skipCopy: options.skipCopy }
  );
  return response;
};

// 批量添加道具
export const addItems = async (id, items) => {
  const response = await client.post(`/projects/${id}/items`, { items });
  return response;
};

// 删除角色
export const deleteCharacter = async (projectId, characterId) => {
  const response = await client.delete(`/projects/${projectId}/characters/${characterId}`);
  return response;
};

// 更新角色信息
export const updateCharacter = async (projectId, characterId, data) => {
  const response = await client.put(`/projects/${projectId}/characters/${characterId}`, data);
  return response;
};

// 生成角色正面图
export const generateCharacterFront = async (projectId, characterId) => {
  const response = await client.post(`/projects/${projectId}/characters/${characterId}/generate-front`);
  return response;
};

// 生成角色三视图
export const generateCharacterTurnaround = async (projectId, characterId, options = {}) => {
  const response = await client.post(
    `/projects/${projectId}/characters/${characterId}/generate-turnaround`,
    { skipCopy: options.skipCopy }
  );
  return response;
};

// 保存裁剪后的图片（单张，保持向后兼容）
export const saveCroppedImage = async (projectId, characterId, imageData) => {
  const response = await client.post(`/projects/${projectId}/characters/${characterId}/images/crop`, {
    imageData
  });
  return response;
};

// 批量保存裁剪后的图片
export const saveCroppedImages = async (projectId, characterId, imagesData) => {
  const response = await client.post(`/projects/${projectId}/characters/${characterId}/images/crop-batch`, {
    imagesData
  });
  return response;
};

// 批量保存场景裁剪后的图片
export const saveSceneCroppedImages = async (projectId, sceneId, imagesData) => {
  const response = await client.post(`/projects/${projectId}/scenes/${sceneId}/images/crop-batch`, {
    imagesData
  });
  return response;
};

// 生成定帧列表（从剧本导入）
export const generateFrames = async (projectId, storyboardId) => {
  const response = await client.post(`/storyboards/${storyboardId}/generate-frames`, {}, {
    params: { projectId },
  });
  return response;
};

// 批量添加定帧
export const addFrames = async (projectId, storyboardId, frames) => {
  const response = await client.post('/frames/batch', {
    projectId,
    storyboardId,
    frames,
  });
  return response;
};

// 获取分镜配置
export const getStoryboardSettings = async (projectId) => {
  const response = await client.get(`/projects/${projectId}/storyboard-settings`);
  return response;
};

// 更新分镜配置
export const updateStoryboardSettings = async (projectId, settings) => {
  const response = await client.put(`/projects/${projectId}/storyboard-settings`, settings);
  return response;
};

