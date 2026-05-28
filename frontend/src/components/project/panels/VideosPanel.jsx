/**
 * 视频管理模块
 * 用于管理分镜的视频生成，每个定帧图片有独立的提示词和参数配置
 */
import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { 
  Loader2, 
  Video as VideoIcon, 
  ChevronDown, 
  ChevronRight, 
  Play,
  Clock,
  Sparkles,
  AlertTriangle,
  Image as ImageIcon,
  Save
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useVideosPanelState,
  useSubmitVideoTask,
  useUpdateFrameVideoConfig
} from '@/hooks/useVideosPanel';
import { useToast } from '@/components/ui/use-toast';
import { getAssetUrl } from '@/lib/config';

/**
 * 视频缩略图卡片组件
 */
const VideoThumbnail = ({ video, onClick }) => {
  return (
    <div
      onClick={onClick}
      className="
        relative group cursor-pointer flex-shrink-0
        w-[120px] rounded-lg overflow-hidden
        border-2 border-border hover:border-primary/50
        transition-all duration-200
        bg-muted
      "
    >
      {/* 视频预览 - 使用 video 标签显示第一帧 */}
      <div className="aspect-video bg-black">
        <video
          src={getAssetUrl(video.videoUrl)}
          className="w-full h-full object-cover"
          muted
          preload="metadata"
        />
      </div>
      
      {/* 播放按钮覆盖层 */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
          <Play className="h-4 w-4 text-black ml-0.5" />
        </div>
      </div>
      
      {/* 视频信息标签 */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1">
        <span className="text-xs text-white truncate block">{video.name}</span>
      </div>
    </div>
  );
};

/**
 * 生成中任务卡片
 */
const PendingTaskCard = ({ task }) => {
  const statusText = {
    pending: '等待中...',
    processing: '生成中...'
  };

  return (
    <div className="
      relative flex-shrink-0
      w-[120px] rounded-lg overflow-hidden
      border-2 border-dashed border-primary/50
      bg-primary/5
    ">
      <div className="aspect-video flex flex-col items-center justify-center gap-2 p-2">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span className="text-xs text-primary font-medium">
          {statusText[task.status] || '处理中...'}
        </span>
      </div>
    </div>
  );
};

/**
 * 视频播放弹窗
 */
const VideoPlayerDialog = ({ open, onOpenChange, video }) => {
  if (!video) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{video.name}</DialogTitle>
        </DialogHeader>
        <div className="aspect-video bg-black rounded-lg overflow-hidden">
          <video
            src={getAssetUrl(video.videoUrl)}
            controls
            autoPlay
            className="w-full h-full"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * 无定帧镜头紧凑行组件
 */
const NoFrameShotRow = ({ shot }) => {
  return (
    <div className="
      flex items-center gap-3 px-4 py-3
      border rounded-lg border-dashed border-muted-foreground/30
      bg-muted/20
    ">
      {/* 警告图标 */}
      <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0" />
      
      {/* 镜头名称 + 规格 */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="font-medium text-sm">{shot.name}</span>
        {shot.shotSpec && (
          <>
            <span className="text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground">{shot.shotSpec}</span>
          </>
        )}
      </div>
      
      {/* 分隔符 */}
      <span className="text-muted-foreground/50">|</span>
      
      {/* 描述文字（截断） */}
      <p className="flex-1 text-xs text-muted-foreground truncate" title={shot.visualContent}>
        {shot.visualContent || '暂无描述'}
      </p>
    </div>
  );
};

/**
 * 单个定帧的视频配置卡片（核心组件）
 * 每个定帧有独立的 prompt、duration、mode 配置
 */
const FrameVideoItem = ({ 
  frame, 
  frameIndex,
  segmentId, 
  shotId,
  projectId,
  pendingTasks = [],
  onGenerateVideo,
  onPlayVideo,
  isGenerating = false
}) => {
  const { toast } = useToast();
  const updateFrameConfig = useUpdateFrameVideoConfig();
  
  // 从 frame.videoConfig 初始化本地状态
  const [localPrompt, setLocalPrompt] = useState(frame.videoConfig?.prompt || '');
  const [localDuration, setLocalDuration] = useState(String(frame.videoConfig?.duration || 5));
  const [localMode, setLocalMode] = useState(frame.videoConfig?.mode || 'pro');
  const [localProvider, setLocalProvider] = useState(frame.videoConfig?.provider || 'kling');
  const [isPromptExpanded, setIsPromptExpanded] = useState(false);

  // 该 frame 的进行中任务（同时匹配 segmentId、shotId 和 frameId）
  const framePendingTasks = pendingTasks.filter(
    t => t.context?.segmentId === segmentId && t.context?.shotId === shotId && t.context?.frameId === frame.id
  );

  // 保存配置
  const handleSaveConfig = useCallback(async () => {
    try {
      await updateFrameConfig.mutateAsync({
        projectId,
        segmentId,
        shotId,
        frameId: frame.id,
        config: {
          prompt: localPrompt,
          duration: parseInt(localDuration),
          mode: localMode,
          provider: localProvider
        }
      });
      toast({
        title: '配置已保存',
        description: `定帧 ${frame.id === 'original' ? '原始图' : frameIndex} 的视频配置已更新`,
      });
    } catch (err) {
      toast({
        title: '保存失败',
        description: err.message,
        variant: 'destructive',
      });
    }
  }, [projectId, segmentId, shotId, frame.id, frameIndex, localPrompt, localDuration, localMode, localProvider, updateFrameConfig, toast]);

  // 生成视频
  const handleGenerate = () => {
    onGenerateVideo({
      frameId: frame.id,
      prompt: localPrompt,
      duration: parseInt(localDuration),
      mode: localMode,
      provider: localProvider,
      sourceImageUrl: frame.url
    });
  };

  const frameLabel = frame.id === 'original' ? '原始图' : `裁剪图 ${frameIndex}`;
  const hasActiveTask = isGenerating || framePendingTasks.length > 0;

  return (
    <div className="border rounded-lg bg-card/50 overflow-hidden">
      {/* 定帧标题行 */}
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 border-b">
        <ImageIcon className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">{frameLabel}</span>
        {hasActiveTask && (
          <span className="ml-auto px-1.5 py-0.5 text-xs bg-amber-500/10 text-amber-600 rounded flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            生成中
          </span>
        )}
        {frame.videos?.length > 0 && !hasActiveTask && (
          <span className="ml-auto px-1.5 py-0.5 text-xs bg-green-500/10 text-green-600 rounded">
            {frame.videos.length} 个视频
          </span>
        )}
      </div>

      <div className="p-3">
        {/* 主体区域：图片 + 配置 */}
        <div className="flex gap-4">
          {/* 左侧：图片预览 */}
          <div className="flex-shrink-0 w-[140px]">
            <div className="aspect-video bg-muted rounded-lg overflow-hidden border">
              <img
                src={getAssetUrl(frame.url)}
                alt={frameLabel}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* 右侧：配置区域 */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* 视频提示词 */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label className="text-xs text-muted-foreground">视频提示词</Label>
                <button
                  onClick={() => setIsPromptExpanded(!isPromptExpanded)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  {isPromptExpanded ? '收起' : '展开'}
                </button>
              </div>
              <Textarea
                value={localPrompt}
                onChange={(e) => setLocalPrompt(e.target.value)}
                placeholder="输入视频生成提示词..."
                className={`resize-none text-sm transition-all ${isPromptExpanded ? 'h-24' : 'h-14'}`}
              />
            </div>

            {/* 参数配置 + 操作按钮 */}
            <div className="flex items-end gap-2 flex-wrap">
              {/* 平台选择 */}
              <div className="flex-shrink-0">
                <Label className="text-xs text-muted-foreground mb-1 block">平台</Label>
                <Select value={localProvider} onValueChange={setLocalProvider}>
                  <SelectTrigger className="w-[120px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kling">可灵2.6</SelectItem>
                    <SelectItem value="doubao-seedance">即梦1.0pro fast</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 时长选择 */}
              <div className="flex-shrink-0">
                <Label className="text-xs text-muted-foreground mb-1 block">时长</Label>
                <Select value={localDuration} onValueChange={setLocalDuration}>
                  <SelectTrigger className="w-[70px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5秒</SelectItem>
                    <SelectItem value="10">10秒</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 模式选择（仅可灵需要） */}
              {localProvider === 'kling' && (
                <div className="flex-shrink-0">
                  <Label className="text-xs text-muted-foreground mb-1 block">模式</Label>
                  <Select value={localMode} onValueChange={setLocalMode}>
                    <SelectTrigger className="w-[80px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="std">标准</SelectItem>
                      <SelectItem value="pro">专业</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* 操作按钮 */}
              <div className="flex-1 flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveConfig}
                  disabled={updateFrameConfig.isPending}
                  className="h-8 text-xs"
                >
                  {updateFrameConfig.isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <>
                      <Save className="h-3 w-3 mr-1" />
                      保存
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  onClick={handleGenerate}
                  disabled={hasActiveTask}
                  className="h-8 text-xs"
                >
                  {hasActiveTask ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      生成中
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 mr-1" />
                      生成视频
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* 进行中任务提示 */}
        {framePendingTasks.length > 0 && (
          <div className="mt-3 p-2 rounded-lg bg-primary/5 border border-primary/20">
            <div className="flex items-center gap-2 text-xs text-primary">
              <Clock className="h-3 w-3" />
              <span>
                视频正在生成中，预计需要 3-5 分钟...
              </span>
            </div>
          </div>
        )}

        {/* 已生成视频列表 */}
        {(frame.videos?.length > 0 || framePendingTasks.length > 0) && (
          <div className="mt-3">
            <Label className="text-xs text-muted-foreground mb-2 block">
              已生成视频 ({frame.videos?.length || 0})
            </Label>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {/* 进行中的任务 */}
              {framePendingTasks.map((task) => (
                <PendingTaskCard key={task.taskId} task={task} />
              ))}
              
              {/* 已完成的视频 */}
              {frame.videos?.map((video) => (
                <VideoThumbnail
                  key={video.id}
                  video={video}
                  onClick={() => onPlayVideo(video)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 无视频且无任务时的空状态 */}
        {(!frame.videos || frame.videos.length === 0) && framePendingTasks.length === 0 && (
          <div className="mt-3 text-center py-3 text-muted-foreground/60 border-t border-dashed">
            <p className="text-xs">暂无视频，配置参数后点击生成按钮</p>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 单个镜头视频卡片组件（支持多定帧）
 */
const ShotVideoCard = ({ 
  shot, 
  segmentId, 
  projectId,
  pendingTasks = [],
  taskStatuses = {},
  onGenerateVideo,
  onPlayVideo,
  generatingFrames = {}
}) => {
  const [isCardExpanded, setIsCardExpanded] = useState(false);

  // 获取 frames 数据
  const frames = shot.frames || [];

  // 是否有任何定帧正在生成（同时匹配 segmentId 和 shotId）
  const hasAnyGenerating = frames.some(f => generatingFrames[`${shot.shotId}_${f.id}`]) || 
    pendingTasks.filter(t => t.context?.segmentId === segmentId && t.context?.shotId === shot.shotId).length > 0;

  // 总视频数
  const totalVideos = frames.reduce((sum, f) => sum + (f.videos?.length || 0), 0);

  // 生成单个定帧的视频
  const handleGenerateFrameVideo = ({ frameId, prompt, duration, mode, provider, sourceImageUrl }) => {
    onGenerateVideo({
      segmentId,
      shotId: shot.shotId,
      frameId,
      prompt,
      duration,
      mode,
      provider,
      sourceImageUrl
    });
  };

  return (
    <div className="border rounded-lg bg-card overflow-hidden">
      {/* 可点击的头部区域 - 折叠触发器 */}
      <button
        onClick={() => setIsCardExpanded(!isCardExpanded)}
        className="w-full flex items-center gap-4 p-4 hover:bg-muted/30 transition-colors text-left"
      >
        {/* 折叠图标 */}
        {isCardExpanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        )}

        {/* 镜头信息 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-medium text-sm">{shot.name}</h4>
            {shot.shotSpec && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="text-xs text-muted-foreground">{shot.shotSpec}</span>
              </>
            )}
            {/* 定帧数量标签 */}
            {frames.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-blue-500/10 text-blue-600 rounded flex items-center gap-1">
                <ImageIcon className="h-3 w-3" />
                {frames.length} 定帧
              </span>
            )}
            {/* 视频数量标签 */}
            {totalVideos > 0 && (
              <span className="px-1.5 py-0.5 text-xs bg-primary/10 text-primary rounded">
                {totalVideos} 个视频
              </span>
            )}
            {/* 生成中标签 */}
            {hasAnyGenerating && (
              <span className="px-1.5 py-0.5 text-xs bg-amber-500/10 text-amber-600 rounded flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                生成中
              </span>
            )}
          </div>
          {shot.visualContent && (
            <p className="text-xs text-muted-foreground line-clamp-1" title={shot.visualContent}>
              {shot.visualContent}
            </p>
          )}
        </div>
      </button>

      {/* 可折叠内容区域 */}
      <AnimatePresence>
        {isCardExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-0 border-t">
              {/* 定帧列表（每个定帧独立配置） */}
              {frames.length > 0 ? (
                <div className="mt-4 space-y-4">
                  {frames.map((frame, index) => (
                    <FrameVideoItem
                      key={frame.id}
                      frame={frame}
                      frameIndex={index + 1}
                      segmentId={segmentId}
                      shotId={shot.shotId}
                      projectId={projectId}
                      pendingTasks={pendingTasks}
                      onGenerateVideo={handleGenerateFrameVideo}
                      onPlayVideo={onPlayVideo}
                      isGenerating={generatingFrames[`${shot.shotId}_${frame.id}`]}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-4 p-4 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20 text-center">
                  <ImageIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground">
                    暂无选中定帧，请在定帧管理中选择
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * 分镜折叠组件
 */
const SegmentSection = ({ 
  segment, 
  projectId, 
  isExpanded, 
  onToggle,
  pendingTasks,
  taskStatuses,
  onGenerateVideo,
  onPlayVideo,
  generatingFrames
}) => {
  // 统计有/无定帧数量
  const withFrames = segment.shotsWithFrames || 0;
  const withoutFrames = segment.shotsWithoutFrames || 0;
  const totalShots = segment.totalShots || segment.shots.length;

  return (
    <div className="border rounded-lg overflow-hidden">
      {/* 场景标题栏 */}
      <div className="px-4 py-3 bg-muted/50 border-b">
        <h3 className="font-semibold text-base">{segment.title}</h3>
      </div>

      {/* 镜头数量 + 可折叠区域 */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-4 py-2 bg-muted/20 hover:bg-muted/30 transition-colors text-left border-b"
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
        <span className="text-sm text-muted-foreground">
          {totalShots} 个镜头
        </span>
        <span className="text-xs text-muted-foreground/70">
          ({withFrames} 有定帧 / {withoutFrames} 无定帧)
        </span>
      </button>

      {/* 镜头列表 */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-4 space-y-4 bg-background">
              {segment.shots.map((shot) => (
                shot.hasFrame ? (
                  <ShotVideoCard
                    key={shot.shotId}
                    shot={shot}
                    segmentId={segment.segmentId}
                    projectId={projectId}
                    pendingTasks={pendingTasks}
                    taskStatuses={taskStatuses}
                    onGenerateVideo={onGenerateVideo}
                    onPlayVideo={onPlayVideo}
                    generatingFrames={generatingFrames}
                  />
                ) : (
                  <NoFrameShotRow
                    key={shot.shotId}
                    shot={shot}
                  />
                )
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const VideosPanel = ({ projectId }) => {
  const { toast } = useToast();
  
  // 使用综合状态 hook
  const {
    segments,
    isLoading,
    error,
    pendingTasks,
    taskStatuses,
    isPolling,
    addPendingTask,
    refreshAll
  } = useVideosPanelState(projectId);

  const submitVideoTask = useSubmitVideoTask();

  // 展开状态管理
  const [expandedSegments, setExpandedSegments] = useState({});
  
  // 生成中的定帧（本地追踪，key 格式：shotId_frameId）
  const [generatingFrames, setGeneratingFrames] = useState({});

  // 视频播放弹窗状态
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);

  // 切换分镜展开状态
  const toggleSegment = (segmentId) => {
    setExpandedSegments(prev => ({
      ...prev,
      [segmentId]: !prev[segmentId]
    }));
  };

  // 图片转 Base64 辅助函数
  const imageUrlToBase64 = async (url) => {
    const imageResponse = await fetch(getAssetUrl(url));
    const imageBlob = await imageResponse.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(imageBlob);
    });
  };

  // 生成单个定帧的视频
  const handleGenerateVideo = async ({ segmentId, shotId, frameId, prompt, duration, mode, provider, sourceImageUrl }) => {
    if (!sourceImageUrl) {
      toast({
        title: '无法生成',
        description: '请先选择定帧图片',
        variant: 'destructive',
      });
      return;
    }

    const frameKey = `${shotId}_${frameId}`;
    // 标记为生成中
    setGeneratingFrames(prev => ({ ...prev, [frameKey]: true }));

    try {
      // 获取图片并转为 Base64
      const base64 = await imageUrlToBase64(sourceImageUrl);

      // 提交任务（包含 frameId）
      const result = await submitVideoTask.mutateAsync({
        provider: provider || 'kling',
        mode: 'image-to-video',
        prompt,
        sourceImage: base64,
        options: {
          duration,
          mode
        },
        context: {
          projectId,
          segmentId,
          shotId,
          frameId,  // 关联到具体定帧
          source: 'segment-video'
        }
      });

      // 添加到本地追踪
      if (result.taskId) {
        addPendingTask(result.taskId);
      }

      toast({
        title: '任务已提交',
        description: '视频生成任务已提交，预计需要 3-5 分钟完成',
      });

    } catch (err) {
      toast({
        title: '提交失败',
        description: err.message || '提交视频生成任务失败',
        variant: 'destructive',
      });
    } finally {
      setGeneratingFrames(prev => ({ ...prev, [frameKey]: false }));
    }
  };

  // 播放视频
  const handlePlayVideo = (video) => {
    setPlayingVideo(video);
    setPlayerOpen(true);
  };

  // 加载状态
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>视频管理</CardTitle>
          <CardDescription>管理分镜的视频生成</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // 错误状态
  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>视频管理</CardTitle>
          <CardDescription>管理分镜的视频生成</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">加载失败：{error.message}</p>
        </CardContent>
      </Card>
    );
  }

  // 空状态
  if (segments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>视频管理</CardTitle>
          <CardDescription>管理分镜的视频生成</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <VideoIcon className="h-12 w-12 text-muted-foreground mb-2" />
            <p className="text-muted-foreground">暂无可用的定帧图片</p>
            <p className="text-sm text-muted-foreground mt-1">
              请先在定帧管理中生成并选择定帧图片
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>视频管理</CardTitle>
              <CardDescription>
                基于定帧图片生成视频，每个定帧可独立配置参数
              </CardDescription>
            </div>
            {isPolling && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>监控任务中...</span>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {segments.map((segment) => (
              <SegmentSection
                key={segment.segmentId}
                segment={segment}
                projectId={projectId}
                isExpanded={expandedSegments[segment.segmentId] === true}
                onToggle={() => toggleSegment(segment.segmentId)}
                pendingTasks={pendingTasks}
                taskStatuses={taskStatuses}
                onGenerateVideo={handleGenerateVideo}
                onPlayVideo={handlePlayVideo}
                generatingFrames={generatingFrames}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 视频播放弹窗 */}
      <VideoPlayerDialog
        open={playerOpen}
        onOpenChange={setPlayerOpen}
        video={playingVideo}
      />
    </div>
  );
};

export default VideosPanel;
