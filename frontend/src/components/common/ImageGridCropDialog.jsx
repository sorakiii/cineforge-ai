import { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, X, Check } from 'lucide-react';

// 创建图片元素的辅助函数（通过 fetch 避免跨域问题）
const createImage = (url) =>
  new Promise(async (resolve, reject) => {
    try {
      // 如果是 data URL，直接使用
      if (url.startsWith('data:')) {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', (error) => reject(error));
        image.src = url;
        return;
      }

      // 尝试使用 fetch 获取图片 blob，避免跨域问题
      try {
        const response = await fetch(url, {
          mode: 'cors',
          credentials: 'omit'
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch image: ${response.statusText}`);
        }

        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.addEventListener('load', () => {
          URL.revokeObjectURL(objectUrl);
          resolve(image);
        });
        image.addEventListener('error', (error) => {
          URL.revokeObjectURL(objectUrl);
          reject(error);
        });
        image.src = objectUrl;
      } catch (fetchError) {
        console.warn('Fetch failed, falling back to direct image load:', fetchError);
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', (error) => reject(error));
        image.src = url;
      }
    } catch (error) {
      reject(error);
    }
  });

// 获取指定格子的裁剪图片
async function getGridCroppedImg(imageSrc, gridIndex, gridSize = 3) {
  const image = await createImage(imageSrc);
  
  const cellWidth = Math.floor(image.width / gridSize);
  const cellHeight = Math.floor(image.height / gridSize);
  
  const row = Math.floor(gridIndex / gridSize);
  const col = gridIndex % gridSize;
  
  const canvas = document.createElement('canvas');
  canvas.width = cellWidth;
  canvas.height = cellHeight;
  const ctx = canvas.getContext('2d');

  ctx.drawImage(
    image,
    col * cellWidth,
    row * cellHeight,
    cellWidth,
    cellHeight,
    0,
    0,
    cellWidth,
    cellHeight
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('无法生成图片 blob'));
          return;
        }
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(reader.result));
        reader.addEventListener('error', (error) => reject(error));
        reader.readAsDataURL(blob);
      },
      'image/png',
      1.0
    );
  });
}

const GRID_SIZE = 3;
const MAX_CROPS = 9;

const ImageGridCropDialog = ({ open, onOpenChange, imageUrl, onSave }) => {
  const [selectedCells, setSelectedCells] = useState(new Set()); // 已选中的格子索引
  const [croppedImages, setCroppedImages] = useState([]); // { id, dataUrl, gridIndex }
  const [isSaving, setIsSaving] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageAspectRatio, setImageAspectRatio] = useState(null); // 图片实际宽高比

  // 当 imageUrl 变化时重置所有状态
  useEffect(() => {
    setSelectedCells(new Set());
    setCroppedImages([]);
    setImageLoaded(false);
    setImageAspectRatio(null);
  }, [imageUrl]);

  // 处理图片加载完成
  const handleImageLoad = useCallback((e) => {
    const img = e.target;
    const ratio = img.naturalWidth / img.naturalHeight;
    setImageAspectRatio(ratio);
    setImageLoaded(true);
  }, []);

  // 处理格子点击
  const handleCellClick = useCallback(async (gridIndex) => {
    if (isProcessing) return;

    const newSelectedCells = new Set(selectedCells);
    
    if (selectedCells.has(gridIndex)) {
      // 取消选中
      newSelectedCells.delete(gridIndex);
      setSelectedCells(newSelectedCells);
      setCroppedImages(prev => prev.filter(img => img.gridIndex !== gridIndex));
    } else {
      // 选中
      if (croppedImages.length >= MAX_CROPS) {
        return;
      }
      
      setIsProcessing(true);
      try {
        const croppedDataUrl = await getGridCroppedImg(imageUrl, gridIndex, GRID_SIZE);
        newSelectedCells.add(gridIndex);
        setSelectedCells(newSelectedCells);
        setCroppedImages(prev => [
          ...prev,
          {
            id: `grid-${gridIndex}-${Date.now()}`,
            dataUrl: croppedDataUrl,
            gridIndex
          }
        ]);
      } catch (error) {
        console.error('裁剪格子失败:', error);
      } finally {
        setIsProcessing(false);
      }
    }
  }, [selectedCells, croppedImages.length, imageUrl, isProcessing]);

  // 删除已选中的裁剪图
  const handleDeleteCrop = useCallback((gridIndex) => {
    setSelectedCells(prev => {
      const newSet = new Set(prev);
      newSet.delete(gridIndex);
      return newSet;
    });
    setCroppedImages(prev => prev.filter(img => img.gridIndex !== gridIndex));
  }, []);

  // 批量保存所有裁剪
  const handleSaveAll = async () => {
    if (croppedImages.length === 0) {
      return;
    }

    setIsSaving(true);
    try {
      if (onSave) {
        await onSave(croppedImages.map(img => img.dataUrl));
      }
    } catch (error) {
      console.error('保存失败:', error);
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  // 关闭对话框时重置状态
  const handleClose = (open) => {
    if (!open) {
      setSelectedCells(new Set());
      setCroppedImages([]);
      setImageLoaded(false);
    }
    onOpenChange(open);
  };

  // 获取格子位置标签
  const getGridLabel = (index) => {
    const row = Math.floor(index / GRID_SIZE) + 1;
    const col = (index % GRID_SIZE) + 1;
    return `${row}-${col}`;
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>选择裁剪区域</DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex gap-4 overflow-hidden">
          {/* 左侧：九宫格选择区域 */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            <div className="text-sm text-muted-foreground">
              点击格子选择要裁剪的区域，再次点击取消选择
            </div>
            
            {/* 九宫格区域 - 使用图片实际比例 */}
            <div className="flex-1 flex items-center justify-center bg-muted rounded-lg overflow-hidden min-h-0">
              {imageUrl && (
                <div 
                  className="relative max-w-full max-h-full"
                  style={{ 
                    aspectRatio: imageAspectRatio || 'auto',
                    // 限制最大高度，确保在对话框内可见
                    maxHeight: '500px'
                  }}
                >
                  {/* 底图 */}
                  <img
                    src={imageUrl}
                    alt="原图"
                    className="w-full h-full object-fill"
                    onLoad={handleImageLoad}
                  />
                  
                  {/* 九宫格覆盖层 - 精确覆盖图片 */}
                  {imageLoaded && (
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                      {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, index) => {
                        const isSelected = selectedCells.has(index);
                        return (
                          <button
                            key={index}
                            onClick={() => handleCellClick(index)}
                            disabled={isProcessing}
                            className={`
                              relative border border-white/30 
                              transition-all duration-200
                              hover:bg-primary/20 hover:border-primary/50
                              ${isSelected ? 'bg-primary/30 border-primary' : 'bg-transparent'}
                              ${isProcessing ? 'cursor-wait' : 'cursor-pointer'}
                            `}
                          >
                            {/* 选中标记 */}
                            {isSelected && (
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                                  <Check className="h-5 w-5 text-primary-foreground" />
                                </div>
                              </div>
                            )}
                            
                            {/* 格子编号 */}
                            <div className="absolute bottom-1 right-1 text-xs text-white/70 bg-black/40 px-1 rounded">
                              {getGridLabel(index)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              
              {/* 加载状态 */}
              {imageUrl && !imageLoaded && (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          </div>

          {/* 右侧：已选中图片列表 */}
          <div className="w-64 flex flex-col gap-4 flex-shrink-0 border-l pl-4">
            <div className="text-sm font-medium">
              已选择区域 ({croppedImages.length}/{MAX_CROPS})
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {croppedImages.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-8">
                  暂无选择
                  <br />
                  点击左侧格子选择裁剪区域
                </div>
              ) : (
                croppedImages.map((img) => (
                  <div key={img.id} className="relative group border rounded-lg overflow-hidden">
                    <img
                      src={img.dataUrl}
                      alt={`区域 ${getGridLabel(img.gridIndex)}`}
                      className="w-full aspect-auto object-contain bg-muted"
                    />
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="destructive"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleDeleteCrop(img.gridIndex)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1 rounded">
                      区域 {getGridLabel(img.gridIndex)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={isSaving}>
            取消
          </Button>
          <Button onClick={handleSaveAll} disabled={isSaving || croppedImages.length === 0}>
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                保存中...
              </>
            ) : (
              `保存全部 (${croppedImages.length})`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImageGridCropDialog;

