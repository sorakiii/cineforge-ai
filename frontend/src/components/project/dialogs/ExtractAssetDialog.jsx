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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';

const ExtractAssetDialog = ({ 
  open, 
  onOpenChange, 
  projectId, 
  extractFn, 
  addFn, 
  type = 'character' // 'character' | 'scene' | 'item'
}) => {
  const [extractedItems, setExtractedItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const typeLabels = {
    character: { title: '角色', singular: '角色', plural: '角色' },
    scene: { title: '场景', singular: '场景', plural: '场景' },
    item: { title: '道具', singular: '道具', plural: '道具' },
  };

  const labels = typeLabels[type] || typeLabels.character;

  // 当弹窗打开时，自动提取
  useEffect(() => {
    if (open && projectId) {
      handleExtract();
    } else {
      setExtractedItems([]);
      setSelectedIds(new Set());
    }
  }, [open, projectId]);

  const handleExtract = async () => {
    if (!projectId) return;
    
    setIsExtracting(true);
    try {
      const result = await extractFn.mutateAsync(projectId);
      setExtractedItems(result || []);
    } catch (error) {
      console.error(`提取${labels.title}失败:`, error);
      alert(`提取${labels.title}失败: ${error.message}`);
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
    if (selectedIds.size === extractedItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(extractedItems.map((_, index) => index)));
    }
  };

  const handleConfirm = async () => {
    if (selectedIds.size === 0) {
      alert('请至少选择一个' + labels.singular);
      return;
    }

    const selectedItems = extractedItems.filter((_, index) => selectedIds.has(index));
    
    setIsAdding(true);
    try {
      await addFn.mutateAsync({
        projectId,
        [type === 'character' ? 'characters' : type === 'scene' ? 'scenes' : 'items']: selectedItems
      });
      onOpenChange(false);
    } catch (error) {
      console.error(`添加${labels.title}失败:`, error);
      alert(`添加${labels.title}失败: ${error.message}`);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>从剧本提取{labels.title}</DialogTitle>
          <DialogDescription>
            已从剧本中提取到 {extractedItems.length} 个{labels.singular}，请选择要添加到{labels.title}库的{labels.plural}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isExtracting ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="ml-2 text-sm text-muted-foreground">正在提取{labels.title}...</span>
            </div>
          ) : extractedItems.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              未提取到{labels.singular}，请确保已上传剧本文件
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  已选择 {selectedIds.size} / {extractedItems.length} 个{labels.singular}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                >
                  {selectedIds.size === extractedItems.length ? '取消全选' : '全选'}
                </Button>
              </div>

              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-2">
                  {extractedItems.map((item, index) => (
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
                            <h4 className="font-medium text-sm mb-1">{item.name}</h4>
                            {item.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {item.description}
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
              `添加选中${labels.plural} (${selectedIds.size})`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExtractAssetDialog;

