import { useState, useCallback, useEffect } from 'react';
import Cropper from 'react-easy-crop';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Loader2, X, Plus } from 'lucide-react';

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
          // 清理 object URL
          URL.revokeObjectURL(objectUrl);
          resolve(image);
        });
        image.addEventListener('error', (error) => {
          URL.revokeObjectURL(objectUrl);
          reject(error);
        });
        image.src = objectUrl;
      } catch (fetchError) {
        // 如果 fetch 失败，回退到直接加载（设置 crossOrigin）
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

// 获取裁剪后的图片（支持超出边界，超出部分为透明）
async function getCroppedImg(imageSrc, pixelCrop) {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext('2d');

  // Canvas 默认是透明的，不需要 clearRect

  // 计算源区域（图片内的有效区域）
  const srcX = Math.max(0, pixelCrop.x);
  const srcY = Math.max(0, pixelCrop.y);
  const srcWidth = Math.min(image.width - srcX, pixelCrop.width - Math.max(0, -pixelCrop.x));
  const srcHeight = Math.min(image.height - srcY, pixelCrop.height - Math.max(0, -pixelCrop.y));

  // 计算目标区域（canvas 上的位置）
  const destX = Math.max(0, -pixelCrop.x);
  const destY = Math.max(0, -pixelCrop.y);

  // 只绘制有效区域，其余自然为透明
  if (srcWidth > 0 && srcHeight > 0) {
    ctx.drawImage(
      image,
      srcX,
      srcY,
      srcWidth,
      srcHeight,
      destX,
      destY,
      srcWidth,
      srcHeight
    );
  }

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

// 预设的裁剪比例（只保留 9:16 和 16:9）
const ASPECT_RATIOS = [
  { label: '16:9', value: 16 / 9 },
  { label: '9:16', value: 9 / 16 },
];

const MAX_CROPS = 10;

const ImageCropDialog = ({ open, onOpenChange, imageUrl, onSave }) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState(16 / 9); // 默认 16:9
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [croppedImages, setCroppedImages] = useState([]); // { id, dataUrl, ratio }
  const [isSaving, setIsSaving] = useState(false);

  // 当 imageUrl 变化时重置所有状态
  useEffect(() => {
    setCroppedImages([]);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setAspect(16 / 9);
    setCroppedAreaPixels(null);
  }, [imageUrl]);

  const onCropComplete = useCallback((croppedArea, croppedAreaPixels) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  // 添加裁剪到列表
  const handleAddCrop = async () => {
    if (!croppedAreaPixels || !imageUrl) return;
    if (croppedImages.length >= MAX_CROPS) {
      alert(`最多只能裁剪 ${MAX_CROPS} 张图片`);
      return;
    }

    try {
      const croppedImage = await getCroppedImg(imageUrl, croppedAreaPixels);
      if (croppedImage) {
        const newCrop = {
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          dataUrl: croppedImage,
          ratio: aspect === 16 / 9 ? '16:9' : '9:16'
        };
        setCroppedImages([...croppedImages, newCrop]);
      }
    } catch (error) {
      console.error('裁剪图片失败:', error);
      alert('裁剪失败，请重试');
    }
  };

  // 删除裁剪
  const handleDeleteCrop = (id) => {
    setCroppedImages(croppedImages.filter(img => img.id !== id));
  };

  // 批量保存所有裁剪
  const handleSaveAll = async () => {
    if (croppedImages.length === 0) {
      alert('请先添加至少一张裁剪图片');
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

  // 切换比例
  const handleAspectChange = (ratio) => {
    setAspect(ratio);
  };

  // 关闭对话框时重置状态
  const handleClose = (open) => {
    if (!open) {
      setCroppedImages([]);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setAspect(16 / 9);
      setCroppedAreaPixels(null);
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>裁剪图片</DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex gap-4 overflow-hidden">
          {/* 左侧：裁剪区域 */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            {/* 裁剪区域 */}
            <div className="relative w-full h-[500px] bg-black rounded-lg overflow-hidden flex-shrink-0">
              {imageUrl && (
                <Cropper
                  image={imageUrl}
                  crop={crop}
                  zoom={zoom}
                  aspect={aspect}
                  restrictPosition={false} // 允许超出边界
                  showGrid={false} // 隐藏内部网格线
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  style={{
                    containerStyle: {
                      width: '100%',
                      height: '100%',
                      position: 'relative',
                    },
                  }}
                />
              )}
            </div>

            {/* 控制面板 */}
            <div className="space-y-4 flex-shrink-0">
              {/* 比例选择 */}
              <div className="flex items-center gap-4">
                <label className="text-sm font-medium min-w-[60px]">裁剪比例:</label>
                <div className="flex gap-2">
                  {ASPECT_RATIOS.map((ratio) => (
                    <Button
                      key={ratio.value}
                      variant={aspect === ratio.value ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleAspectChange(ratio.value)}
                    >
                      {ratio.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* 缩放控制 */}
              <div className="flex items-center gap-4">
                <label className="text-sm font-medium min-w-[60px]">缩放:</label>
                <Slider
                  value={[zoom]}
                  min={0.5}
                  max={3}
                  step={0.1}
                  onValueChange={(value) => setZoom(value[0])}
                  className="flex-1"
                />
                <span className="text-sm text-muted-foreground min-w-[40px] text-right">
                  {zoom.toFixed(1)}x
                </span>
              </div>

              {/* 添加裁剪按钮 */}
              <Button
                onClick={handleAddCrop}
                disabled={!croppedAreaPixels || croppedImages.length >= MAX_CROPS}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                添加裁剪
              </Button>
            </div>
          </div>

          {/* 右侧：已裁剪图片列表 */}
          <div className="w-64 flex flex-col gap-4 flex-shrink-0 border-l pl-4">
            <div className="text-sm font-medium">
              已裁剪图片 ({croppedImages.length}/{MAX_CROPS})
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {croppedImages.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-8">
                  暂无裁剪图片
                  <br />
                  调整裁剪区域后点击"添加裁剪"
                </div>
              ) : (
                croppedImages.map((img) => (
                  <div key={img.id} className="relative group border rounded-lg overflow-hidden">
                    <img
                      src={img.dataUrl}
                      alt={`裁剪 ${img.ratio}`}
                      className="w-full aspect-auto object-contain bg-muted"
                    />
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="destructive"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleDeleteCrop(img.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1 rounded">
                      {img.ratio}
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

export default ImageCropDialog;
