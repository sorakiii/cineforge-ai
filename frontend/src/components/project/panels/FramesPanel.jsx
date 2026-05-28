/**
 * 定帧管理模块
 * 用于管理分镜的定帧画面，支持裁剪和生成延展图
 */
import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Crop, Trash2, Image as ImageIcon, ChevronDown, ChevronRight, Sparkles, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ImageGridCropDialog from '@/components/common/ImageGridCropDialog';
import {
  useAllSegmentsFrameData,
  useSaveCroppedImages,
  useDeleteCroppedImage,
  useSaveExtendedImage
} from '@/hooks/useFramesPanel';
import { useToast } from '@/components/ui/use-toast';
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';
import { getAssetUrl, BACKEND_URL } from '@/lib/config';
import { waitForImageTask } from '@/api/generation';
import { generateExtendImage } from '@/api/segmentFrames';

/**
 * 将图片 URL 转换为 Base64
 * @param {string} url - 图片URL
 * @returns {Promise<string>} Base64 格式的图片数据
 */
const imageUrlToBase64 = async (url) => {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * 简化的图片卡片组件（无选择功能）
 */
const SimpleImageCard = ({
  imageUrl,
  label,
  onDelete,
  showDelete = false,
  children
}) => {
  return (
    <div className="relative group flex-shrink-0 w-[120px] rounded-lg overflow-hidden border-2 border-border hover:border-primary/50 transition-all duration-200">
      {/* 图片 */}
      <div className="aspect-video bg-muted">
        <img
          src={imageUrl}
          alt={label}
          className="w-full h-full object-cover"
        />
      </div>
      
      {/* 删除按钮 */}
      {showDelete && onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-1 left-1 w-5 h-5 rounded-full bg-destructive/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive"
        >
          <Trash2 className="h-3 w-3 text-destructive-foreground" />
        </button>
      )}

      {/* 自定义操作按钮区域 */}
      {children}
      
      {/* 标签 */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1">
        <span className="text-xs text-white truncate block">{label}</span>
      </div>
    </div>
  );
};

/**
 * 原始图卡片组件（简化版，无操作按钮）
 */
const OriginalImageCard = ({
  imageUrl
}) => {
  return (
    <div className="relative group flex-shrink-0 w-[120px] rounded-lg overflow-hidden border-2 border-border hover:border-primary/50 transition-all duration-200">
      {/* 图片 */}
      <div className="aspect-video bg-muted">
        <img
          src={imageUrl}
          alt="原始图"
          className="w-full h-full object-cover"
        />
      </div>
      
      {/* 标签 */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1">
        <span className="text-xs text-white truncate block">原始图</span>
      </div>
    </div>
  );
};

/**
 * 延展图卡片组件（带大图查看、裁剪和重新生成功能）
 */
const ExtendedImageCard = ({
  extendedImage,
  status = 'idle', // idle | generating | error
  onGenerate,
  onCrop,
  onRetry,
  onRegenerate,
  isRegenerating = false
}) => {
  // 有延展图时显示图片（支持大图查看）
  if (extendedImage) {
    return (
      <PhotoView src={getAssetUrl(extendedImage.url)}>
        <div className="relative group flex-shrink-0 w-[120px] rounded-lg overflow-hidden border-2 border-amber-500/50 cursor-zoom-in">
          {/* 图片 */}
          <div className="aspect-video bg-muted">
            <img
              src={getAssetUrl(extendedImage.url)}
              alt="延展图"
              className="w-full h-full object-cover"
            />
          </div>
          
          {/* 重新生成按钮 - 左上角 */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRegenerate();
            }}
            disabled={isRegenerating}
            className="absolute top-1 left-1 w-6 h-6 rounded-full bg-amber-500/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-amber-500 disabled:opacity-50"
            title="重新生成延展图"
          >
            {isRegenerating ? (
              <Loader2 className="h-3.5 w-3.5 text-white animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-white" />
            )}
          </button>
          
          {/* 裁剪按钮 - 右上角 */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCrop();
            }}
            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-amber-500/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-amber-500"
          >
            <Crop className="h-3.5 w-3.5 text-white" />
          </button>
          
          {/* 标签 */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1">
            <span className="text-xs text-amber-300 truncate block">延展图</span>
          </div>
        </div>
      </PhotoView>
    );
  }

  // 生成中状态
  if (status === 'generating') {
    return (
      <div className="w-[120px] aspect-video flex-shrink-0 rounded-lg border-2 border-dashed border-amber-500/50 bg-amber-500/5 flex flex-col items-center justify-center gap-1">
        <Loader2 className="h-5 w-5 text-amber-500 animate-spin" />
        <span className="text-xs text-amber-500">生成中...</span>
      </div>
    );
  }

  // 错误状态
  if (status === 'error') {
    return (
      <button
        onClick={onRetry}
        className="w-[120px] aspect-video flex-shrink-0 rounded-lg border-2 border-dashed border-destructive/50 bg-destructive/5 hover:bg-destructive/10 flex flex-col items-center justify-center gap-1 transition-all duration-200 text-destructive"
      >
        <RefreshCw className="h-5 w-5" />
        <span className="text-xs">重试</span>
      </button>
    );
  }

  // 默认：生成按钮
  return (
    <button
      onClick={onGenerate}
      className="w-[120px] aspect-video flex-shrink-0 rounded-lg border-2 border-dashed border-amber-500/30 hover:border-amber-500/60 hover:bg-amber-500/5 flex flex-col items-center justify-center gap-1 transition-all duration-200 text-amber-600 hover:text-amber-500"
    >
      <Sparkles className="h-5 w-5" />
      <span className="text-xs">生成延展图</span>
    </button>
  );
};

/**
 * 单个镜头卡片组件 - 简化版（无多选功能）
 */
const ShotCard = ({ 
  shot, 
  segmentId,
  onDeleteCrop,
  onGenerateExtend,
  onCropExtend,
  extendStatus = 'idle'
}) => {
  const { selectedImage, croppedImages = [], visualContent, extendedImage } = shot;

  return (
    <div className="border rounded-lg p-3 bg-card">
      {/* 顶部：镜头名称 + 镜头规格 */}
      <div className="flex items-center gap-2 mb-2">
        <h4 className="font-medium text-sm">{shot.name}</h4>
        {shot.shotSpec && (
          <>
            <span className="text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground">{shot.shotSpec}</span>
          </>
        )}
      </div>

      {/* 中部：剧本描述文字 */}
      {visualContent && (
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2" title={visualContent}>
          {visualContent}
        </p>
      )}

      {/* 底部：横向图片展示（所有图片都可大图查看） */}
      <PhotoProvider>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {/* 延展图卡片（第一位，带重新生成按钮） */}
          <ExtendedImageCard
            extendedImage={extendedImage}
            status={extendStatus}
            onGenerate={() => onGenerateExtend(shot, segmentId)}
            onCrop={() => onCropExtend(shot, segmentId)}
            onRetry={() => onGenerateExtend(shot, segmentId)}
            onRegenerate={() => onGenerateExtend(shot, segmentId)}
            isRegenerating={extendStatus === 'generating'}
          />

          {/* 原始图卡片 */}
          <PhotoView src={getAssetUrl(selectedImage)}>
            <div className="cursor-zoom-in">
              <OriginalImageCard
                imageUrl={getAssetUrl(selectedImage)}
              />
            </div>
          </PhotoView>

          {/* 裁剪图卡片列表 */}
          {croppedImages.map((crop, index) => (
            <PhotoView key={crop.id} src={getAssetUrl(crop.url)}>
              <div className="cursor-zoom-in">
                <SimpleImageCard
                  imageUrl={getAssetUrl(crop.url)}
                  label={`裁剪 ${index + 1}`}
                  showDelete={true}
                  onDelete={() => onDeleteCrop(segmentId, shot.shotId, crop.id)}
                />
              </div>
            </PhotoView>
          ))}
        </div>
      </PhotoProvider>
    </div>
  );
};

/**
 * 分镜折叠组件 - 场景标题在外层，镜头列表在内层可折叠
 */
const SegmentSection = ({ 
  segment, 
  isExpanded, 
  onToggle,
  onDeleteCrop,
  onGenerateExtend,
  onGenerateAllExtend,
  onCropExtend,
  extendStatusMap = {},
  batchStatus = null // { generating: boolean, current: number, total: number }
}) => {
  const hasFrames = segment.hasFrames && segment.shots.length > 0;

  // 计算该分镜下需要生成延展图的镜头数量
  const shotsNeedingExtend = hasFrames 
    ? segment.shots.filter(shot => !shot.extendedImage).length 
    : 0;

  return (
    <div className="border rounded-lg overflow-hidden">
      {/* 场景标题栏 - 始终显示 */}
      <div className="px-4 py-3 bg-muted/50 border-b">
        <h3 className="font-semibold text-base">{segment.title}</h3>
      </div>

      {/* 镜头数量 + 生成所有延展图按钮 + 可折叠区域 */}
      {hasFrames ? (
        <>
          <div className="flex items-center justify-between px-4 py-2 bg-muted/20 border-b">
            <button
              onClick={onToggle}
              className="flex items-center gap-2 hover:bg-muted/30 transition-colors text-left rounded px-1 -ml-1"
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm text-muted-foreground">
                {segment.shots.length} 个定帧镜头
              </span>
            </button>

            {/* 生成所有延展图按钮 */}
            <Button
              size="sm"
              onClick={() => onGenerateAllExtend(segment.segmentId)}
              disabled={batchStatus?.generating || shotsNeedingExtend === 0}
              className="bg-amber-500 hover:bg-amber-600 text-white h-7 text-xs"
            >
              {batchStatus?.generating ? (
                <>
                  <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                  {batchStatus.current}/{batchStatus.total}
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 mr-1.5" />
                  生成所有延展图
                  {shotsNeedingExtend > 0 && (
                    <span className="ml-1.5 px-1 py-0.5 text-[10px] bg-white/20 rounded">
                      {shotsNeedingExtend}
                    </span>
                  )}
                </>
              )}
            </Button>
          </div>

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
                  {segment.shots.map((shot) => {
                    const extendKey = `${segment.segmentId}_${shot.shotId}`;
                    return (
                      <ShotCard
                        key={shot.shotId}
                        shot={shot}
                        segmentId={segment.segmentId}
                        onDeleteCrop={onDeleteCrop}
                        onGenerateExtend={onGenerateExtend}
                        onCropExtend={onCropExtend}
                        extendStatus={extendStatusMap[extendKey] || 'idle'}
                      />
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        /* 无定帧时显示提示 - 紧凑左对齐 */
        <div className="px-4 py-2 flex items-center gap-2 text-muted-foreground/70 bg-background">
          <ImageIcon className="h-4 w-4 flex-shrink-0" />
          <span className="text-xs">暂无定帧，请在分镜工作台中生成</span>
        </div>
      )}
    </div>
  );
};

const FramesPanel = ({ projectId }) => {
  const { toast } = useToast();
  
  // 获取所有分镜定帧数据
  const { data, isLoading, error } = useAllSegmentsFrameData(projectId);
  const saveCroppedImages = useSaveCroppedImages();
  const deleteCroppedImage = useDeleteCroppedImage();
  const saveExtendedImage = useSaveExtendedImage();

  // 展开状态管理
  const [expandedSegments, setExpandedSegments] = useState({});
  
  // 裁剪对话框状态
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [shotToCrop, setShotToCrop] = useState(null);
  const [segmentToCrop, setSegmentToCrop] = useState(null);
  const [extendedImageUrl, setExtendedImageUrl] = useState(null);

  // 延展图生成状态管理（按 segmentId_shotId 存储）
  const [extendStatusMap, setExtendStatusMap] = useState({});

  // 批量生成状态（按 segmentId 存储）
  const [batchStatusMap, setBatchStatusMap] = useState({});

  const segments = data?.segments || [];

  // 切换分镜展开状态
  const toggleSegment = (segmentId) => {
    setExpandedSegments(prev => ({
      ...prev,
      [segmentId]: !prev[segmentId]
    }));
  };

  // 更新延展图生成状态
  const setExtendStatus = useCallback((segmentId, shotId, status) => {
    const key = `${segmentId}_${shotId}`;
    setExtendStatusMap(prev => ({
      ...prev,
      [key]: status
    }));
  }, []);

  // 生成延展图（故事板）
  const handleGenerateExtend = useCallback(async (shot, segmentId) => {
    const imageUrl = getAssetUrl(shot.selectedImage);
    
    // 设置生成中状态
    setExtendStatus(segmentId, shot.shotId, 'generating');

    try {
      // 1. 将图片转为 Base64
      const imageBase64 = await imageUrlToBase64(imageUrl);

      // 2. 调用后端 API 提交生成任务
      const { taskId } = await generateExtendImage(projectId, segmentId, shot.shotId, imageBase64);

      // 3. 等待任务完成
      const result = await waitForImageTask(taskId, {
        interval: 2000,
        timeout: 300000,
        onProgress: (status) => {
          console.log('[ExtendGen] 任务状态:', status.status);
        }
      });

      // 4. 获取生成的图片并转为 Base64 保存
      const generatedImageUrl = `${BACKEND_URL}${result.result.imageUrl}`;
      const generatedBase64 = await imageUrlToBase64(generatedImageUrl);

      // 5. 调用后端保存延展图
      await saveExtendedImage.mutateAsync({
        projectId,
        segmentId,
        shotId: shot.shotId,
        image: generatedBase64
      });

      // 6. 成功，清除状态
      setExtendStatus(segmentId, shot.shotId, 'idle');
      
      toast({
        title: '延展图生成成功',
        description: '可以点击延展图上的裁剪按钮进行裁剪',
      });

      return true;
    } catch (err) {
      console.error('[ExtendGen] 生成失败:', err);
      setExtendStatus(segmentId, shot.shotId, 'error');
      
      toast({
        title: '生成失败',
        description: err.message || '生成延展图时发生错误',
        variant: 'destructive',
      });

      return false;
    }
  }, [projectId, saveExtendedImage, setExtendStatus, toast]);

  // 批量生成某个分镜下的所有延展图（并发执行）
  const handleGenerateAllExtend = useCallback(async (segmentId) => {
    // 找到该分镜
    const segment = segments.find(s => s.segmentId === segmentId);
    if (!segment || !segment.shots) return;

    // 筛选需要生成延展图的镜头
    const shotsToGenerate = segment.shots.filter(shot => !shot.extendedImage);
    
    if (shotsToGenerate.length === 0) {
      toast({
        title: '无需生成',
        description: '该分镜所有镜头都已有延展图',
      });
      return;
    }

    // 设置批量生成状态
    setBatchStatusMap(prev => ({
      ...prev,
      [segmentId]: { generating: true, current: 0, total: shotsToGenerate.length }
    }));

    // 已完成计数器
    let completedCount = 0;

    // 创建所有任务的 Promise 数组（并发执行）
    const promises = shotsToGenerate.map(shot => 
      handleGenerateExtend(shot, segmentId).then(success => {
        completedCount++;
        setBatchStatusMap(prev => ({
          ...prev,
          [segmentId]: { generating: true, current: completedCount, total: shotsToGenerate.length }
        }));
        return success;
      })
    );

    // 并发执行，等待全部完成
    const results = await Promise.allSettled(promises);
    
    // 统计结果
    const successCount = results.filter(r => r.status === 'fulfilled' && r.value).length;
    const failCount = shotsToGenerate.length - successCount;

    // 清除批量生成状态
    setBatchStatusMap(prev => ({
      ...prev,
      [segmentId]: null
    }));

    toast({
      title: '批量生成完成',
      description: `成功 ${successCount} 个，失败 ${failCount} 个`,
      variant: failCount > 0 ? 'destructive' : 'default',
    });
  }, [segments, handleGenerateExtend, toast]);

  // 打开裁剪对话框（裁剪延展图）
  const handleCropExtend = useCallback((shot, segmentId) => {
    if (!shot.extendedImage) {
      toast({
        title: '无法裁剪',
        description: '请先生成延展图',
        variant: 'destructive',
      });
      return;
    }

    setExtendedImageUrl(getAssetUrl(shot.extendedImage.url));
    setShotToCrop(shot);
    setSegmentToCrop(segmentId);
    setCropDialogOpen(true);
  }, [toast]);

  // 保存裁剪图片
  const handleSaveCrop = async (croppedDataUrls) => {
    if (!shotToCrop || !segmentToCrop) return;

    try {
      await saveCroppedImages.mutateAsync({
        projectId,
        segmentId: segmentToCrop,
        shotId: shotToCrop.shotId,
        images: croppedDataUrls
      });

      toast({
        title: '裁剪保存成功',
        description: `已保存 ${croppedDataUrls.length} 张裁剪图片`,
      });

      setCropDialogOpen(false);
      setShotToCrop(null);
      setSegmentToCrop(null);
      setExtendedImageUrl(null);
    } catch (err) {
      toast({
        title: '保存失败',
        description: err.message || '保存裁剪图片时发生错误',
        variant: 'destructive',
      });
      throw err;
    }
  };

  // 直接删除裁剪图片（无确认对话框）
  const handleDeleteCrop = async (segmentId, shotId, cropId) => {
    try {
      await deleteCroppedImage.mutateAsync({
        projectId,
        segmentId,
        shotId,
        cropId
      });

      toast({
        title: '删除成功',
        description: '裁剪图片已删除',
      });
    } catch (err) {
      toast({
        title: '删除失败',
        description: err.message || '删除裁剪图片时发生错误',
        variant: 'destructive',
      });
    }
  };

  // 加载状态
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>定帧管理</CardTitle>
          <CardDescription>管理分镜的定帧画面</CardDescription>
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
          <CardTitle>定帧管理</CardTitle>
          <CardDescription>管理分镜的定帧画面</CardDescription>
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
          <CardTitle>定帧管理</CardTitle>
          <CardDescription>管理分镜的定帧画面</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <ImageIcon className="h-12 w-12 text-muted-foreground mb-2" />
            <p className="text-muted-foreground">暂无定帧图片</p>
            <p className="text-sm text-muted-foreground mt-1">
              请先在分镜工作台中生成并选择定帧图片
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
          <CardTitle>定帧管理</CardTitle>
          <CardDescription>
            管理分镜的定帧画面，支持生成延展图和裁剪
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {segments.map((segment) => (
              <SegmentSection
                key={segment.segmentId}
                segment={segment}
                isExpanded={expandedSegments[segment.segmentId] !== false}
                onToggle={() => toggleSegment(segment.segmentId)}
                onDeleteCrop={handleDeleteCrop}
                onGenerateExtend={handleGenerateExtend}
                onGenerateAllExtend={handleGenerateAllExtend}
                onCropExtend={handleCropExtend}
                extendStatusMap={extendStatusMap}
                batchStatus={batchStatusMap[segment.segmentId]}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 裁剪对话框 - 使用延展图（九宫格裁剪） */}
      <ImageGridCropDialog
        open={cropDialogOpen}
        onOpenChange={(open) => {
          setCropDialogOpen(open);
          if (!open) {
            setShotToCrop(null);
            setSegmentToCrop(null);
            setExtendedImageUrl(null);
          }
        }}
        imageUrl={extendedImageUrl}
        onSave={handleSaveCrop}
      />
    </div>
  );
};

export default FramesPanel;
