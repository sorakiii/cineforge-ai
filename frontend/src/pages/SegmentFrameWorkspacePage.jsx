/**
 * Segment 定帧工作台页面
 * 基于 segments.json 中的 shots 数据进行定帧图片生成
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  useSegmentFrameData,
  useUpdateShotConfig,
  useEnhanceShotPrompt,
  useGenerateShotImage,
  useSegmentTaskStatus,
} from '@/hooks/useSegmentFrameWorkspace';
import { useCharacters, useScenes, useImageProviders } from '@/hooks/useAssets';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import AssetWarningDialog from '@/components/common/AssetWarningDialog';
import { Loader2, ArrowLeft, Sparkles, Image as ImageIcon, Zap, CheckCircle2, XCircle, Save, MousePointer2, Check, User, ChevronDown, ChevronRight } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { motion } from 'framer-motion';
import { useToast } from '@/components/ui/use-toast';
import { getAssetUrl } from '@/lib/config';
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';

const SegmentFrameWorkspacePage = () => {
  const { id: projectId, segmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // 获取定帧数据
  const { data: frameData, isLoading, error } = useSegmentFrameData(projectId, segmentId);
  const updateShotConfig = useUpdateShotConfig();
  const enhancePrompt = useEnhanceShotPrompt();
  const generateImage = useGenerateShotImage();
  
  // 批量生成状态
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  
  // 获取角色、场景、生图接口列表
  const { data: characters = [], isLoading: isLoadingCharacters } = useCharacters(projectId);
  const { data: scenes = [], isLoading: isLoadingScenes } = useScenes(projectId);
  const { data: providers = [] } = useImageProviders();

  // 资产缺失提示对话框状态
  const [showAssetWarning, setShowAssetWarning] = useState(false);
  const assetWarningShown = useRef(false);

  // 获取定帧列表
  const frames = frameData?.frames || [];
  const title = frameData?.title || '';

  // 获取角色的三视图URL
  const getCharacterTurnaroundUrl = useCallback((characterId) => {
    const char = characters.find(c => c.id === characterId);
    const turnaround = char?.images?.find(img => img.type === 'turnaround');
    return turnaround?.url || null;
  }, [characters]);

  // 获取角色的预览图URL（优先front，其次turnaround）
  const getCharacterPreviewUrl = useCallback((char) => {
    if (!char?.images?.length) return null;
    const front = char.images.find(img => img.type === 'front');
    if (front?.url) return front.url;
    const turnaround = char.images.find(img => img.type === 'turnaround');
    return turnaround?.url || null;
  }, []);

  // 每个定帧的配置状态（包含提示词）
  const [frameConfigs, setFrameConfigs] = useState({});
  // 每个定帧的生成任务ID
  const [frameTasks, setFrameTasks] = useState({});
  // 防抖定时器引用
  const debounceTimers = useRef({});
  // 标记是否已初始化
  const [initialized, setInitialized] = useState(false);
  // 选择定帧模式状态（记录哪个 shot 正在选择模式）
  const [selectingFrameId, setSelectingFrameId] = useState(null);
  // 管理每个 shot 的结构化提示词块展开状态
  const [expandedBlocks, setExpandedBlocks] = useState({});

  // 切换结构化提示词块展开状态
  const toggleBlock = (frameId) => {
    setExpandedBlocks(prev => ({
      ...prev,
      [frameId]: !prev[frameId]
    }));
  };

  // 判断是否有结构化提示词块
  const hasStructuredBlocks = (frame) => {
    return !!(frame.renderPrompt?.styleBlock || 
             frame.renderPrompt?.perspectiveBlock || 
             frame.renderPrompt?.objectsBlock || 
             frame.renderPrompt?.charactersBlock || 
             frame.renderPrompt?.spatialRelationBlock);
  };

  // 初始化配置（从 frame.imageGenConfig 或默认值）
  useEffect(() => {
    if (frames.length > 0 && !initialized) {
      const initialConfigs = {};
      frames.forEach((frame) => {
        const saved = frame.imageGenConfig || {};
        // 默认选中最新生成的图片（数组第一个）
        const defaultSelectedImage = frame.images?.[0]?.url || null;
        initialConfigs[frame.id] = {
          prompt: saved.prompt ?? frame.description ?? '',
          characterIds: saved.characterIds ?? [],  // 角色ID数组，最多2个
          sceneId: saved.sceneId ?? null,
          sceneImageUrl: saved.sceneImageUrl ?? null,
          provider: saved.provider ?? 'seedream-4-5',
          selectedImage: saved.selectedImage ?? defaultSelectedImage,  // 选中的定帧图片
        };
      });
      setFrameConfigs(initialConfigs);
      setInitialized(true);
    }
  }, [frames, initialized]);

  // 当 frames 发生变化时（比如从后端重新获取），更新新添加的 frame 的配置
  useEffect(() => {
    if (initialized && frames.length > 0) {
      setFrameConfigs((prev) => {
        const newConfigs = { ...prev };
        frames.forEach((frame) => {
          if (!newConfigs[frame.id]) {
            const saved = frame.imageGenConfig || {};
            // 默认选中最新生成的图片（数组第一个）
            const defaultSelectedImage = frame.images?.[0]?.url || null;
            newConfigs[frame.id] = {
              prompt: saved.prompt ?? frame.description ?? '',
              characterIds: saved.characterIds ?? [],  // 角色ID数组，最多2个
              sceneId: saved.sceneId ?? null,
              sceneImageUrl: saved.sceneImageUrl ?? null,
              provider: saved.provider ?? 'seedream-4-5',
              selectedImage: saved.selectedImage ?? defaultSelectedImage,  // 选中的定帧图片
            };
          }
        });
        return newConfigs;
      });
    }
  }, [frames, initialized]);

  // 防抖保存配置
  const debouncedSaveConfig = useCallback((shotId, config) => {
    // 清除之前的定时器
    if (debounceTimers.current[shotId]) {
      clearTimeout(debounceTimers.current[shotId]);
    }
    
    // 设置新的定时器
    debounceTimers.current[shotId] = setTimeout(async () => {
      try {
        // 如果 prompt 为空，不保存配置（避免覆盖原始数据）
        if (!config.prompt || config.prompt.trim() === '') {
          console.log(`[SegmentFrameWorkspace] prompt 为空，跳过保存: ${shotId}`);
          return;
        }
        
        await updateShotConfig.mutateAsync({
          projectId,
          segmentId,
          shotId,
          config,
        });
        console.log(`[SegmentFrameWorkspace] 配置已自动保存: ${shotId}`);
      } catch (err) {
        console.error(`[SegmentFrameWorkspace] 配置保存失败:`, err);
        toast({
          title: '配置保存失败',
          description: err.message,
          variant: 'destructive',
        });
      }
    }, 1500);
  }, [projectId, segmentId, updateShotConfig, toast]);

  // 清理定时器
  useEffect(() => {
    return () => {
      Object.values(debounceTimers.current).forEach(clearTimeout);
    };
  }, []);

  // 检测角色库和场景库是否为空，弹出提示
  useEffect(() => {
    // 确保数据已加载完成，且只提示一次
    if (!isLoadingCharacters && !isLoadingScenes && !assetWarningShown.current) {
      if (characters.length === 0 && scenes.length === 0) {
        setShowAssetWarning(true);
        assetWarningShown.current = true;
      }
    }
  }, [characters, scenes, isLoadingCharacters, isLoadingScenes]);

  // 更新配置并触发防抖保存
  const updateConfig = useCallback((shotId, updates) => {
    setFrameConfigs((prev) => {
      const newConfig = {
        ...prev[shotId],
        ...updates,
      };
      // 触发防抖保存
      debouncedSaveConfig(shotId, newConfig);
      return {
        ...prev,
        [shotId]: newConfig,
      };
    });
  }, [debouncedSaveConfig]);

  // 处理提示词编辑
  const handlePromptChange = (shotId, value) => {
    updateConfig(shotId, { prompt: value });
  };

  // 处理选择定帧图片
  const handleSelectFrame = (shotId, imageUrl) => {
    updateConfig(shotId, { selectedImage: imageUrl });
    setSelectingFrameId(null);  // 退出选择模式
    toast({
      title: '定帧已选择',
      description: '已将该图片设为定帧',
    });
  };

  // AI 增强提示词
  const handleEnhancePrompt = async (shotId) => {
    const currentPrompt = frameConfigs[shotId]?.prompt || '';
    try {
      const result = await enhancePrompt.mutateAsync({
        projectId,
        segmentId,
        shotId,
        currentPrompt,
      });
      // 更新提示词并保存
      updateConfig(shotId, { prompt: result.enhancedPrompt });
      toast({
        title: '提示词已增强',
        description: 'AI已为您生成更详细的英文提示词',
      });
    } catch (err) {
      toast({
        title: '增强失败',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  // 将图片URL转换为Base64（返回完整的data URL格式，即梦4.5需要）
  const imageUrlToBase64 = async (imageUrl) => {
    try {
      const fullUrl = getAssetUrl(imageUrl);
      const response = await fetch(fullUrl);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          // 返回完整的data URL格式（data:image/png;base64,xxx）
          let dataUrl = reader.result;
          // 确保图片格式是小写的（API要求）
          if (dataUrl.startsWith('data:image/')) {
            dataUrl = dataUrl.replace(
              /^data:image\/([^;]+);base64,/i,
              (match, format) => `data:image/${format.toLowerCase()};base64,`
            );
          }
          resolve(dataUrl);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.error('图片转换失败:', err);
      throw new Error('图片转换失败');
    }
  };

  // 生成单个定帧图片
  const handleGenerateImage = async (shotId) => {
    const config = frameConfigs[shotId];
    const prompt = config?.prompt || '';
    if (!prompt.trim()) {
      toast({
        title: '提示词为空',
        description: '请先输入或生成提示词',
        variant: 'destructive',
      });
      return;
    }

    try {
      // 立即保存配置
      await updateShotConfig.mutateAsync({
        projectId,
        segmentId,
        shotId,
        config,
      });

      // 收集参考图片（角色三视图 + 场景图）
      const referenceImages = [];
      
      // 从 characterIds 获取每个角色的三视图
      for (const charId of config.characterIds || []) {
        const turnaroundUrl = getCharacterTurnaroundUrl(charId);
        if (turnaroundUrl) {
          try {
            const base64 = await imageUrlToBase64(turnaroundUrl);
            referenceImages.push(base64);
          } catch (err) {
            console.error(`角色 ${charId} 三视图转换失败:`, err);
          }
        }
      }
      
      // 场景图
      if (config.sceneImageUrl) {
        const base64 = await imageUrlToBase64(config.sceneImageUrl);
        referenceImages.push(base64);
      }

      // 生成图片
      const result = await generateImage.mutateAsync({
        projectId,
        segmentId,
        shotId,
        prompt,
        provider: config.provider,
        referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
      });

      setFrameTasks((prev) => ({
        ...prev,
        [shotId]: result.taskId,
      }));

      toast({
        title: '生成任务已提交',
        description: '图片正在生成中，请稍候...',
      });
    } catch (err) {
      toast({
        title: '生成失败',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  // 一键生成全部定帧
  const handleBatchGenerate = async () => {
    if (frames.length === 0) {
      toast({
        title: '没有定帧',
        description: '该场次没有分镜可生成',
        variant: 'destructive',
      });
      return;
    }

    setIsBatchGenerating(true);
    try {
      const taskMap = {};
      let submittedCount = 0;

      // 遍历每个定帧，使用各自的配置生成
      for (const frame of frames) {
        const config = frameConfigs[frame.id];
        const prompt = config?.prompt || '';
        if (!prompt.trim()) {
          console.warn(`镜头 ${frame.id} 提示词为空，跳过`);
          continue;
        }

        // 先保存配置
        await updateShotConfig.mutateAsync({
          projectId,
          segmentId,
          shotId: frame.id,
          config,
        });

        // 收集参考图片（角色三视图 + 场景图）
        const referenceImages = [];
        
        // 从 characterIds 获取每个角色的三视图
        for (const charId of config.characterIds || []) {
          const turnaroundUrl = getCharacterTurnaroundUrl(charId);
          if (turnaroundUrl) {
            try {
              const base64 = await imageUrlToBase64(turnaroundUrl);
              referenceImages.push(base64);
            } catch (err) {
              console.error(`镜头 ${frame.id} 角色 ${charId} 三视图转换失败:`, err);
            }
          }
        }
        
        // 场景图
        if (config.sceneImageUrl) {
          try {
            const base64 = await imageUrlToBase64(config.sceneImageUrl);
            referenceImages.push(base64);
          } catch (err) {
            console.error(`镜头 ${frame.id} 场景图片转换失败:`, err);
          }
        }

        // 生成图片
        try {
          const result = await generateImage.mutateAsync({
            projectId,
            segmentId,
            shotId: frame.id,
            prompt,
            provider: config.provider,
            referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
          });

          taskMap[frame.id] = result.taskId;
          submittedCount++;
        } catch (err) {
          console.error(`镜头 ${frame.id} 生成失败:`, err);
          // 继续处理下一个定帧
        }
      }

      setFrameTasks((prev) => ({ ...prev, ...taskMap }));

      toast({
        title: '批量生成已提交',
        description: `已提交 ${submittedCount} 个生成任务`,
      });
    } catch (err) {
      toast({
        title: '批量生成失败',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // 图片生成状态占位卡片组件
  const GeneratingPlaceholder = ({ taskId }) => {
    const { data: taskStatus } = useSegmentTaskStatus(taskId, !!taskId, projectId, segmentId);

    if (!taskId) return null;

    // 任务完成后不显示占位卡片
    if (taskStatus?.status === 'completed') return null;

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="relative"
      >
        <div className="w-full h-48 rounded-lg border-2 border-dashed border-primary/50 bg-muted flex flex-col items-center justify-center gap-2">
          {taskStatus?.status === 'failed' ? (
            <>
              <XCircle className="h-8 w-8 text-red-500" />
              <span className="text-sm text-red-500">生成失败</span>
            </>
          ) : (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">生成中...</span>
            </>
          )}
        </div>
      </motion.div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">加载失败：{error.message}</p>
        <Button onClick={() => navigate(`/projects/${projectId}?tab=storyboards`)} className="mt-4">
          返回
        </Button>
      </div>
    );
  }

  if (!frameData || frames.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">该场次没有分镜数据</p>
        <Button onClick={() => navigate(`/projects/${projectId}?tab=storyboards`)} className="mt-4">
          返回
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 资产缺失提示对话框 */}
      <AssetWarningDialog
        open={showAssetWarning}
        onOpenChange={setShowAssetWarning}
      />

      {/* 顶部导航栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/projects/${projectId}?tab=storyboards`)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              定帧工作台 · 共 {frames.length} 个镜头
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Button onClick={handleBatchGenerate} disabled={isBatchGenerating || frames.length === 0}>
            {isBatchGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                提交中...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                一键生成全部
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 定帧列表 */}
      <div className="space-y-4">
        {frames.map((frame, index) => {
          const config = frameConfigs[frame.id] || {};
          const prompt = config.prompt || '';
          const taskId = frameTasks[frame.id];

          return (
            <motion.div
              key={frame.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle className="text-lg">
                      {frame.name} · {frame.shotSpec}
                    </CardTitle>
                    {frame.visualContent && (
                      <CardDescription className="mt-1 line-clamp-2">
                        {frame.visualContent}
                      </CardDescription>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* 参数配置区域 */}
                  <div className="space-y-3 p-4 border rounded-lg bg-muted/30">
                    {/* 三列布局：角色 | 场景 | 生图接口 */}
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-4">
                      {/* 角色选择 - 带头像的卡片式选择器，最多2个 */}
                      <div className="space-y-2 min-w-0">
                        <Label className="text-sm font-medium">
                          角色 
                          <span className="text-muted-foreground font-normal ml-1">
                            (最多2个)
                          </span>
                        </Label>
                        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                          {characters.length === 0 ? (
                            <span className="text-sm text-muted-foreground whitespace-nowrap">暂无角色</span>
                          ) : (
                            <TooltipProvider delayDuration={300}>
                              {characters.map((char) => {
                                const isSelected = (config.characterIds || []).includes(char.id);
                                const isMaxReached = (config.characterIds || []).length >= 2;
                                const isDisabled = !isSelected && isMaxReached;
                                const hasTurnaround = char.images?.some(img => img.type === 'turnaround');
                                const previewUrl = getCharacterPreviewUrl(char);
                                
                                return (
                                  <Tooltip key={char.id}>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        disabled={isDisabled}
                                        onClick={() => {
                                          const currentIds = config.characterIds || [];
                                          let newIds;
                                          if (isSelected) {
                                            newIds = currentIds.filter(id => id !== char.id);
                                          } else {
                                            newIds = [...currentIds, char.id].slice(0, 2);
                                          }
                                          updateConfig(frame.id, { characterIds: newIds });
                                        }}
                                        className={`
                                          relative flex flex-col items-center gap-1 p-1.5 rounded-lg transition-all
                                          border-2 w-[64px] flex-shrink-0
                                          ${isSelected 
                                            ? 'border-primary bg-primary/10' 
                                            : 'border-border bg-background hover:border-primary/50 hover:bg-muted/50'
                                          }
                                          ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
                                        `}
                                      >
                                        {/* 选中角标 */}
                                        {isSelected && (
                                          <div className="absolute -top-1.5 -right-1.5 bg-primary text-primary-foreground rounded-full p-0.5">
                                            <Check className="h-3 w-3" />
                                          </div>
                                        )}
                                        {/* 角色头像 */}
                                        <div className="w-10 h-10 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                                          {previewUrl ? (
                                            <img 
                                              src={getAssetUrl(previewUrl)} 
                                              alt={char.name}
                                              className="w-full h-full object-cover"
                                            />
                                          ) : (
                                            <User className="h-5 w-5 text-muted-foreground" />
                                          )}
                                        </div>
                                        {/* 角色名称 */}
                                        <span className={`text-xs font-medium truncate w-full text-center ${!hasTurnaround ? 'text-muted-foreground' : ''}`}>
                                          {char.name}
                                          {!hasTurnaround && <span className="ml-0.5 text-amber-500">⚠</span>}
                                        </span>
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom" className="max-w-[200px]">
                                      <p className="font-medium">{char.name}</p>
                                      {char.description && (
                                        <p className="text-xs opacity-80 mt-1 line-clamp-3">{char.description}</p>
                                      )}
                                      {!hasTurnaround && (
                                        <p className="text-xs text-amber-400 mt-1">暂无三视图</p>
                                      )}
                                    </TooltipContent>
                                  </Tooltip>
                                );
                              })}
                            </TooltipProvider>
                          )}
                        </div>
                      </div>

                      {/* 场景选择 - 下拉 + 图片横向列表 */}
                      <div className="space-y-2 min-w-0">
                        <Label className="text-sm font-medium">场景</Label>
                        <Select
                          value={config.sceneId || ''}
                          onValueChange={(value) => {
                            updateConfig(frame.id, {
                              sceneId: value || null,
                              sceneImageUrl: null,
                            });
                          }}
                        >
                          <SelectTrigger className="w-full max-w-[200px]">
                            <SelectValue placeholder="选择场景" />
                          </SelectTrigger>
                          <SelectContent>
                            {scenes.map((scene) => (
                              <SelectItem key={scene.id} value={scene.id}>
                                {scene.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        
                        {/* 场景图片横向列表 */}
                        {config.sceneId && (() => {
                          const selectedScene = scenes.find(s => s.id === config.sceneId);
                          const sceneImages = selectedScene?.images || [];
                          
                          if (sceneImages.length === 0) {
                            return (
                              <div className="text-sm text-muted-foreground py-1">
                                该场景暂无图片
                              </div>
                            );
                          }
                          
                          return (
                            <div className="flex gap-2 mt-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                              {sceneImages.map((img, idx) => {
                                const isSelected = config.sceneImageUrl === img.url;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      updateConfig(frame.id, {
                                        sceneImageUrl: isSelected ? null : img.url,
                                      });
                                    }}
                                    className={`
                                      relative flex flex-col items-center gap-1 p-1.5 rounded-lg transition-all
                                      border-2 w-[72px] flex-shrink-0
                                      ${isSelected 
                                        ? 'border-primary bg-primary/10' 
                                        : 'border-border bg-background hover:border-primary/50 hover:bg-muted/50'
                                      }
                                    `}
                                  >
                                    {/* 选中角标 */}
                                    {isSelected && (
                                      <div className="absolute -top-1.5 -right-1.5 bg-primary text-primary-foreground rounded-full p-0.5">
                                        <Check className="h-3 w-3" />
                                      </div>
                                    )}
                                    {/* 场景图片缩略图 */}
                                    <div className="w-14 h-10 rounded overflow-hidden bg-muted">
                                      <img 
                                        src={getAssetUrl(img.url)} 
                                        alt={img.fileName}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    {/* 图片名称 */}
                                    <span className="text-xs text-muted-foreground truncate w-full text-center">
                                      {img.type || img.fileName.replace(/\.[^.]+$/, '')}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>

                      {/* 生图接口选择 */}
                      <div className="space-y-2 w-[140px] flex-shrink-0">
                        <Label className="text-sm font-medium">生图接口</Label>
                        <Select
                          value={config.provider || 'seedream-4-5'}
                          onValueChange={(value) => {
                            updateConfig(frame.id, { provider: value });
                          }}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {providers.map((provider) => (
                              <SelectItem key={provider.id} value={provider.id}>
                                {provider.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* 参考图预览区域 */}
                    {(() => {
                      // 收集选中的角色三视图
                      const selectedCharacters = (config.characterIds || [])
                        .map(charId => characters.find(c => c.id === charId))
                        .filter(Boolean);
                      
                      const characterTurnarounds = selectedCharacters
                        .map(char => {
                          const turnaround = char.images?.find(img => img.type === 'turnaround');
                          return turnaround ? { name: char.name, url: turnaround.url, type: '三视图' } : null;
                        })
                        .filter(Boolean);
                      
                      // 选中的场景图
                      const sceneImage = config.sceneImageUrl ? {
                        name: scenes.find(s => s.id === config.sceneId)?.name || '场景',
                        url: config.sceneImageUrl,
                        type: '场景图'
                      } : null;
                      
                      const allReferenceImages = [...characterTurnarounds, sceneImage].filter(Boolean);
                      
                      if (allReferenceImages.length === 0) {
                        return null;
                      }
                      
                      return (
                        <div className="space-y-2 pt-3 border-t border-border/50">
                          <Label className="text-sm font-medium text-muted-foreground">参考图预览</Label>
                          <PhotoProvider>
                            <div className="flex gap-3 flex-wrap">
                              {allReferenceImages.map((img) => (
                                <PhotoView key={img.url} src={getAssetUrl(img.url)}>
                                  <div className="relative cursor-pointer group">
                                    <div className="w-16 h-16 rounded-lg overflow-hidden border-2 border-border bg-muted transition-all group-hover:border-primary/50 group-hover:shadow-md">
                                      <img 
                                        src={getAssetUrl(img.url)} 
                                        alt={img.name}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="absolute -bottom-1 left-0 right-0 text-center">
                                      <span className="text-[10px] bg-background/90 px-1.5 py-0.5 rounded text-muted-foreground">
                                        {img.type}
                                      </span>
                                    </div>
                                  </div>
                                </PhotoView>
                              ))}
                            </div>
                          </PhotoProvider>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 提示词输入区域 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">提示词</label>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Save className="h-3 w-3" />
                        自动保存
                      </span>
                    </div>
                    <div className="relative">
                      <Textarea
                        value={prompt}
                        onChange={(e) => handlePromptChange(frame.id, e.target.value)}
                        placeholder="输入或生成提示词..."
                        className="min-h-[100px] pr-20"
                      />
                      {/* AI增强按钮 - 放在提示词框内部右上角 */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEnhancePrompt(frame.id)}
                        disabled={enhancePrompt.isPending}
                        className="absolute top-2 right-2 h-7 px-2 bg-background/80 hover:bg-background border border-border/50"
                      >
                        {enhancePrompt.isPending ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3 mr-1" />
                            <span className="text-xs">AI增强</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* 结构化提示词块（可点击展开/折叠） */}
                  {hasStructuredBlocks(frame) && (
                    <div className="space-y-2">
                      <button
                        onClick={() => toggleBlock(frame.id)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 rounded-lg border border-indigo-200 dark:border-indigo-800 transition-colors group"
                      >
                        <span className="inline-flex items-center gap-2 px-2 py-1 text-indigo-500 text-[10px] font-bold uppercase tracking-wider rounded">
                          结构化提示词块
                        </span>
                        {expandedBlocks[frame.id] 
                          ? <ChevronDown className="w-4 h-4 text-indigo-500" />
                          : <ChevronRight className="w-4 h-4 text-indigo-500" />
                        }
                      </button>
                      
                      {expandedBlocks[frame.id] && (
                        <div className="space-y-3 pl-2">
                          {frame.renderPrompt?.styleBlock && (
                            <div className="bg-blue-50 dark:bg-blue-950/30 p-3 rounded border border-blue-100 dark:border-blue-900">
                              <div className="text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">🎨 画面风格</div>
                              <div className="text-foreground text-sm leading-6">{frame.renderPrompt.styleBlock}</div>
                            </div>
                          )}
                          
                          {frame.renderPrompt?.perspectiveBlock && (
                            <div className="bg-purple-50 dark:bg-purple-950/30 p-3 rounded border border-purple-100 dark:border-purple-900">
                              <div className="text-xs font-bold text-purple-600 dark:text-purple-400 mb-1">📷 视角</div>
                              <div className="text-foreground text-sm leading-6">{frame.renderPrompt.perspectiveBlock}</div>
                            </div>
                          )}
                          
                          {frame.renderPrompt?.objectsBlock && (
                            <div className="bg-green-50 dark:bg-green-950/30 p-3 rounded border border-green-100 dark:border-green-900">
                              <div className="text-xs font-bold text-green-600 dark:text-green-400 mb-1">🏠 物体元素</div>
                              <div className="text-foreground text-sm leading-6">{frame.renderPrompt.objectsBlock}</div>
                            </div>
                          )}
                          
                          {frame.renderPrompt?.charactersBlock && (
                            <div className="bg-orange-50 dark:bg-orange-950/30 p-3 rounded border border-orange-100 dark:border-orange-900">
                              <div className="text-xs font-bold text-orange-600 dark:text-orange-400 mb-1">👥 人物</div>
                              <div className="text-foreground text-sm leading-6">{frame.renderPrompt.charactersBlock}</div>
                            </div>
                          )}
                          
                          {frame.renderPrompt?.spatialRelationBlock && (
                            <div className="bg-teal-50 dark:bg-teal-950/30 p-3 rounded border border-teal-100 dark:border-teal-900">
                              <div className="text-xs font-bold text-teal-600 dark:text-teal-400 mb-1">📍 位置关系</div>
                              <div className="text-foreground text-sm leading-6">{frame.renderPrompt.spatialRelationBlock}</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 生成图片按钮 */}
                  <div>
                    <Button
                      onClick={() => handleGenerateImage(frame.id)}
                      disabled={generateImage.isPending || !prompt.trim()}
                    >
                      {generateImage.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          生成中...
                        </>
                      ) : (
                        <>
                          <ImageIcon className="h-4 w-4 mr-2" />
                          生成图片
                        </>
                      )}
                    </Button>
                  </div>

                  {/* 图片预览 */}
                  <div className="space-y-2">
                    {/* 选择定帧按钮 */}
                    {frame.images && frame.images.length > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          共 {frame.images.length} 张图片
                        </span>
                        <Button
                          variant={selectingFrameId === frame.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => {
                            if (selectingFrameId === frame.id) {
                              setSelectingFrameId(null);  // 退出选择模式
                            } else {
                              setSelectingFrameId(frame.id);  // 进入选择模式
                            }
                          }}
                        >
                          {selectingFrameId === frame.id ? (
                            <>
                              <XCircle className="h-4 w-4 mr-1" />
                              取消选择
                            </>
                          ) : (
                            <>
                              <MousePointer2 className="h-4 w-4 mr-1" />
                              选择定帧
                            </>
                          )}
                        </Button>
                      </div>
                    )}
                    <div className="border rounded-lg p-4 bg-muted/50 h-[300px] overflow-y-auto">
                      {(frame.images && frame.images.length > 0) || taskId ? (
                        <PhotoProvider>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {/* 生成状态占位卡片 */}
                            <GeneratingPlaceholder taskId={taskId} />
                            {frame.images?.map((image, imgIndex) => {
                              // 判断是否为选中的定帧：
                              // 1. 如果 config.selectedImage 存在且在图片列表中，使用它
                              // 2. 否则默认选中第一张（最新的）
                              const hasValidSelection = config.selectedImage && frame.images.some(img => img.url === config.selectedImage);
                              const effectiveSelectedImage = hasValidSelection ? config.selectedImage : frame.images[0]?.url;
                              const isSelectedFrame = effectiveSelectedImage === image.url;
                              const isSelectingMode = selectingFrameId === frame.id;
                              
                              return (
                                <motion.div
                                  key={image.url || image.fileName}
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.3, delay: imgIndex * 0.1 }}
                                  className="relative group"
                                >
                                  {/* 定帧角标 */}
                                  {isSelectedFrame && (
                                    <div className="absolute top-2 left-2 z-10 bg-primary text-primary-foreground px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 shadow-md">
                                      <Check className="h-3 w-3" />
                                      定帧
                                    </div>
                                  )}
                                  
                                  {/* 选择模式下的点击区域 */}
                                  {isSelectingMode ? (
                                    <div
                                      onClick={() => handleSelectFrame(frame.id, image.url)}
                                      className={`
                                        cursor-pointer transition-all
                                        ${isSelectedFrame 
                                          ? 'ring-2 ring-primary ring-offset-2 rounded-lg' 
                                          : 'hover:ring-2 hover:ring-primary/50 hover:ring-offset-2 rounded-lg'
                                        }
                                      `}
                                    >
                                      <img
                                        src={getAssetUrl(image.url)}
                                        alt={`${frame.name} - ${image.fileName}`}
                                        className={`
                                          w-full h-48 object-contain rounded-lg border-2 bg-muted
                                          ${isSelectedFrame ? 'border-primary' : 'border-transparent'}
                                        `}
                                      />
                                    </div>
                                  ) : (
                                    <PhotoView src={getAssetUrl(image.url)}>
                                      <img
                                        src={getAssetUrl(image.url)}
                                        alt={`${frame.name} - ${image.fileName}`}
                                        className={`
                                          w-full h-48 object-contain rounded-lg border-2 transition-colors cursor-pointer bg-muted
                                          ${isSelectedFrame 
                                            ? 'border-primary' 
                                            : 'border-transparent group-hover:border-primary/50'
                                          }
                                        `}
                                      />
                                    </PhotoView>
                                  )}
                                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-2 rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                    {image.fileName}
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        </PhotoProvider>
                      ) : (
                        <div className="w-full h-full bg-muted rounded-lg flex items-center justify-center">
                          <div className="text-center">
                            <ImageIcon className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">暂无图片</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default SegmentFrameWorkspacePage;

