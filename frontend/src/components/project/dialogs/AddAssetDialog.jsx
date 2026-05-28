import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';

const AddAssetDialog = ({ 
  open, 
  onOpenChange, 
  projectId, 
  addFn, 
  type = 'character' // 'character' | 'scene' | 'item'
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const typeLabels = {
    character: { title: '角色', singular: '角色' },
    scene: { title: '场景', singular: '场景' },
    item: { title: '道具', singular: '道具' },
  };

  const labels = typeLabels[type] || typeLabels.character;

  // 重置表单
  const handleOpenChange = (newOpen) => {
    if (!newOpen) {
      setName('');
      setDescription('');
    }
    onOpenChange(newOpen);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!name.trim()) {
      alert(`请输入${labels.singular}名称`);
      return;
    }

    setIsAdding(true);
    try {
      await addFn.mutateAsync({
        projectId,
        [type === 'character' ? 'characters' : type === 'scene' ? 'scenes' : 'items']: [{
          name: name.trim(),
          description: description.trim()
        }]
      });
      handleOpenChange(false);
    } catch (error) {
      console.error(`添加${labels.title}失败:`, error);
      alert(`添加${labels.title}失败: ${error.message}`);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加{labels.singular}</DialogTitle>
          <DialogDescription>
            手动添加新的{labels.singular}到{labels.title}库
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">{labels.singular}名称 *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`请输入${labels.singular}名称`}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">{labels.singular}描述</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={`请输入${labels.singular}描述`}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              取消
            </Button>
            <Button type="submit" disabled={isAdding || !name.trim()}>
              {isAdding ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  添加中...
                </>
              ) : (
                '添加'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddAssetDialog;

