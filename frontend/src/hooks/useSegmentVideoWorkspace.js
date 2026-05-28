/**
 * Segment 视频工作台 Hooks
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useCallback, useEffect } from 'react';
import {
  getSegmentShotImages,
  getSegmentShotVideos,
  updateShotVideoConfig,
} from '@/api/segmentVideoWorkspace';
import {
  submitVideoTask,
  getVideoTaskStatus,
  cancelVideoTask,
} from '@/api/videoWorkspace';

/**
 * 获取 Segment 所有 shot 的图片列表
 */
export const useSegmentShotImages = (projectId, segmentId) => {
  return useQuery({
    queryKey: ['segmentShotImages', projectId, segmentId],
    queryFn: () => getSegmentShotImages(projectId, segmentId),
    enabled: !!(projectId && segmentId),
  });
};

/**
 * 获取 Segment 所有 shot 的视频列表
 */
export const useSegmentShotVideos = (projectId, segmentId) => {
  return useQuery({
    queryKey: ['segmentShotVideos', projectId, segmentId],
    queryFn: () => getSegmentShotVideos(projectId, segmentId),
    enabled: !!(projectId && segmentId),
  });
};

/**
 * 更新 shot 的视频生成配置
 */
export const useUpdateShotVideoConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, config }) =>
      updateShotVideoConfig(projectId, segmentId, shotId, config),
    onSuccess: (_, variables) => {
      // 使相关查询失效，触发重新获取
      queryClient.invalidateQueries({
        queryKey: ['segmentFrameData', variables.projectId, variables.segmentId],
      });
    },
  });
};

/**
 * 提交视频生成任务（复用 videoWorkspace 的 API）
 */
export const useSubmitSegmentVideoTask = () => {
  return useMutation({
    mutationFn: submitVideoTask,
  });
};

/**
 * 取消视频生成任务（复用 videoWorkspace 的 API）
 */
export const useCancelSegmentVideoTask = () => {
  return useMutation({
    mutationFn: cancelVideoTask,
  });
};

/**
 * 管理 Segment 视频生成任务
 * 提供任务提交、状态追踪、任务完成回调等功能
 */
