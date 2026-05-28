/**
 * 分镜配置组件
 * 用于配置全局提示词和图片比例
 * 通过 useParams 从 URL 获取 projectId，无需传递 props
 */
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Save, Loader2 } from 'lucide-react';
import { useStoryboardSettings, useUpdateStoryboardSettings } from '@/hooks/useProjects';
import { toast } from 'sonner';

const StoryboardSettingsConfig = () => {
  // 从 URL 获取 projectId
  const { id: projectId } = useParams();
  
  // 分镜配置状态
  const [globalPrompt, setGlobalPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  
  // 获取分镜配置
  const { data: settingsData, isLoading: isLoadingSettings } = useStoryboardSettings(projectId);
  const updateSettingsMutation = useUpdateStoryboardSettings();
  
  // 当配置数据加载完成后，更新本地状态
  useEffect(() => {
    if (settingsData) {
      setGlobalPrompt(settingsData.globalPrompt || '');
      setAspectRatio(settingsData.aspectRatio || '16:9');
    }
  }, [settingsData]);
  
  // 保存配置
  const handleSaveSettings = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        projectId,
        settings: { globalPrompt, aspectRatio }
      });
      toast.success('配置保存成功');
    } catch (error) {
      toast.error('配置保存失败: ' + (error.message || '未知错误'));
    }
  };

  return (
    <div className="p-4 border rounded-lg bg-muted/30">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-4 items-end">
        <div className="space-y-2">
          <Label htmlFor="globalPrompt">全局提示词</Label>
          <Textarea
            id="globalPrompt"
            placeholder="输入全局提示词..."
            value={globalPrompt}
            onChange={(e) => setGlobalPrompt(e.target.value)}
            className="min-h-[80px] resize-none"
            disabled={isLoadingSettings}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="aspectRatio">图片比例</Label>
          <Select
            value={aspectRatio}
            onValueChange={setAspectRatio}
            disabled={isLoadingSettings}
          >
            <SelectTrigger id="aspectRatio" className="w-[120px]">
              <SelectValue placeholder="选择比例" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="16:9">16:9</SelectItem>
              <SelectItem value="9:16">9:16</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={handleSaveSettings}
          disabled={updateSettingsMutation.isPending || isLoadingSettings}
        >
          {updateSettingsMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-1" />
          )}
          保存配置
        </Button>
      </div>
    </div>
  );
};

export default StoryboardSettingsConfig;

