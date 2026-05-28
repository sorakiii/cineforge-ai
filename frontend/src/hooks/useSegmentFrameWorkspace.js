/**
 * Segment 定帧工作台 Hooks
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getSegmentFrameData,
  updateShotConfig,
  enhanceShotPrompt,
  generateShotImage,
  getImageTaskStatus
} from '@/api/segmentFrames';

/**
 * 获取 Segment 定帧数据
 */
export const useSegmentFrameData = (projectId, segmentId) => {
  return useQuery({
    queryKey: ['segmentFrameData', projectId, segmentId],
    queryFn: () => getSegmentFrameData(projectId, segmentId),
    enabled: !!(projectId && segmentId),
  });
};

/**
 * 更新 Shot 配置
 */
export const useUpdateShotConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, config }) => 
      updateShotConfig(projectId, segmentId, shotId, config),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['segmentFrameData', variables.projectId, variables.segmentId] 
      });
    },
  });
};

/**
 * AI 增强提示词
 */
export const useEnhanceShotPrompt = () => {
  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, currentPrompt }) => 
      enhanceShotPrompt(projectId, segmentId, shotId, currentPrompt),
  });
};

/**
 * 生成图片
 */
export const useGenerateShotImage = () => {
  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, ...data }) => 
      generateShotImage(projectId, segmentId, shotId, data),
  });
};

/**
 * 查询任务状态
 */
export const useSegmentTaskStatus = (taskId, enabled = true, projectId = null, segmentId = null) => {
  const queryClient = useQueryClient();
  
  return useQuery({
    queryKey: ['segmentTaskStatus', taskId],
    queryFn: () => getImageTaskStatus(taskId),
    enabled: enabled && !!taskId,
    refetchInterval: (query) => {
      const data = query.state?.data;
      // 如果数据还未加载，继续轮询
      if (!data) {
        return 2000;
      }
      // 如果任务还在进行中，每2秒轮询一次
      if (data.status === 'pending' || data.status === 'processing') {
        return 2000;
      }
      // 任务完成或失败后停止轮询，并刷新数据
      if (data.status === 'completed' && projectId && segmentId) {
        // 延迟一下再刷新，确保后端文件已保存
        setTimeout(() => {
          queryClient.invalidateQueries({ 
            queryKey: ['segmentFrameData', projectId, segmentId] 
          });
        }, 500);
      }
      return false;
    },
  });
};

