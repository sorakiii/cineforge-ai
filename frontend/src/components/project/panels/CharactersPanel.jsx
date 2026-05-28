/**
 * 人物库模块
 * 用于管理项目中的角色资产，包括角色的创建、编辑、删除，以及生成角色正面图和三视图
 */
import { useState, useRef, useEffect } from 'react';
import { useMutationState } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Users, Sparkles, Plus, X, Loader2, Image as ImageIcon } from 'lucide-react';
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
import { 
  useExtractCharacters, 
  useAddCharacters,
  useDeleteCharacter,
  useUpdateCharacter,
  useGenerateCharacterFront,
  useGenerateCharacterTurnaround
} from '@/hooks/useAssets';
import { useToast } from '@/components/ui/use-toast';
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';
import { getAssetUrl } from '@/lib/config';

/**
 * 可编辑描述组件
 * 点击进入编辑模式，失焦自动保存
 */
const EditableDescription = ({ characterId, projectId, description, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(description || '');
  const [displayHeight, setDisplayHeight] = useState(60); // 存储显示高度
  const textareaRef = useRef(null);
  const displayRef = useRef(null); // 引用显示区域
  const updateCharacter = useUpdateCharacter();
  const { toast } = useToast();

  // 同步外部 description 变化
  useEffect(() => {
    setValue(description || '');
  }, [description]);

  const handleClick = () => {
    // 测量当前显示高度
    if (displayRef.current) {
      setDisplayHeight(Math.max(60, displayRef.current.offsetHeight));
    }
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
        await updateCharacter.mutateAsync({
          projectId,
          characterId,
          data: { description: value }
        });
        toast({
          title: '保存成功',
          description: '角色描述已更新',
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
        className="text-sm resize-none"
        style={{ minHeight: `${displayHeight}px` }}
        placeholder="点击添加角色描述..."
      />
    );
  }

  return (
    <div 
      ref={displayRef}
      onClick={handleClick}
      className="text-sm text-muted-foreground cursor-pointer hover:bg-muted/50 rounded-md p-2 -m-2 transition-colors min-h-[40px]"
    >
      {value || <span className="italic text-muted-foreground/60">点击添加角色描述...</span>}
    </div>
  );
};

const CharactersPanel = ({ characters, projectId }) => {
  const [extractDialogOpen, setExtractDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [characterToDelete, setCharacterToDelete] = useState(null);
  const [isBatchGeneratingFront, setIsBatchGeneratingFront] = useState(false);
  const [isBatchGeneratingTurnaround, setIsBatchGeneratingTurnaround] = useState(false);
  
  const { toast } = useToast();
  
  // 检查是否所有角色都有正面图
  const allCharactersHaveFront = characters?.length > 0 && 
    characters.every(c => c.images?.find(img => img.type === 'front')?.url);
  const extractCharacters = useExtractCharacters();
  const addCharacters = useAddCharacters();
  const deleteCharacter = useDeleteCharacter();
  const generateFront = useGenerateCharacterFront();
  const generateTurnaround = useGenerateCharacterTurnaround();

  // 使用 useMutationState 获取全局的 mutation 状态
  // 获取所有 pending 状态的正面图生成任务
  const pendingFrontMutations = useMutationState({
    filters: { mutationKey: ['generateCharacterFront'], status: 'pending' },
    select: (mutation) => mutation.state.variables
  });
  
  // 获取所有 pending 状态的三视图生成任务
  const pendingTurnaroundMutations = useMutationState({
    filters: { mutationKey: ['generateCharacterTurnaround'], status: 'pending' },
    select: (mutation) => mutation.state.variables
  });

  // 检查某个角色是否正在生成正面图
  const isGeneratingFront = (characterId) => {
    return pendingFrontMutations.some(
      (variables) => variables?.characterId === characterId && variables?.projectId === projectId
    );
  };

  // 检查某个角色是否正在生成三视图
  const isGeneratingTurnaround = (characterId) => {
    return pendingTurnaroundMutations.some(
      (variables) => variables?.characterId === characterId && variables?.projectId === projectId
    );
  };
  
  const handleDeleteClick = (character) => {
    setCharacterToDelete(character);
    setDeleteDialogOpen(true);
  };
  
  const handleDeleteConfirm = async () => {
    if (!characterToDelete) return;
    
    try {
      await deleteCharacter.mutateAsync({
        projectId,
        characterId: characterToDelete.id
      });
      toast({
        title: '删除成功',
        description: `已删除角色 "${characterToDelete.name}"`,
      });
      setDeleteDialogOpen(false);
      setCharacterToDelete(null);
    } catch (error) {
      toast({
        title: '删除失败',
        description: error.message || '删除角色时发生错误',
        variant: 'destructive',
      });
    }
  };
  
  const handleGenerateFront = async (character) => {
    try {
      await generateFront.mutateAsync({
        projectId,
        characterId: character.id
      });
      toast({
        title: '生成成功',
        description: `已生成 "${character.name}" 的正面图`,
      });
    } catch (error) {
      toast({
        title: '生成失败',
        description: error.message || '生成正面图时发生错误',
        variant: 'destructive',
      });
    }
  };
  
  const handleGenerateTurnaround = async (character) => {
    try {
      // 不传 skipCopy，让后端直接保存
      await generateTurnaround.mutateAsync({
        projectId,
        characterId: character.id
      });
      toast({
        title: '生成成功',
        description: `已生成 "${character.name}" 的三视图`,
      });
    } catch (error) {
      toast({
        title: '生成失败',
        description: error.message || '生成三视图时发生错误',
        variant: 'destructive',
      });
    }
  };

  // 生成全部正视图
  const handleGenerateAllFront = async () => {
    if (!characters || characters.length === 0) return;
    setIsBatchGeneratingFront(true);
    
    // 并发调用所有角色的正面图生成
    const promises = characters.map(character => 
      generateFront.mutateAsync({
        projectId,
        characterId: character.id
      }).catch(err => ({ error: err, character }))
    );
    
    await Promise.all(promises);
    setIsBatchGeneratingFront(false);
    toast({ title: '批量生成完成', description: '全部正视图生成任务已完成' });
  };

  // 生成全部三视图（所有角色都必须有正面图才能调用）
  const handleGenerateAllTurnaround = async () => {
    if (!characters || characters.length === 0) return;
    
    setIsBatchGeneratingTurnaround(true);
    
    const promises = characters.map(character =>
      generateTurnaround.mutateAsync({
        projectId,
        characterId: character.id
      }).catch(err => ({ error: err, character }))
    );
    
    await Promise.all(promises);
    setIsBatchGeneratingTurnaround(false);
    toast({ title: '批量生成完成', description: '全部三视图生成任务已完成' });
  };

  return (
    <div className="space-y-4">
      {/* 操作按钮 */}
      <div className="flex gap-2">
        <Button onClick={() => setExtractDialogOpen(true)}>
          <Sparkles className="h-4 w-4 mr-2" />
          从剧本提取
        </Button>
        <Button onClick={() => setAddDialogOpen(true)} variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          添加
        </Button>
        <Button 
          onClick={handleGenerateAllFront} 
          variant="outline"
          disabled={isBatchGeneratingFront || !characters?.length}
        >
          {isBatchGeneratingFront ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" />生成中</>
          ) : (
            '生成全部正视图'
          )}
        </Button>
        <Button 
          onClick={handleGenerateAllTurnaround} 
          variant="outline"
          disabled={isBatchGeneratingTurnaround || !allCharactersHaveFront}
          title={!allCharactersHaveFront ? '请先确保所有角色都有正面图' : ''}
        >
          {isBatchGeneratingTurnaround ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" />生成中</>
          ) : (
            '生成全部三视图'
          )}
        </Button>
      </div>

      {/* 角色列表 */}
      <PhotoProvider>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {characters && characters.length > 0 ? (
            characters.map((character, index) => {
              // 从数组中查找front图片（新格式）
              const frontImage = character.images?.find(img => img.type === 'front');
              const hasFrontImage = frontImage?.url;
              // 筛选出除 front 以外的所有图片
              const otherImages = character.images?.filter(img => img.type !== 'front') || [];
              // 使用全局 mutation 状态判断生成状态
              const generatingFront = isGeneratingFront(character.id);
              const generatingTurnaround = isGeneratingTurnaround(character.id);
              
              return (
                <motion.div
                  key={character.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="relative h-[800px] flex flex-col">
                    {/* 删除按钮 */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => handleDeleteClick(character)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    
                    <CardHeader className="flex-shrink-0">
                      <CardTitle className="pr-8">{character.name}</CardTitle>
                    </CardHeader>
                    
                    <CardContent className="flex-1 flex flex-col space-y-4 overflow-hidden">
                      {/* 图片展示区域 */}
                      <div className="flex flex-col gap-2 flex-shrink-0">
                        {/* 主图 - front 图片 */}
                        <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-muted">
                          {hasFrontImage ? (
                            <PhotoView src={getAssetUrl(frontImage.url)}>
                              <img
                                src={getAssetUrl(frontImage.url)}
                                alt={`${character.name} 正面图`}
                                className="w-full h-full object-contain cursor-pointer hover:opacity-90 transition-opacity"
                              />
                            </PhotoView>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        
                        {/* 小图列表 - 除 front 以外的所有图片 */}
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
                                    alt={`${character.name} ${img.fileName || img.type || '图片'}`}
                                    className="w-full h-full object-contain cursor-pointer hover:opacity-90 transition-opacity"
                                  />
                                </PhotoView>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      {/* 可编辑角色描述 */}
                      <div className="h-[300px] overflow-y-auto overflow-x-hidden flex-shrink-0">
                        <EditableDescription
                          characterId={character.id}
                          projectId={projectId}
                          description={character.description}
                        />
                      </div>
                      
                      {/* 操作按钮 */}
                      <div className="flex gap-2 flex-shrink-0 mt-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleGenerateFront(character)}
                          disabled={generatingFront}
                        >
                          {generatingFront ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                              生成中
                            </>
                          ) : (
                            '生成正面图'
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleGenerateTurnaround(character)}
                          disabled={!hasFrontImage || generatingTurnaround}
                          title={!hasFrontImage ? '请先生成正面图' : ''}
                        >
                          {generatingTurnaround ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                              生成中
                            </>
                          ) : (
                            '生成三视图'
                          )}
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
                <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">暂无角色数据</p>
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
              确定要删除角色 "{characterToDelete?.name}" 吗？此操作无法撤销，将删除该角色的所有数据。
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
        extractFn={extractCharacters}
        addFn={addCharacters}
        type="character"
      />

      {/* 添加弹窗 */}
      <AddAssetDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        projectId={projectId}
        addFn={addCharacters}
        type="character"
      />
    </div>
  );
};

export default CharactersPanel;
