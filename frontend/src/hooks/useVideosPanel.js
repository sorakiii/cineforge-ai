/**
 * useVideosPanel Hook
 * 视频管理面板的状态和操作逻辑
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useCallback } from 'react';
import {
  getAllSegmentsVideoData,
  getPendingVideoTasks,
  submitVideoTask,
  getVideoTaskStatus,
  cancelVideoTask,
  updateFrameVideoConfig
} from '@/api/videosPanel';

/**
 * 获取所有分镜的视频数据
 * @param {string} projectId - 项目ID
 */
export function useAllSegmentsVideoData(projectId) {
  return useQuery({
    queryKey: ['allSegmentsVideoData', projectId],
    queryFn: () => getAllSegmentsVideoData(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000, // 30秒内不重新请求
  });
}

/**
 * 获取项目进行中的视频任务
 * @param {string} projectId - 项目ID
 * @param {boolean} enabled - 是否启用
 */
export function usePendingVideoTasks(projectId, enabled = true) {
  return useQuery({
    queryKey: ['pendingVideoTasks', projectId],
    queryFn: () => getPendingVideoTasks(projectId),
    enabled: !!projectId && enabled,
    staleTime: 5 * 1000, // 5秒内不重新请求
    refetchInterval: 10 * 1000, // 每10秒自动刷新
  });
}

/**
 * 提交视频生成任务 mutation
 */
export function useSubmitVideoTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => submitVideoTask(data),
    onSuccess: (data, variables) => {
      // 刷新进行中任务
      queryClient.invalidateQueries({
        queryKey: ['pendingVideoTasks', variables.context?.projectId]
      });
    }
  });
}

/**
 * 取消视频生成任务 mutation
 */
export function useCancelVideoTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, projectId }) => cancelVideoTask(taskId),
    onSuccess: (data, variables) => {
      // 刷新进行中任务
      queryClient.invalidateQueries({
        queryKey: ['pendingVideoTasks', variables.projectId]
      });
    }
  });
}

/**
 * 更新定帧视频配置 mutation（frame 级别）
 */
export function useUpdateFrameVideoConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, frameId, config }) =>
      updateFrameVideoConfig(projectId, segmentId, shotId, frameId, config),
    onSuccess: (data, variables) => {
      // 刷新视频数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsVideoData', variables.projectId]
      });
    }
  });
}

/**
 * 视频任务轮询 Hook
 * 监控多个任务的状态，当任务完成时触发回调
 * @param {Array<string>} taskIds - 任务ID列表
 * @param {Object} options - 选项
 * @param {Function} options.onTaskComplete - 任务完成回调
 * @param {Function} options.onTaskFailed - 任务失败回调
 * @param {number} options.interval - 轮询间隔（毫秒），默认 10000
 */
export function useVideoTaskPolling(taskIds, options = {}) {
  const {
    onTaskComplete,
    onTaskFailed,
    interval = 10000
  } = options;

  const [taskStatuses, setTaskStatuses] = useState({});
  const [isPolling, setIsPolling] = useState(false);
  const queryClient = useQueryClient();

  // 获取单个任务状态
  const fetchTaskStatus = useCallback(async (taskId) => {
    try {
      const status = await getVideoTaskStatus(taskId);
      return status;
    } catch (error) {
      console.error(`获取任务 ${taskId} 状态失败:`, error);
      return null;
    }
  }, []);

  // 轮询逻辑
  useEffect(() => {
    if (!taskIds || taskIds.length === 0) {
      setIsPolling(false);
      return;
    }

    setIsPolling(true);

    const pollTasks = async () => {
      const newStatuses = { ...taskStatuses };
      let hasActiveTask = false;

      for (const taskId of taskIds) {
        const status = await fetchTaskStatus(taskId);
        if (status) {
          newStatuses[taskId] = status;

          // 检查任务状态变化
          const prevStatus = taskStatuses[taskId];
          
          if (status.status === 'completed' && prevStatus?.status !== 'completed') {
            onTaskComplete?.(taskId, status);
            // 刷新视频数据
            if (status.context?.projectId) {
              queryClient.invalidateQueries({
                queryKey: ['allSegmentsVideoData', status.context.projectId]
              });
              queryClient.invalidateQueries({
                queryKey: ['pendingVideoTasks', status.context.projectId]
              });
            }
          } else if (status.status === 'failed' && prevStatus?.status !== 'failed') {
            onTaskFailed?.(taskId, status);
          }

          // 检查是否还有活跃任务
          if (status.status === 'pending' || status.status === 'processing') {
            hasActiveTask = true;
          }
        }
      }

      setTaskStatuses(newStatuses);

      // 如果没有活跃任务，停止轮询
      if (!hasActiveTask) {
        setIsPolling(false);
      }
    };

    // 立即执行一次
    pollTasks();

    // 设置定时器
    const timer = setInterval(pollTasks, interval);

    return () => {
      clearInterval(timer);
    };
  }, [taskIds?.join(','), interval]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    taskStatuses,
    isPolling
  };
}

