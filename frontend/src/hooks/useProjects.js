import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getProjects,
  getProject,
  createProject,
  deleteProject,
  getProjectStats,
  getStoryboardSettings,
  updateStoryboardSettings,
} from '@/api/projects';

// 获取项目列表
export const useProjects = () => {
  return useQuery({
    queryKey: ['projects'],
    queryFn: getProjects,
  });
};

// 获取项目详情
export const useProject = (id) => {
  return useQuery({
    queryKey: ['project', id],
    queryFn: () => getProject(id),
    enabled: !!id,
  });
};

// 创建项目
export const useCreateProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, description }) => createProject(name, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

// 删除项目
export const useDeleteProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

// 获取项目统计信息
export const useProjectStats = (id) => {
  return useQuery({
    queryKey: ['projectStats', id],
    queryFn: () => getProjectStats(id),
    enabled: !!id,
  });
};

// 获取分镜配置
export const useStoryboardSettings = (projectId) => {
  return useQuery({
    queryKey: ['storyboardSettings', projectId],
    queryFn: () => getStoryboardSettings(projectId),
    enabled: !!projectId,
  });
};

// 更新分镜配置
export const useUpdateStoryboardSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, settings }) => updateStoryboardSettings(projectId, settings),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['storyboardSettings', projectId] });
    },
  });
};

