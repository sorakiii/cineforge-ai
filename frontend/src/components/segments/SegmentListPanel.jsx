/**
 * 场次列表面板组件
 * 显示所有场次，支持选择和状态展示
 */

import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, CheckCircle, Wand2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SegmentStatus } from '@/types/script';

const SegmentListPanel = ({ 
  segments, 
  selectedSegmentId, 
  onSelectSegment 
}) => {
  // 获取状态图标
  const getStatusIcon = (status) => {
    switch (status) {
      case SegmentStatus.COMPLETED:
        return <CheckCircle className="w-3.5 h-3.5 text-green-500" />;
      case SegmentStatus.GENERATING_SHOTS:
      case SegmentStatus.GENERATING_PROMPTS:
        return <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin" />;
      case SegmentStatus.DRAFTING_SHOTS:
        return <Wand2 className="w-3.5 h-3.5 text-indigo-500" />;
      case SegmentStatus.ERROR:
        return <span className="w-2.5 h-2.5 rounded-full bg-red-500 block" />;
      default:
        return <span className="w-2.5 h-2.5 rounded-full bg-slate-300 block" />;
    }
  };

  if (segments.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        暂无场次数据
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="space-y-1 p-2">
        {segments.map((seg) => (
          <button
            key={seg.id}
            onClick={() => onSelectSegment(seg.id)}
            className={cn(
              "w-full p-3 rounded-md text-left transition-all relative group",
              selectedSegmentId === seg.id 
                ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 font-medium' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent'
            )}
          >
            <div className="flex items-start gap-2">
              <div className="shrink-0 mt-0.5">
                {getStatusIcon(seg.status)}
              </div>
              <span className="text-sm flex-1 break-words leading-snug">
                {seg.title || '未命名场次'}
              </span>
            </div>
          </button>
        ))}
      </div>
    </ScrollArea>
  );
};

export default SegmentListPanel;

