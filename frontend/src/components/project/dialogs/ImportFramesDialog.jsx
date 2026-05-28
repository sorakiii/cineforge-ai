import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useGenerateFrames, useAddFrames } from '@/hooks/useStoryboards';

const ImportFramesDialog = ({ 
  open, 
  onOpenChange, 
  projectId, 
  storyboardId
}) => {
  const [extractedFrames, setExtractedFrames] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  
  const generateFrames = useGenerateFrames();
  const addFrames = useAddFrames();

  // 当弹窗打开时，自动提取
  useEffect(() => {
    if (open && projectId && storyboardId) {
      handleExtract();
    } else {
      setExtractedFrames([]);
      setSelectedIds(new Set());
    }
  }, [open, projectId, storyboardId]);

  const handleExtract = async () => {
    if (!projectId || !storyboardId) return;
    
    setIsExtracting(true);
    try {
      const result = await generateFrames.mutateAsync({
        projectId,
        storyboardId,
      });
      setExtractedFrames(result || []);
    } catch (error) {
      console.error('提取定帧失败:', error);
      alert('提取定帧失败: ' + error.message);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleToggleSelect = (index) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedIds(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedIds.size === extractedFrames.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(extractedFrames.map((_, index) => index)));
    }
  };

  const handleConfirm = async () => {
    if (selectedIds.size === 0) {
      alert('请至少选择一个定帧');
      return;
    }

    const selectedFrames = extractedFrames.filter((_, index) => selectedIds.has(index));
    
    setIsAdding(true);
    try {
      await addFrames.mutateAsync({
        projectId,
        storyboardId,
        frames: selectedFrames,
      });
      onOpenChange(false);
    } catch (error) {
      console.error('添加定帧失败:', error);
      alert('添加定帧失败: ' + error.message);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>从剧本导入定帧</DialogTitle>
          <DialogDescription>
            已从剧本中提取到 {extractedFrames.length} 个定帧，请选择要添加到分镜的定帧
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isExtracting ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="ml-2 text-sm text-muted-foreground">正在生成定帧...</span>
            </div>
          ) : extractedFrames.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              未生成到定帧，请确保已上传剧本文件
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  已选择 {selectedIds.size} / {extractedFrames.length} 个定帧
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                >
                  {selectedIds.size === extractedFrames.length ? '取消全选' : '全选'}
                </Button>
              </div>

              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-2">
                  {extractedFrames.map((frame, index) => (
                    <Card
                      key={index}
                      className={`cursor-pointer transition-colors ${
                        selectedIds.has(index)
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => handleToggleSelect(index)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={selectedIds.has(index)}
                            onCheckedChange={() => handleToggleSelect(index)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-sm">{frame.sequence}</h4>
                              <h4 className="font-medium text-sm">{frame.name}</h4>
                            </div>
                            {frame.description && (
                              <p className="text-xs text-muted-foreground line-clamp-3">
                                {frame.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isAdding || selectedIds.size === 0 || isExtracting}
          >
            {isAdding ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                添加中...
              </>
            ) : (
              `添加选中定帧 (${selectedIds.size})`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportFramesDialog;

