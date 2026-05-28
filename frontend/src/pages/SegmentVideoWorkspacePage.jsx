/**
 * Segment 视频工作台页面
 * 基于 segments.json 中的 shots 数据进行视频生成
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSegmentFrameData } from '@/hooks/useSegmentFrameWorkspace';
import {
  useSegmentShotImages,
  useSegmentShotVideos,
  useSegmentVideoTasks,
  useSegmentMultiTaskPoller,
  useUpdateShotVideoConfig,
} from '@/hooks/useSegmentVideoWorkspace';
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
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowLeft, Video, FileVideo, Clock, CheckCircle, XCircle, AlertCircle, Save } from 'lucide-react';
import { motion } from 'framer-motion';
import { useToast } from '@/components/ui/use-toast';
import { getAssetUrl, BACKEND_URL } from '@/lib/config';

// 任务状态映射
const statusConfig = {
  pending: { label: '等待中', icon: Clock, color: 'bg-yellow-500', variant: 'secondary' },
  processing: { label: '生成中', icon: Loader2, color: 'bg-blue-500', variant: 'default' },
  polling: { label: '处理中', icon: Loader2, color: 'bg-blue-500', variant: 'default' },
  completed: { label: '已完成', icon: CheckCircle, color: 'bg-green-500', variant: 'success' },
  failed: { label: '失败', icon: XCircle, color: 'bg-red-500', variant: 'destructive' },
  cancelled: { label: '已取消', icon: AlertCircle, color: 'bg-gray-500', variant: 'outline' },
};

// 平台时长配置映射
const providerDurationConfig = {
  kling: {
    durations: [5, 10],
    defaultDuration: 5,
  },
  sora2: {
    durations: [10, 15, 25],
    defaultDuration: 10,
  },
};

// 任务状态徽章组件
const TaskStatusBadge = ({ status }) => {
  const config = statusConfig[status] || statusConfig.pending;
  const Icon = config.icon;
  const isAnimating = status === 'processing' || status === 'polling' || status === 'pending';

  return (
    <Badge variant={config.variant} className="flex items-center gap-1">
      <Icon className={`h-3 w-3 ${isAnimating ? 'animate-spin' : ''}`} />
      {config.label}
    </Badge>
  );
};

const SegmentVideoWorkspacePage = () => {
  const { id: projectId, segmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  // 获取定帧数据（包含 frames/shots 信息）
  const { data: frameData, isLoading, error } = useSegmentFrameData(projectId, segmentId);
  const { data: shotImagesData, isLoading: isLoadingImages } = useSegmentShotImages(projectId, segmentId);
  const { data: shotVideosData, isLoading: isLoadingVideos, refetch: refetchVideos } = useSegmentShotVideos(projectId, segmentId);
  const updateVideoGenConfig = useUpdateShotVideoConfig();

  // 使用视频任务管理 Hook
  const { submit, cancel, updateTaskStatus, isSubmitting } = useSegmentVideoTasks(projectId, segmentId);

  // 获取 frames 数据
  const frames = frameData?.frames || [];
  const title = frameData?.title || '';

  // 每个 shot 的配置状态（包含提示词、图片、平台、时长）
  const [shotConfigs, setShotConfigs] = useState({});
  // 防抖定时器引用
  const debounceTimers = useRef({});
  // 标记是否已初始化
  const [initialized, setInitialized] = useState(false);

  // 处理任务状态变化
  const handleTaskStatusChange = useCallback(
    (taskId, result) => {
      updateTaskStatus(taskId, result.status, result.result);

      if (result.status === 'completed') {
        toast({
          title: '视频生成成功',
          description: '视频已成功生成并保存',
        });
        // 刷新视频列表
        refetchVideos();
      } else if (result.status === 'failed') {
        toast({
          title: '视频生成失败',
          description: result.error?.message || '视频生成过程中出现错误',
          variant: 'destructive',
        });
        // 刷新视频列表以更新失败状态
        refetchVideos();
      }
    },
    [updateTaskStatus, toast, refetchVideos]
  );

  // 获取需要轮询的任务 ID 列表（从视频列表中提取）
  const pollingTaskIds = [];
  if (shotVideosData) {
    shotVideosData.forEach((shotData) => {
      if (shotData.videos) {
        shotData.videos.forEach((video) => {
          if (
            video.isTask &&
            video.taskId &&
            (video.status === 'pending' || video.status === 'processing' || video.status === 'polling')
          ) {
            pollingTaskIds.push(video.taskId);
          }
        });
      }
    });
  }

  // 使用批量轮询 Hook
  useSegmentMultiTaskPoller(pollingTaskIds, handleTaskStatusChange);

  // 初始化配置（从 frame.videoGenConfig 或默认值）
  useEffect(() => {
    if (frames.length > 0 && !initialized) {
      const initialConfigs = {};
      frames.forEach((frame) => {
        const saved = frame.videoGenConfig || {};
        // 提示词 fallback 顺序：videoGenConfig.prompt -> imageGenConfig.prompt -> description
        const imagePrompt = frame.imageGenConfig?.prompt;
        const defaultProvider = saved.provider ?? 'sora2';
        initialConfigs[frame.id] = {
          prompt: saved.prompt ?? imagePrompt ?? frame.description ?? '',
          sourceImagePath: saved.sourceImagePath ?? null,
          provider: defaultProvider,
          duration: saved.duration ?? providerDurationConfig[defaultProvider]?.defaultDuration ?? 10,
        };
      });
      setShotConfigs(initialConfigs);
      setInitialized(true);
    }
  }, [frames, initialized]);

  // 当 frames 发生变化时（比如从后端重新获取），更新新添加的 frame 的配置
  useEffect(() => {
    if (initialized && frames.length > 0) {
      setShotConfigs((prev) => {
        const newConfigs = { ...prev };
        frames.forEach((frame) => {
          if (!newConfigs[frame.id]) {
            const saved = frame.videoGenConfig || {};
            const imagePrompt = frame.imageGenConfig?.prompt;
            const defaultProvider = saved.provider ?? 'sora2';
            newConfigs[frame.id] = {
              prompt: saved.prompt ?? imagePrompt ?? frame.description ?? '',
              sourceImagePath: saved.sourceImagePath ?? null,
              provider: defaultProvider,
              duration: saved.duration ?? providerDurationConfig[defaultProvider]?.defaultDuration ?? 10,
            };
          }
        });
        return newConfigs;
      });
    }
  }, [frames, initialized]);

  // 防抖保存配置
  const debouncedSaveConfig = useCallback(
    (shotId, config) => {
      // 清除之前的定时器
      if (debounceTimers.current[shotId]) {
        clearTimeout(debounceTimers.current[shotId]);
      }

      // 设置新的定时器
      debounceTimers.current[shotId] = setTimeout(async () => {
        try {
          await updateVideoGenConfig.mutateAsync({
            projectId,
            segmentId,
            shotId,
            config,
          });
          console.log(`[SegmentVideoWorkspace] 配置已自动保存: ${shotId}`);
        } catch (err) {
          console.error(`[SegmentVideoWorkspace] 配置保存失败:`, err);
          toast({
            title: '配置保存失败',
            description: err.message,
            variant: 'destructive',
          });
        }
      }, 1500);
    },
    [projectId, segmentId, updateVideoGenConfig, toast]
  );

  // 清理定时器
  useEffect(() => {
    return () => {
      Object.values(debounceTimers.current).forEach(clearTimeout);
    };
  }, []);

  // 更新配置并触发防抖保存
  const updateConfig = useCallback(
    (shotId, updates) => {
      setShotConfigs((prev) => {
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
    },
    [debouncedSaveConfig]
  );

  // 处理提示词编辑
  const handlePromptChange = (shotId, value) => {
    updateConfig(shotId, { prompt: value });
  };

  // 处理图片选择
  const handleImageSelectionChange = (shotId, imagePath) => {
    updateConfig(shotId, { sourceImagePath: imagePath === '__none__' ? null : imagePath });
  };

  // 处理平台选择
  const handleProviderChange = (shotId, provider) => {
    // 当平台切换时，自动重置时长为该平台的默认值
    const defaultDuration = providerDurationConfig[provider]?.defaultDuration || 10;
    updateConfig(shotId, { provider, duration: defaultDuration });
  };

  // 处理时长选择
  const handleDurationChange = (shotId, duration) => {
    updateConfig(shotId, { duration: parseInt(duration, 10) });
  };

  // 读取图片并转换为 Base64
  const loadImageAsBase64 = async (imagePath) => {
    if (!imagePath) return null;

    try {
      const response = await fetch(`${BACKEND_URL}/api/data/${projectId}/${imagePath}`);
      const blob = await response.blob();

      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.error('加载图片失败:', err);
      return null;
    }
  };

  // 生成视频
  const handleGenerateVideo = async (shotId) => {
    const config = shotConfigs[shotId];
    const prompt = config?.prompt || '';
    if (!prompt.trim()) {
      toast({
        title: '提示词为空',
        description: '请先输入提示词',
        variant: 'destructive',
      });
      return;
    }

    try {
      // 立即保存配置
      await updateVideoGenConfig.mutateAsync({
        projectId,
        segmentId,
        shotId,
        config,
      });

      const imagePath = config.sourceImagePath || null;
      let sourceImage = null;

      // 如果选择了图片，加载为 Base64
      if (imagePath) {
        sourceImage = await loadImageAsBase64(imagePath);
        if (!sourceImage) {
          toast({
            title: '加载图片失败',
            description: '无法加载选择的图片，请重试',
            variant: 'destructive',
          });
          return;
        }
      }

      // 提交任务
      const selectedProvider = config.provider || 'sora2';
      const selectedDuration = config.duration || providerDurationConfig[selectedProvider]?.defaultDuration || 10;
      const result = await submit({
        shotId,
        prompt,
        sourceImage,
        provider: selectedProvider,
        options: {
          duration: selectedDuration,
          mode: 'std',
        },
      });

      // 刷新视频列表以显示新任务
      refetchVideos();

      toast({
        title: '任务已提交',
        description: `视频生成任务已提交，任务ID: ${result.taskId.substring(0, 12)}...`,
      });
    } catch (err) {
      toast({
        title: '提交失败',
        description: err.message || '视频生成任务提交失败',
        variant: 'destructive',
      });
    }
  };

  // 取消任务
  const handleCancelTask = async (taskId) => {
    try {
      await cancel(taskId);
      toast({
        title: '任务已取消',
        description: '视频生成任务已取消',
      });
    } catch (err) {
      toast({
        title: '取消失败',
        description: err.message || '任务取消失败',
        variant: 'destructive',
      });
    }
  };

  // 获取 shot 的图片列表
  const getShotImages = (shotId) => {
    if (!shotImagesData) return [];
    const shotData = shotImagesData.find((item) => item.shotId === shotId);
    return shotData?.images || [];
  };

  // 获取 shot 的视频列表（包含已完成视频和进行中任务）
  const getShotVideos = (shotId) => {
    if (!shotVideosData) return [];
    const shotData = shotVideosData.find((item) => item.shotId === shotId);
    const videos = shotData?.videos || [];

    // 按创建时间排序，最新的在前
    return [...videos].sort((a, b) => {
      const timeA = new Date(a.createdAt || a.completedAt || 0).getTime();
      const timeB = new Date(b.createdAt || b.completedAt || 0).getTime();
      return timeB - timeA;
    });
  };

  if (isLoading || isLoadingImages || isLoadingVideos) {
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
      {/* 顶部导航栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/projects/${projectId}?tab=storyboards`)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Video className="h-6 w-6" />
              {title} - 视频工作台
            </h1>
            <p className="text-sm text-muted-foreground mt-1">共 {frames.length} 个镜头</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {(() => {
            // 计算进行中的任务数量
            let activeTaskCount = 0;
            if (shotVideosData) {
              shotVideosData.forEach((shotData) => {
                if (shotData.videos) {
                  shotData.videos.forEach((video) => {
                    if (
                      video.isTask &&
                      video.taskId &&
                      (video.status === 'pending' || video.status === 'processing' || video.status === 'polling')
                    ) {
                      activeTaskCount++;
                    }
                  });
                }
              });
            }
            return activeTaskCount > 0 ? (
              <Badge variant="outline" className="flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                {activeTaskCount} 个任务进行中
              </Badge>
            ) : null;
          })()}
        </div>
      </div>

      {/* Shot 列表 */}
      <div className="space-y-4">
        {frames.map((frame, index) => {
          const config = shotConfigs[frame.id] || {};
          const prompt = config.prompt || '';
          const selectedImagePath = config.sourceImagePath;
          const availableImages = getShotImages(frame.id);
          const videos = getShotVideos(frame.id);

          return (
            <motion.div
              key={frame.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    {frame.name} · {frame.shotSpec}
                  </CardTitle>
                  {frame.visualContent && <CardDescription className="mt-1 line-clamp-2">{frame.visualContent}</CardDescription>}
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* 参数配置区域 */}
                  <div className="space-y-3 p-4 border rounded-lg bg-muted/30">
                    {/* 定帧图片选择 */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">定帧图片（可选）</Label>
                      <Select
                        value={selectedImagePath || '__none__'}
                        onValueChange={(value) => handleImageSelectionChange(frame.id, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="无图片（文生视频）" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">无图片（文生视频）</SelectItem>
                          {availableImages.map((image, idx) => (
                            <SelectItem key={idx} value={image.path}>
                              {image.fileName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">选择图片后将使用图生视频模式，否则使用文生视频模式</p>
                    </div>

                    {/* 平台选择 */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">选择平台</Label>
                      <Select value={config.provider || 'sora2'} onValueChange={(value) => handleProviderChange(frame.id, value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="选择平台" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="kling">快手可灵 (Kling)</SelectItem>
                          <SelectItem value="sora2">Sora-2</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* 视频时长选择 */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">视频时长</Label>
                      <Select
                        value={String(config.duration || providerDurationConfig[config.provider || 'sora2']?.defaultDuration || 10)}
                        onValueChange={(value) => handleDurationChange(frame.id, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="选择时长" />
                        </SelectTrigger>
                        <SelectContent>
                          {(providerDurationConfig[config.provider || 'sora2']?.durations || [10, 15, 25]).map((duration) => (
                            <SelectItem key={duration} value={String(duration)}>
                              {duration}秒
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* 提示词输入区域 */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">提示词</Label>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Save className="h-3 w-3" />
                          自动保存
                        </span>
                      </div>
                      <Textarea
                        value={prompt}
                        onChange={(e) => handlePromptChange(frame.id, e.target.value)}
                        placeholder="输入视频描述提示词..."
                        className="min-h-[100px]"
                      />
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex items-center gap-2">
                    <Button onClick={() => handleGenerateVideo(frame.id)} disabled={isSubmitting || !prompt.trim()}>
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          提交中...
                        </>
                      ) : (
                        <>
                          <Video className="h-4 w-4 mr-2" />
                          生成视频
                        </>
                      )}
                    </Button>
                  </div>

                  {/* 视频预览列表 */}
                  <div className="border rounded-lg p-4 bg-muted/50">
                    {videos && videos.length > 0 ? (
                      <div className="space-y-4">
                        <div className="text-sm font-semibold mb-2">视频列表 ({videos.length})</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {videos.map((video, videoIndex) => {
                            const isTask = video.isTask;
                            const videoStatus = video.status || 'completed';
                            const statusConfigItem = statusConfig[videoStatus] || statusConfig.completed;
                            const StatusIcon = statusConfigItem.icon;
                            const isAnimating = videoStatus === 'processing' || videoStatus === 'polling' || videoStatus === 'pending';

                            return (
                              <motion.div
                                key={video.id || video.taskId || videoIndex}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.3, delay: videoIndex * 0.1 }}
                                className="relative group"
                              >
                                <div className="relative w-full aspect-video bg-muted rounded-lg overflow-hidden border">
                                  {isTask ? (
                                    // 任务状态显示
                                    <div className="w-full h-full flex flex-col items-center justify-center p-4">
                                      <div className="mb-3">
                                        <StatusIcon
                                          className={`h-12 w-12 ${isAnimating ? 'animate-spin' : ''} text-muted-foreground`}
                                        />
                                      </div>
                                      <TaskStatusBadge status={videoStatus} />
                                      <p className="text-xs text-muted-foreground mt-2 text-center line-clamp-2">
                                        {video.prompt || video.name}
                                      </p>
                                      {video.error && (
                                        <p className="text-xs text-red-500 mt-1 text-center">{video.error.message || '生成失败'}</p>
                                      )}
                                      {videoStatus === 'pending' || videoStatus === 'processing' || videoStatus === 'polling' ? (
                                        <Button variant="ghost" size="sm" className="mt-3" onClick={() => handleCancelTask(video.taskId)}>
                                          取消
                                        </Button>
                                      ) : null}
                                    </div>
                                  ) : (
                                    // 已完成的视频
                                    <>
                                      <video src={getAssetUrl(video.videoUrl)} className="w-full h-full object-cover" controls />
                                      <div className="absolute top-2 right-2">
                                        <TaskStatusBadge status="completed" />
                                      </div>
                                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <div>{video.name}</div>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-48 bg-muted rounded-lg flex items-center justify-center">
                        <div className="text-center">
                          <FileVideo className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">暂无视频</p>
                        </div>
                      </div>
                    )}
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

export default SegmentVideoWorkspacePage;
