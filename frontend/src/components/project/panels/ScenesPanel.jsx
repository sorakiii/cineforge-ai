/**
 * 场景库模块
 * 用于管理项目中的场景资产，包括场景的创建、编辑、删除，以及生成场景图和多角度场景图
 */
import { useState, useRef, useEffect } from 'react';
import { useMutationState } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MapPin, Sparkles, Plus, X, Loader2, Image as ImageIcon, Crop } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import ExtractAssetDialog from '../dialogs/ExtractAssetDialog';
import AddAssetDialog from '../dialogs/AddAssetDialog';
import ImageCropDialog from '@/components/common/ImageCropDialog';
import { 
  useExtractScenes, 
  useAddScenes,
  useDeleteScene,
  useUpdateScene,
  useGenerateSceneMain,
  useGenerateSceneMultiAngle,
  useSaveSceneCroppedImages
} from '@/hooks/useAssets';
import { useToast } from '@/components/ui/use-toast';
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';
import { getAssetUrl } from '@/lib/config';

/**
 * 可编辑描述组件
 * 点击进入编辑模式，失焦自动保存
 */
const EditableDescription = ({ sceneId, projectId, description, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(description || '');
  const textareaRef = useRef(null);
  const updateScene = useUpdateScene();
  const { toast } = useToast();

  // 同步外部 description 变化
  useEffect(() => {
    setValue(description || '');
  }, [description]);

  const handleClick = () => {
    setIsEditing(true);
  };

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      // 光标移到末尾
      textareaRef.current.setSelectionRange(value.length, value.length);
    }
  }, [isEditing]);

  const handleBlur = async () => {
    setIsEditing(false);
    // 只有内容变化时才保存
    if (value !== (description || '')) {
      try {
        await updateScene.mutateAsync({
          projectId,
          sceneId,
          data: { description: value }
        });
        toast({
          title: '保存成功',
          description: '场景描述已更新',
        });
      } catch (error) {
        toast({
          title: '保存失败',
          description: error.message || '更新描述时发生错误',
          variant: 'destructive',
        });
        // 恢复原值
        setValue(description || '');
      }
    }
  };

  const handleKeyDown = (e) => {
    // Escape 取消编辑
    if (e.key === 'Escape') {
      setValue(description || '');
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="min-h-[60px] text-sm resize-none"
        placeholder="点击添加场景描述..."
      />
    );
  }

  return (
    <div 
      onClick={handleClick}
      className="text-sm text-muted-foreground cursor-pointer hover:bg-muted/50 rounded-md p-2 -m-2 transition-colors min-h-[40px]"
    >
      {value || <span className="italic text-muted-foreground/60">点击添加场景描述...</span>}
    </div>
  );
};

