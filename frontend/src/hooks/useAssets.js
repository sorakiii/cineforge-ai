import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  getCharacters, 
  getScenes, 
  getItems,
  extractCharacters,
  extractScenes,
  extractItems,
  addCharacters,
  addScenes,
  addItems,
  deleteCharacter,
  updateCharacter,
  deleteScene,
  updateScene,
  generateCharacterFront,
  generateCharacterTurnaround,
  generateSceneMain,
  generateSceneMultiAngle,
  saveCroppedImage,
  saveCroppedImages,
  saveSceneCroppedImages
} from '@/api/projects';
import { getImageTaskStatus, getImageProviders } from '@/api/generation';

// 获取角色列表
export const useCharacters = (projectId) => {
  return useQuery({
    queryKey: ['characters', projectId],
    queryFn: () => getCharacters(projectId),
    enabled: !!projectId,
  });
};

// 获取场景列表
export const useScenes = (projectId) => {
  return useQuery({
    queryKey: ['scenes', projectId],
    queryFn: () => getScenes(projectId),
    enabled: !!projectId,
  });
};

// 获取道具列表
export const useItems = (projectId) => {
  return useQuery({
    queryKey: ['items', projectId],
    queryFn: () => getItems(projectId),
    enabled: !!projectId,
  });
};

// 获取可用的图片生成接口列表
export const useImageProviders = () => {
  return useQuery({
    queryKey: ['imageProviders'],
    queryFn: () => getImageProviders(),
  });
};

// 提取角色列表
export const useExtractCharacters = () => {
  return useMutation({
    mutationFn: (projectId) => extractCharacters(projectId),
  });
};

// 提取场景列表
export const useExtractScenes = () => {
  return useMutation({
    mutationFn: (projectId) => extractScenes(projectId),
  });
};

// 提取道具列表
export const useExtractItems = () => {
  return useMutation({
    mutationFn: (projectId) => extractItems(projectId),
  });
};

// 批量添加角色
export const useAddCharacters = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, characters }) => addCharacters(projectId, characters),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 批量添加场景
export const useAddScenes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, scenes }) => addScenes(projectId, scenes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

// 删除场景
export const useDeleteScene = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, sceneId }) => deleteScene(projectId, sceneId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

// 更新场景信息
export const useUpdateScene = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, sceneId, data }) => updateScene(projectId, sceneId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

// 批量添加道具
export const useAddItems = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, items }) => addItems(projectId, items),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['items', variables.projectId] });
    },
  });
};

// 删除角色
export const useDeleteCharacter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, characterId }) => deleteCharacter(projectId, characterId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 更新角色信息
export const useUpdateCharacter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, characterId, data }) => updateCharacter(projectId, characterId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 轮询任务状态直到完成
async function pollTaskStatus(taskId, maxAttempts = 60, interval = 2000) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // client 拦截器已经提取了 data 字段，所以直接使用 response
      const taskStatus = await getImageTaskStatus(taskId);
      
      if (taskStatus.status === 'completed') {
        return taskStatus;
      } else if (taskStatus.status === 'failed') {
        throw new Error(taskStatus.error?.message || '图片生成失败');
      } else if (taskStatus.status === 'cancelled') {
        throw new Error('任务已取消');
      }
      
      // 等待后继续轮询
      await new Promise(resolve => setTimeout(resolve, interval));
    } catch (error) {
      // 如果是最后一次尝试，抛出错误
      if (attempt === maxAttempts - 1) {
        throw error;
      }
      // 否则等待后重试
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }
  
  throw new Error('任务超时');
}

// 生成角色正面图
export const useGenerateCharacterFront = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // 使用动态 mutationKey，便于跨组件追踪 mutation 状态
    mutationKey: ['generateCharacterFront'],
    mutationFn: async ({ projectId, characterId }) => {
      // 提交生成任务（client 拦截器已提取 data 字段）
      const result = await generateCharacterFront(projectId, characterId);
      const taskId = result.taskId;
      
      if (!taskId) {
        throw new Error('未获取到任务ID');
      }
      
      // 轮询任务状态直到完成
      await pollTaskStatus(taskId);
      
      // 返回任务信息
      return { taskId, projectId, characterId };
    },
    onSuccess: (_, variables) => {
      // 任务完成后刷新角色列表
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 生成角色三视图
export const useGenerateCharacterTurnaround = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // 使用动态 mutationKey，便于跨组件追踪 mutation 状态
    mutationKey: ['generateCharacterTurnaround'],
    mutationFn: async ({ projectId, characterId }) => {
      // 提交生成任务（client 拦截器已提取 data 字段）
      const result = await generateCharacterTurnaround(projectId, characterId);
      const taskId = result.taskId;
      
      if (!taskId) {
        throw new Error('未获取到任务ID');
      }
      
      // 轮询任务状态直到完成
      await pollTaskStatus(taskId);
      
      // 返回任务信息
      return { taskId, projectId, characterId };
    },
    onSuccess: (_, variables) => {
      // 任务完成后刷新角色列表
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 生成场景主图
export const useGenerateSceneMain = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // 使用动态 mutationKey，便于跨组件追踪 mutation 状态
    mutationKey: ['generateSceneMain'],
    mutationFn: async ({ projectId, sceneId }) => {
      // 提交生成任务（client 拦截器已提取 data 字段）
      const result = await generateSceneMain(projectId, sceneId);
      const taskId = result.taskId;
      
      if (!taskId) {
        throw new Error('未获取到任务ID');
      }
      
      // 轮询任务状态直到完成
      await pollTaskStatus(taskId);
      
      // 返回任务信息
      return { taskId, projectId, sceneId };
    },
    onSuccess: (_, variables) => {
      // 任务完成后刷新场景列表
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

// 生成多角度场景图
export const useGenerateSceneMultiAngle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // 使用动态 mutationKey，便于跨组件追踪 mutation 状态
    mutationKey: ['generateSceneMultiAngle'],
    mutationFn: async ({ projectId, sceneId }) => {
      // 提交生成任务（client 拦截器已提取 data 字段）
      const result = await generateSceneMultiAngle(projectId, sceneId);
      const taskId = result.taskId;
      
      if (!taskId) {
        throw new Error('未获取到任务ID');
      }
      
      // 轮询任务状态直到完成
      await pollTaskStatus(taskId);
      
      // 返回任务信息
      return { taskId, projectId, sceneId };
    },
    onSuccess: (_, variables) => {
      // 任务完成后刷新场景列表
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

// 保存裁剪后的图片（单张，保持向后兼容）
export const useSaveCroppedImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, characterId, imageData }) => 
      saveCroppedImage(projectId, characterId, imageData),
    onSuccess: (_, variables) => {
      // 保存成功后刷新角色列表
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 批量保存裁剪后的图片
export const useSaveCroppedImages = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, characterId, imagesData }) => 
      saveCroppedImages(projectId, characterId, imagesData),
    onSuccess: (_, variables) => {
      // 保存成功后刷新角色列表
      queryClient.invalidateQueries({ queryKey: ['characters', variables.projectId] });
    },
  });
};

// 批量保存场景裁剪后的图片
export const useSaveSceneCroppedImages = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, sceneId, imagesData }) => 
      saveSceneCroppedImages(projectId, sceneId, imagesData),
    onSuccess: (_, variables) => {
      // 保存成功后刷新场景列表
      queryClient.invalidateQueries({ queryKey: ['scenes', variables.projectId] });
    },
  });
};

