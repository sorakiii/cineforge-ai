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
import { useCreateFrame } from '@/hooks/useStoryboards';

const AddFrameDialog = ({ 
  open, 
  onOpenChange, 
  projectId, 
  storyboardId
}) => {
  const [form, setForm] = useState({ sequence: '', name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createFrame = useCreateFrame();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.sequence || !form.name) {
      alert('序号和名称不能为空');
      return;
    }

    if (!projectId || !storyboardId) {
      alert('项目ID和分镜ID不能为空');
      return;
    }

    setIsSubmitting(true);
    try {
      await createFrame.mutateAsync({
        projectId,
        storyboardId,
        ...form,
      });
      setForm({ sequence: '', name: '', description: '' });
      onOpenChange(false);
    } catch (error) {
      console.error('创建定帧失败:', error);
      alert('创建定帧失败: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setForm({ sequence: '', name: '', description: '' });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加定帧</DialogTitle>
          <DialogDescription>
            手动添加一个新的定帧到分镜中
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sequence">序号</Label>
            <Input
              id="sequence"
              value={form.sequence}
              onChange={(e) => setForm({ ...form, sequence: e.target.value })}
              placeholder="例如: 1-1-1"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">名称</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="请输入定帧名称"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">描述（可选）</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="请输入定帧描述"
              rows={4}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              取消
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  创建中...
                </>
              ) : (
                '创建'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddFrameDialog;