export const useSegmentVideoTasks = (projectId, segmentId) => {
  const queryClient = useQueryClient();
  const [activeTasks, setActiveTasks] = useState(new Map()); // taskId -> { shotId, status, ... }
  const submitTask = useSubmitSegmentVideoTask();
  const cancelTask = useCancelSegmentVideoTask();

  // 从后端恢复任务状态
  const { data: shotVideosData } = useSegmentShotVideos(projectId, segmentId);

  useEffect(() => {
    if (!shotVideosData) return;

    // 从视频列表中提取进行中的任务
    const tasks = new Map();
    shotVideosData.forEach((shotData) => {
      if (shotData.videos) {
        shotData.videos.forEach((video) => {
          // 如果是任务（isTask 为 true）且状态为进行中
          if (
            video.isTask &&
            video.taskId &&
            (video.status === 'pending' || video.status === 'processing' || video.status === 'polling')
          ) {
            tasks.set(video.taskId, {
              taskId: video.taskId,
              shotId: shotData.shotId,
              status: video.status,
              prompt: video.prompt,
              provider: video.provider,
              createdAt: video.createdAt,
              updatedAt: video.updatedAt,
            });
          }
        });
      }
    });

    // 合并到现有任务中（保留本地可能新增的任务）
    setActiveTasks((prev) => {
      const newMap = new Map(prev);
      tasks.forEach((task, taskId) => {
        // 如果本地没有这个任务，或者本地任务状态不是进行中，则使用后端数据
        if (
          !newMap.has(taskId) ||
          (newMap.get(taskId).status !== 'pending' &&
            newMap.get(taskId).status !== 'processing' &&
            newMap.get(taskId).status !== 'polling')
        ) {
          newMap.set(taskId, task);
        }
      });
      return newMap;
    });
  }, [shotVideosData]);

  /**
   * 提交新的视频生成任务
   */
  const submit = useCallback(
    async (params) => {
      const { shotId, prompt, sourceImage, provider = 'sora2', options = {} } = params;

      try {
        const result = await submitTask.mutateAsync({
          provider,
          mode: sourceImage ? 'image-to-video' : 'text-to-video',
          prompt,
          sourceImage,
          options,
          context: {
            projectId,
            segmentId,
            shotId,
            source: 'segment-video',
          },
        });

        const taskId = result.taskId;

        // 添加到活跃任务列表
        setActiveTasks((prev) => {
          const newMap = new Map(prev);
          newMap.set(taskId, {
            taskId,
            shotId,
            status: 'pending',
            prompt,
            provider,
            createdAt: new Date().toISOString(),
          });
          return newMap;
        });

        // 刷新视频列表以显示新任务
        queryClient.invalidateQueries({ queryKey: ['segmentShotVideos', projectId, segmentId] });

        return { taskId, status: 'pending' };
      } catch (error) {
        throw error;
      }
    },
    [projectId, segmentId, submitTask, queryClient]
  );

  /**
   * 取消任务
   */
  const cancel = useCallback(
    async (taskId) => {
      try {
        await cancelTask.mutateAsync(taskId);

        // 更新任务状态
        setActiveTasks((prev) => {
          const newMap = new Map(prev);
          if (newMap.has(taskId)) {
            newMap.set(taskId, {
              ...newMap.get(taskId),
              status: 'cancelled',
            });
          }
          return newMap;
        });

        // 刷新视频列表
        queryClient.invalidateQueries({ queryKey: ['segmentShotVideos', projectId, segmentId] });
      } catch (error) {
        throw error;
      }
    },
    [cancelTask, queryClient, projectId, segmentId]
  );

  /**
   * 更新任务状态
   */
  const updateTaskStatus = useCallback(
    (taskId, status, result = null) => {
      setActiveTasks((prev) => {
        const newMap = new Map(prev);
        if (newMap.has(taskId)) {
          newMap.set(taskId, {
            ...newMap.get(taskId),
            status,
            result,
          });
        }
        return newMap;
      });

      // 如果任务完成或失败，刷新视频列表
      if (status === 'completed' || status === 'failed' || status === 'cancelled') {
        queryClient.invalidateQueries({ queryKey: ['segmentShotVideos', projectId, segmentId] });
      }
    },
    [queryClient, projectId, segmentId]
  );

  /**
   * 移除已完成/已取消的任务
   */
  const removeTask = useCallback((taskId) => {
    setActiveTasks((prev) => {
      const newMap = new Map(prev);
      newMap.delete(taskId);
      return newMap;
    });
  }, []);

  /**
   * 清除所有已完成的任务
   */
  const clearCompletedTasks = useCallback(() => {
    setActiveTasks((prev) => {
      const newMap = new Map();
      prev.forEach((task, taskId) => {
        if (task.status !== 'completed' && task.status !== 'failed' && task.status !== 'cancelled') {
          newMap.set(taskId, task);
        }
      });
      return newMap;
    });
  }, []);

  /**
   * 获取指定 shot 的活跃任务
   */
  const getShotTasks = useCallback(
    (shotId) => {
      const tasks = [];
      activeTasks.forEach((task, taskId) => {
        if (task.shotId === shotId) {
          tasks.push({ ...task, taskId });
        }
      });
      return tasks;
    },
    [activeTasks]
  );

  /**
   * 检查指定 shot 是否有正在进行的任务
   */
  const hasActiveTask = useCallback(
    (shotId) => {
      for (const [, task] of activeTasks) {
        if (
          task.shotId === shotId &&
          (task.status === 'pending' || task.status === 'processing' || task.status === 'polling')
        ) {
          return true;
        }
      }
      return false;
    },
    [activeTasks]
  );

  return {
    activeTasks: Array.from(activeTasks.values()),
    activeTasksMap: activeTasks,
    submit,
    cancel,
    updateTaskStatus,
    removeTask,
    clearCompletedTasks,
    getShotTasks,
    hasActiveTask,
    isSubmitting: submitTask.isPending,
  };
};

/**
 * 批量轮询多个任务状态
 */
export const useSegmentMultiTaskPoller = (taskIds, onStatusChange) => {
  useEffect(() => {
    if (!taskIds || taskIds.length === 0) return;

    let cancelled = false;
    const timeoutIds = new Map();

    const pollTask = async (taskId) => {
      if (cancelled) return;

      try {
        const result = await getVideoTaskStatus(taskId);

        if (cancelled) return;

        if (onStatusChange) {
          onStatusChange(taskId, result);
        }

        // 如果任务还在进行中，继续轮询
        if (result.status === 'pending' || result.status === 'processing' || result.status === 'polling') {
          const timeoutId = setTimeout(() => pollTask(taskId), 5000);
          timeoutIds.set(taskId, timeoutId);
        } else {
          timeoutIds.delete(taskId);
        }
      } catch (error) {
        console.error(`轮询任务 ${taskId} 状态失败:`, error);
        if (!cancelled) {
          const timeoutId = setTimeout(() => pollTask(taskId), 10000);
          timeoutIds.set(taskId, timeoutId);
        }
      }
    };

    // 开始轮询所有任务
    taskIds.forEach((taskId) => pollTask(taskId));

    return () => {
      cancelled = true;
      timeoutIds.forEach((timeoutId) => clearTimeout(timeoutId));
      timeoutIds.clear();
    };
  }, [taskIds.join(','), onStatusChange]);
};

