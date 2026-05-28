import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getStoryboards, createStoryboard, updateStoryboard, deleteStoryboard, generateStoryboards, generateFrames, addFrames } from '@/api/projects';
import { createFrame, getFrame, generatePrompt, generateImage, generateVideo, getVideoTaskStatus } from '@/api/generation';

// 获取分镜列表
export const useStoryboards = (projectId) => {
  return useQuery({
    queryKey: ['storyboards', projectId],
    queryFn: () => getStoryboards(projectId),
    enabled: !!projectId,
  });
};

// 创建分镜
export const useCreateStoryboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...data }) => createStoryboard(projectId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', variables.projectId] });
    },
  });
};

// 更新分镜
export const useUpdateStoryboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storyboardId, projectId, ...data }) => updateStoryboard(storyboardId, projectId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', variables.projectId] });
    },
  });
};

// 删除分镜
export const useDeleteStoryboard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storyboardId, projectId }) => deleteStoryboard(storyboardId, projectId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', variables.projectId] });
    },
  });
};

// 生成分镜列表
export const useGenerateStoryboards = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId) => generateStoryboards(projectId),
    onSuccess: (_, projectId) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectStats', projectId] });
    },
  });
};

// 创建定帧
export const useCreateFrame = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createFrame,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', variables.projectId] });
    },
  });
};

// 获取定帧详情
export const useFrame = (frameId, projectId, storyboardId) => {
  return useQuery({
    queryKey: ['frame', frameId, projectId, storyboardId],
    queryFn: () => getFrame(frameId, projectId, storyboardId),
    enabled: !!(frameId && projectId && storyboardId),
  });
};

// 生成提示词
export const useGeneratePrompt = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ frameId, ...data }) => generatePrompt(frameId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['frame', variables.frameId] });
    },
  });
};

// 生成图片
export const useGenerateImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ frameId, ...data }) => generateImage(frameId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['frame', variables.frameId] });
    },
  });
};

// 生成视频
export const useGenerateVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ frameId, ...data }) => generateVideo(frameId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['frame', variables.frameId] });
    },
  });
};

// 生成定帧列表（从剧本导入）
export const useGenerateFrames = () => {
  return useMutation({
    mutationFn: ({ projectId, storyboardId }) => generateFrames(projectId, storyboardId),
  });
};

// 批量添加定帧
export const useAddFrames = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, storyboardId, frames }) => addFrames(projectId, storyboardId, frames),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['storyboards', variables.projectId] });
    },
  });
};