const ScenesPanel = ({ scenes, projectId }) => {
  const [extractDialogOpen, setExtractDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sceneToDelete, setSceneToDelete] = useState(null);
  const [isBatchGeneratingMain, setIsBatchGeneratingMain] = useState(false);
  const [isBatchGeneratingMultiAngle, setIsBatchGeneratingMultiAngle] = useState(false);
  // 裁剪对话框状态
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [sceneToCrop, setSceneToCrop] = useState(null);
  
  const { toast } = useToast();
  
  // 检查是否所有场景都有主图
  const allScenesHaveMain = scenes?.length > 0 && 
    scenes.every(s => s.images?.find(img => img.type === 'main')?.url);
  const extractScenes = useExtractScenes();
  const addScenes = useAddScenes();
  const deleteScene = useDeleteScene();
  const generateMain = useGenerateSceneMain();
  const generateMultiAngle = useGenerateSceneMultiAngle();
  const saveSceneCroppedImages = useSaveSceneCroppedImages();

  // 使用 useMutationState 获取全局的 mutation 状态
  // 获取所有 pending 状态的场景主图生成任务
  const pendingMainMutations = useMutationState({
    filters: { mutationKey: ['generateSceneMain'], status: 'pending' },
    select: (mutation) => mutation.state.variables
  });
  
  // 获取所有 pending 状态的多角度场景图生成任务
  const pendingMultiAngleMutations = useMutationState({
    filters: { mutationKey: ['generateSceneMultiAngle'], status: 'pending' },
    select: (mutation) => mutation.state.variables
  });

  // 检查某个场景是否正在生成主图
  const isGeneratingMain = (sceneId) => {
    return pendingMainMutations.some(
      (variables) => variables?.sceneId === sceneId && variables?.projectId === projectId
    );
  };

  // 检查某个场景是否正在生成多角度场景图
  const isGeneratingMultiAngle = (sceneId) => {
    return pendingMultiAngleMutations.some(
      (variables) => variables?.sceneId === sceneId && variables?.projectId === projectId
    );
  };
  
  const handleDeleteClick = (scene) => {
    setSceneToDelete(scene);
    setDeleteDialogOpen(true);
  };
  
  const handleDeleteConfirm = async () => {
    if (!sceneToDelete) return;
    
    try {
      await deleteScene.mutateAsync({
        projectId,
        sceneId: sceneToDelete.id
      });
      toast({
        title: '删除成功',
        description: `已删除场景 "${sceneToDelete.name}"`,
      });
      setDeleteDialogOpen(false);
      setSceneToDelete(null);
    } catch (error) {
      toast({
        title: '删除失败',
        description: error.message || '删除场景时发生错误',
        variant: 'destructive',
      });
    }
  };
  
  const handleGenerateMain = async (scene) => {
    try {
      await generateMain.mutateAsync({
        projectId,
        sceneId: scene.id
      });
      toast({
        title: '生成成功',
        description: `已生成 "${scene.name}" 的场景图`,
      });
    } catch (error) {
      toast({
        title: '生成失败',
        description: error.message || '生成场景图时发生错误',
        variant: 'destructive',
      });
    }
  };
  
  const handleGenerateMultiAngle = async (scene) => {
    try {
      await generateMultiAngle.mutateAsync({
        projectId,
        sceneId: scene.id
      });
      toast({
        title: '生成成功',
        description: `已生成 "${scene.name}" 的多角度场景图`,
      });
    } catch (error) {
      toast({
        title: '生成失败',
        description: error.message || '生成多角度场景图时发生错误',
        variant: 'destructive',
      });
    }
  };

  // 生成全部场景图
  const handleGenerateAllMain = async () => {
    if (!scenes || scenes.length === 0) return;
    setIsBatchGeneratingMain(true);
    
    // 并发调用所有场景的主图生成
    const promises = scenes.map(scene => 
      generateMain.mutateAsync({
        projectId,
        sceneId: scene.id
      }).catch(err => ({ error: err, scene }))
    );
    
    await Promise.all(promises);
    setIsBatchGeneratingMain(false);
    toast({ title: '批量生成完成', description: '全部场景图生成任务已完成' });
  };

  // 生成全部多角度场景图（所有场景都必须有主图才能调用）
  const handleGenerateAllMultiAngle = async () => {
    if (!scenes || scenes.length === 0) return;
    
    setIsBatchGeneratingMultiAngle(true);
    
    const promises = scenes.map(scene =>
      generateMultiAngle.mutateAsync({
        projectId,
        sceneId: scene.id
      }).catch(err => ({ error: err, scene }))
    );
    
    await Promise.all(promises);
    setIsBatchGeneratingMultiAngle(false);
    toast({ title: '批量生成完成', description: '全部多角度场景图生成任务已完成' });
  };

  // 打开裁剪对话框
  const handleCropClick = (scene) => {
    setSceneToCrop(scene);
    setCropDialogOpen(true);
  };

  // 保存裁剪后的图片
  const handleSaveCroppedImages = async (imagesData) => {
    if (!sceneToCrop) return;
    
    try {
      await saveSceneCroppedImages.mutateAsync({
        projectId,
        sceneId: sceneToCrop.id,
        imagesData
      });
      toast({
        title: '保存成功',
        description: `已保存 ${imagesData.length} 张裁剪图片`,
      });
      setCropDialogOpen(false);
      setSceneToCrop(null);
    } catch (error) {
      toast({
        title: '保存失败',
        description: error.message || '保存裁剪图片时发生错误',
        variant: 'destructive',
      });
      throw error; // 抛出错误让对话框知道保存失败
    }
  };

  return (
    <div className="space-y-4">
      {/* 操作按钮 */}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={() => setExtractDialogOpen(true)}>
          <Sparkles className="h-4 w-4 mr-2" />
          从剧本提取
        </Button>
        <Button onClick={() => setAddDialogOpen(true)} variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          添加
        </Button>
        <Button 
          onClick={handleGenerateAllMain} 
          variant="outline"
          disabled={isBatchGeneratingMain || !scenes?.length}
        >
          {isBatchGeneratingMain ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" />生成中</>
          ) : (
            '生成全部场景图'
          )}
        </Button>
        <Button 
          onClick={handleGenerateAllMultiAngle} 
          variant="outline"
          disabled={isBatchGeneratingMultiAngle || !allScenesHaveMain}
          title={!allScenesHaveMain ? '请先确保所有场景都有场景图' : ''}
        >
          {isBatchGeneratingMultiAngle ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" />生成中</>
          ) : (
            '生成全部多角度图'
          )}
        </Button>
      </div>

      {/* 场景列表 */}
      <PhotoProvider>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenes && scenes.length > 0 ? (
            scenes.map((scene, index) => {
              // 从数组中查找main图片（新格式）
              const mainImage = scene.images?.find(img => img.type === 'main');
              const hasMainImage = mainImage?.url;
              // 查找多角度图
              const multiAngleImage = scene.images?.find(img => img.type === 'multi_angle');
              const hasMultiAngleImage = multiAngleImage?.url;
              // 筛选出除 main 以外的所有图片
              const otherImages = scene.images?.filter(img => img.type !== 'main') || [];
              // 使用全局 mutation 状态判断生成状态
              const generatingMain = isGeneratingMain(scene.id);
              const generatingMultiAngle = isGeneratingMultiAngle(scene.id);
              
              return (
                <motion.div
                  key={scene.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="relative">
                    {/* 删除按钮 */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => handleDeleteClick(scene)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    
                    <CardHeader>
                      <CardTitle className="pr-8">{scene.name}</CardTitle>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {/* 图片展示区域 */}
                      <div className="flex flex-col gap-2">
                        {/* 主图 - main 图片 */}
                        <div className="w-full aspect-[16/9] rounded-lg overflow-hidden bg-muted">
                          {hasMainImage ? (
                            <PhotoView src={getAssetUrl(mainImage.url)}>
                              <img
                                src={getAssetUrl(mainImage.url)}
                                alt={`${scene.name} 场景图`}
                                className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                              />
                            </PhotoView>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        
                        {/* 小图列表 - 除 main 以外的所有图片 */}
                        {otherImages.length > 0 && (
                          <div className="grid grid-cols-4 gap-2">
                            {otherImages.map((img, imgIndex) => (
                              <div
                                key={imgIndex}
                                className="aspect-square rounded-lg overflow-hidden bg-muted"
                              >
                                <PhotoView src={getAssetUrl(img.url)}>
                                  <img
                                    src={getAssetUrl(img.url)}
                                    alt={`${scene.name} ${img.fileName || img.type || '图片'}`}
                                    className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                  />
                                </PhotoView>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      {/* 可编辑场景描述 */}
                      <EditableDescription
                        sceneId={scene.id}
                        projectId={projectId}
                        description={scene.description}
                      />
                      
                      {/* 操作按钮 */}
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleGenerateMain(scene)}
                          disabled={generatingMain}
                        >
                          {generatingMain ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                              生成中
                            </>
                          ) : (
                            '生成场景图'
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleGenerateMultiAngle(scene)}
                          disabled={!hasMainImage || generatingMultiAngle}
                          title={!hasMainImage ? '请先生成场景图' : ''}
                        >
                          {generatingMultiAngle ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                              生成中
                            </>
                          ) : (
                            '生成多角度图'
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCropClick(scene)}
                          disabled={!hasMultiAngleImage}
                          title={!hasMultiAngleImage ? '请先生成多角度图' : '裁剪多角度图'}
                        >
                          <Crop className="h-3 w-3 mr-1" />
                          裁剪
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })
          ) : (
            <Card className="p-8 text-center col-span-full">
              <CardContent>
                <MapPin className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">暂无场景数据</p>
              </CardContent>
            </Card>
          )}
        </div>
      </PhotoProvider>
      
      {/* 删除确认对话框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除场景 "{sceneToDelete?.name}" 吗？此操作无法撤销，将删除该场景的所有数据。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 提取弹窗 */}
      <ExtractAssetDialog
        open={extractDialogOpen}
        onOpenChange={setExtractDialogOpen}
        projectId={projectId}
        extractFn={extractScenes}
        addFn={addScenes}
        type="scene"
      />

      {/* 添加弹窗 */}
      <AddAssetDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        projectId={projectId}
        addFn={addScenes}
        type="scene"
      />

      {/* 裁剪对话框 */}
      <ImageCropDialog
        open={cropDialogOpen}
        onOpenChange={(open) => {
          setCropDialogOpen(open);
          if (!open) setSceneToCrop(null);
        }}
        imageUrl={sceneToCrop ? getAssetUrl(sceneToCrop.images?.find(img => img.type === 'multi_angle')?.url) : null}
        onSave={handleSaveCroppedImages}
      />
    </div>
  );
};

export default ScenesPanel;
