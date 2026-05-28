/**
 * useFramesPanel Hook
 * 定帧管理面板的状态和操作逻辑
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getAllSegmentsFrameData,
  saveCroppedImages,
  deleteCroppedImage,
  updateSelectedFrames,
  saveExtendedImage
} from '@/api/segmentFrames';

/**
 * 获取所有分镜的定帧数据
 * @param {string} projectId - 项目ID
 */
export function useAllSegmentsFrameData(projectId) {
  return useQuery({
    queryKey: ['allSegmentsFrameData', projectId],
    queryFn: () => getAllSegmentsFrameData(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000, // 30秒内不重新请求
  });
}

/**
 * 保存裁剪图片 mutation
 */
export function useSaveCroppedImages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, images }) =>
      saveCroppedImages(projectId, segmentId, shotId, images),
    onSuccess: (data, variables) => {
      // 刷新定帧数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsFrameData', variables.projectId]
      });
    }
  });
}

/**
 * 删除裁剪图片 mutation
 */
export function useDeleteCroppedImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, cropId }) =>
      deleteCroppedImage(projectId, segmentId, shotId, cropId),
    onSuccess: (data, variables) => {
      // 刷新定帧数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsFrameData', variables.projectId]
      });
    }
  });
}

/**
 * 更新选中的定帧 mutation（多选）
 */
export function useUpdateSelectedFrames() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, selectedFrames }) =>
      updateSelectedFrames(projectId, segmentId, shotId, selectedFrames),
    onSuccess: (data, variables) => {
      // 刷新定帧数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsFrameData', variables.projectId]
      });
      // 同时刷新视频面板数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsVideoData', variables.projectId]
      });
    }
  });
}

/**
 * 保存延展图 mutation
 */
export function useSaveExtendedImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, segmentId, shotId, image }) =>
      saveExtendedImage(projectId, segmentId, shotId, image),
    onSuccess: (data, variables) => {
      // 刷新定帧数据
      queryClient.invalidateQueries({
        queryKey: ['allSegmentsFrameData', variables.projectId]
      });
    }
  });
}

export default {
  useAllSegmentsFrameData,
  useSaveCroppedImages,
  useDeleteCroppedImage,
  useUpdateSelectedFrames,
  useSaveExtendedImage
};

