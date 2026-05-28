/**
 * useSegments Hook
 * 管理场次(segments)的状态和操作逻辑
 * 支持自动加载和自动保存（debounce）
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { SegmentStatus, SegmentType, createEmptyShot } from '@/types/script';
import { 
  generateShotList, 
  batchGeneratePrompts, 
  regenerateSinglePrompt 
} from '@/api/segments';
import {
  getScriptStructure,
  saveScriptStructure
} from '@/api/scriptAnalysis';

/**
 * 场次管理 Hook
 * @param {string} projectId - 项目ID，用于加载和保存数据
 * @returns {Object} 场次状态和操作方法
 */
export function useSegments(projectId) {
  // 场次管理相关状态
  const [segments, setSegments] = useState([]);
  const [selectedSegmentId, setSelectedSegmentId] = useState(null);
  const [activeTab, setActiveTab] = useState('topology');
  const [isLoading, setIsLoading] = useState(false);

  // 用于控制自动保存的 ref
  const isLoadedRef = useRef(false);  // 标记是否已完成初始加载
  const saveTimeoutRef = useRef(null); // debounce 计时器

  // 获取当前选中的场次
  const currentSegment = segments.find(s => s.id === selectedSegmentId);

  /**
   * 从服务器加载已保存的数据
   */
  const loadSegments = useCallback(async () => {
    if (!projectId) return;
    
    setIsLoading(true);
    try {
      const data = await getScriptStructure(projectId);
      if (data && data.segments && data.segments.length > 0) {
        setSegments(data.segments);
        // 自动选中第一个
        setSelectedSegmentId(data.segments[0].id);
      }
    } catch (error) {
      console.error('加载剧本结构失败:', error);
      // 静默失败，不弹出错误提示
    } finally {
      setIsLoading(false);
      // 标记已完成初始加载
      isLoadedRef.current = true;
    }
  }, [projectId]);

  /**
   * 自动保存（内部方法）
   */
  const autoSave = useCallback(async (segmentsToSave) => {
    if (!projectId || segmentsToSave.length === 0) return;
    
    try {
      await saveScriptStructure(projectId, { segments: segmentsToSave });
      // 静默保存成功，不弹出提示
    } catch (error) {
      console.error('自动保存失败:', error);
      // 静默失败，避免打扰用户
    }
  }, [projectId]);

  /**
   * 监听 segments 变化，自动保存（debounce 1秒）
   */
  useEffect(() => {
    // 如果还没完成初始加载，不触发保存
    if (!isLoadedRef.current) return;
    // 如果没有 projectId，不触发保存
    if (!projectId) return;

    // 清除之前的计时器
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // 设置新的计时器，1秒后保存
    saveTimeoutRef.current = setTimeout(() => {
      autoSave(segments);
    }, 1000);

    // 清理函数
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [segments, projectId, autoSave]);

  /**
   * 组件挂载时加载数据
   */
  useEffect(() => {
    if (projectId) {
      loadSegments();
    }
    
    // 组件卸载时清理
    return () => {
      isLoadedRef.current = false;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [projectId, loadSegments]);

  /**
   * 初始化场次列表（从剧本解析结果）
   * @param {Array} rawSegments - 原始场次数据
   */
  const initializeSegments = useCallback((rawSegments) => {
    if (!rawSegments || rawSegments.length === 0) {
      toast.error('未检测到有效的场次段落，请检查剧本格式');
      return;
    }
    
    // 转换为带状态的 segments
    const newSegments = rawSegments
      .filter(s => s.type === SegmentType.SCENE || s.type === 'SCENE')
      .map((seg, idx) => ({
        id: `seg-${idx}-${Date.now()}`,
        title: seg.title,
        rawContent: seg.content,
        status: SegmentStatus.PENDING,
        type: SegmentType.SCENE,
        sceneMap: null,
        shots: null
      }));
    
    setSegments(newSegments);
    
    // 自动选中第一个
    if (newSegments.length > 0) {
      setSelectedSegmentId(newSegments[0].id);
    }
    
    toast.success(`成功解析出 ${newSegments.length} 个场次`);
  }, []);

  /**
   * 清空场次列表
   */
  const clearSegments = useCallback(() => {
    setSegments([]);
    setSelectedSegmentId(null);
  }, []);

  /**
   * Step 1: 生成分镜列表
   * @param {string} segmentId - 场次ID
   */
  const handleGenerateSegment = useCallback(async (segmentId) => {
    const segment = segments.find(s => s.id === segmentId);
    if (!segment) return;

    setSegments(prev => prev.map(s => 
      s.id === segmentId ? { ...s, status: SegmentStatus.GENERATING_SHOTS } : s
    ));

    try {
      // 传入 projectId 和 segmentId，后端会直接更新 segments.json
      await generateShotList(projectId, segmentId, segment.title, segment.rawContent);
      
      // 重新加载数据，确保与后端同步
      await loadSegments();
      
      setActiveTab('topology');

    } catch (error) {
      console.error("Shot generation failed", error);
      toast.error("分镜生成失败，请重试。");
      setSegments(prev => prev.map(s => 
        s.id === segmentId ? { ...s, status: SegmentStatus.ERROR } : s
      ));
    }
  }, [segments, projectId, loadSegments]);

  /**
   * Step 2: 批量生成提示词
   * @param {string} segmentId - 场次ID
   */
  const handleBatchGeneratePrompts = useCallback(async (segmentId) => {
    const segment = segments.find(s => s.id === segmentId);
    if (!segment || !segment.shots || !segment.sceneMap) return;

    setSegments(prev => prev.map(s => 
      s.id === segmentId ? { ...s, status: SegmentStatus.GENERATING_PROMPTS } : s
    ));

    try {
      const updatedShots = await batchGeneratePrompts(segment.shots, segment.sceneMap);
      
      setSegments(prev => prev.map(s => 
        s.id === segmentId 
          ? { 
              ...s, 
              status: SegmentStatus.COMPLETED, 
              shots: updatedShots 
            } 
          : s
      ));
      
      setActiveTab('rendering');

    } catch (error) {
      console.error("Prompt generation failed", error);
      toast.error("提示词生成失败，请重试。");
      setSegments(prev => prev.map(s => 
        s.id === segmentId ? { ...s, status: SegmentStatus.DRAFTING_SHOTS } : s
      ));
    }
  }, [segments]);

  /**
   * 重新生成单个提示词
   * @param {Object} shot - 分镜对象
   * @param {number} shotIndex - 分镜索引
   */
  const handleRegeneratePrompt = useCallback(async (shot, shotIndex) => {
    if (!currentSegment || !currentSegment.sceneMap) return;
    
    const newPromptData = await regenerateSinglePrompt(shot, currentSegment.sceneMap);
    const updatedShot = { ...shot, renderPrompt: newPromptData };
    
    const newShots = [...currentSegment.shots];
    newShots[shotIndex] = updatedShot;
    
    setSegments(prev => prev.map(s => 
      s.id === currentSegment.id ? { ...s, shots: newShots } : s
    ));
  }, [currentSegment]);

  /**
   * 更新分镜
   * @param {number} index - 分镜索引
   * @param {Object} updatedShot - 更新后的分镜
   */
  const handleUpdateShot = useCallback((index, updatedShot) => {
    if (!currentSegment?.shots) return;
    const newShots = [...currentSegment.shots];
    newShots[index] = updatedShot;
    setSegments(prev => prev.map(s => 
      s.id === currentSegment.id ? { ...s, shots: newShots } : s
    ));
  }, [currentSegment]);

  /**
   * 删除分镜
   * @param {number} index - 分镜索引
   */
  const handleDeleteShot = useCallback((index) => {
    if (!currentSegment?.shots) return;
    if (confirm("确认删除此镜头？")) {
      const newShots = currentSegment.shots.filter((_, i) => i !== index);
      setSegments(prev => prev.map(s => 
        s.id === currentSegment.id ? { ...s, shots: newShots } : s
      ));
    }
  }, [currentSegment]);

  /**
   * 排序分镜
   * @param {number} fromIdx - 起始索引
   * @param {number} toIdx - 目标索引
   */
  const handleReorderShots = useCallback((fromIdx, toIdx) => {
    if (!currentSegment?.shots || fromIdx === toIdx) return;
    const newShots = [...currentSegment.shots];
    const [movedItem] = newShots.splice(fromIdx, 1);
    newShots.splice(toIdx, 0, movedItem);
    setSegments(prev => prev.map(s => 
      s.id === currentSegment.id ? { ...s, shots: newShots } : s
    ));
  }, [currentSegment]);

  /**
   * 新增分镜
   */
  const handleAddShot = useCallback(() => {
    if (!currentSegment?.shots) return;
    const newShot = createEmptyShot(String(currentSegment.shots.length + 1));
    setSegments(prev => prev.map(s => 
      s.id === currentSegment.id ? { ...s, shots: [...s.shots, newShot] } : s
    ));
  }, [currentSegment]);

  /**
   * 更新场景拓扑
   * @param {Object} updatedSceneMap - 更新后的场景拓扑
   */
  const handleUpdateSceneMap = useCallback((updatedSceneMap) => {
    if (!currentSegment) return;
    setSegments(prev => prev.map(s => 
      s.id === currentSegment.id ? { ...s, sceneMap: updatedSceneMap } : s
    ));
  }, [currentSegment]);

  return {
    // 状态
    segments,
    selectedSegmentId,
    currentSegment,
    activeTab,
    isLoading,
    
    // 状态设置器
    setSelectedSegmentId,
    setActiveTab,
    
    // 场次初始化和清空
    initializeSegments,
    clearSegments,
    
    // 加载方法（用于手动刷新）
    loadSegments,
    
    // 操作方法
    handleGenerateSegment,
    handleBatchGeneratePrompts,
    handleRegeneratePrompt,
    handleUpdateShot,
    handleDeleteShot,
    handleReorderShots,
    handleAddShot,
    handleUpdateSceneMap
  };
}

export default useSegments;