/**
 * 综合 Hook：管理视频面板的所有状态
 * @param {string} projectId - 项目ID
 */
export function useVideosPanelState(projectId) {
  const queryClient = useQueryClient();
  
  // 获取视频数据
  const videoDataQuery = useAllSegmentsVideoData(projectId);
  
  // 获取进行中任务
  const pendingTasksQuery = usePendingVideoTasks(projectId);
  
  // 本地维护的生成中任务 ID 列表
  const [localPendingTaskIds, setLocalPendingTaskIds] = useState([]);

  // 合并远程和本地的任务 ID
  const allPendingTaskIds = [
    ...(pendingTasksQuery.data?.map(t => t.taskId) || []),
    ...localPendingTaskIds
  ].filter((id, index, arr) => arr.indexOf(id) === index);

  // 任务完成回调
  const handleTaskComplete = useCallback((taskId, status) => {
    console.log(`视频任务完成: ${taskId}`);
    // 从本地列表移除
    setLocalPendingTaskIds(prev => prev.filter(id => id !== taskId));
    // 刷新数据
    queryClient.invalidateQueries({
      queryKey: ['allSegmentsVideoData', projectId]
    });
  }, [projectId, queryClient]);

  // 任务失败回调
  const handleTaskFailed = useCallback((taskId, status) => {
    console.error(`视频任务失败: ${taskId}`, status.error);
    // 从本地列表移除
    setLocalPendingTaskIds(prev => prev.filter(id => id !== taskId));
  }, []);

  // 轮询任务状态
  const { taskStatuses, isPolling } = useVideoTaskPolling(
    allPendingTaskIds,
    {
      onTaskComplete: handleTaskComplete,
      onTaskFailed: handleTaskFailed,
      interval: 10000
    }
  );

  // 添加新任务到本地列表
  const addPendingTask = useCallback((taskId) => {
    setLocalPendingTaskIds(prev => [...prev, taskId]);
  }, []);

  // 刷新所有数据
  const refreshAll = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: ['allSegmentsVideoData', projectId]
    });
    queryClient.invalidateQueries({
      queryKey: ['pendingVideoTasks', projectId]
    });
  }, [projectId, queryClient]);

  return {
    // 数据
    segments: videoDataQuery.data?.segments || [],
    isLoading: videoDataQuery.isLoading,
    error: videoDataQuery.error,
    
    // 任务状态
    pendingTasks: pendingTasksQuery.data || [],
    taskStatuses,
    isPolling,
    
    // 操作
    addPendingTask,
    refreshAll
  };
}

export default {
  useAllSegmentsVideoData,
  usePendingVideoTasks,
  useSubmitVideoTask,
  useCancelVideoTask,
  useUpdateFrameVideoConfig,
  useVideoTaskPolling,
  useVideosPanelState
};

