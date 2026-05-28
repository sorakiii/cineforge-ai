/**
 * 场次详情面板组件
 * 显示选中场次的详细信息，包括拓扑视图、分镜表格、渲染视图
 */

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Play, Wand2, Map, Image, Table as TableIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SegmentStatus } from '@/types/script';

// 引入script组件
import TopologyView from '@/components/script/TopologyView';
import BreakdownTable from '@/components/script/BreakdownTable';
import RenderingView from '@/components/script/RenderingView';

const SegmentDetailPanel = ({
  segment,
  activeTab,
  setActiveTab,
  onGenerateSegment,
  onBatchGeneratePrompts,
  onUpdateShot,
  onDeleteShot,
  onReorderShots,
  onAddShot,
  onUpdateSceneMap,
  onRegeneratePrompt,
  onEnterFrameWorkspace
}) => {
  if (!segment) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <p>请选择左侧场次开始</p>
      </div>
    );
  }

  // PENDING / ERROR 状态
  if (segment.status === SegmentStatus.PENDING || segment.status === SegmentStatus.ERROR) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8">
        <Card className="max-w-xl w-full">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">{segment.title}</h2>
            <p className="text-muted-foreground leading-relaxed mb-8 text-sm">
              AI 将首先解析本场戏的 <span className="text-amber-500 font-bold">空间拓扑关系</span> 并 <span className="text-amber-500 font-bold">拆解分镜</span>。
              <br/><br/>
              确认分镜无误后，您再进行 <span className="text-indigo-500 font-bold">批量提示词生成</span>。
            </p>
            <Button
              onClick={() => onGenerateSegment(segment.id)}
              size="lg"
              className="px-8"
            >
              <Play className="w-5 h-5 mr-2" fill="currentColor" />
              开始解析分镜 (Step 1)
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // GENERATING_SHOTS 状态
  if (segment.status === SegmentStatus.GENERATING_SHOTS) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="relative">
          <div className="absolute inset-0 bg-amber-500 blur-xl opacity-20 animate-pulse"></div>
          <Loader2 className="w-16 h-16 text-amber-500 animate-spin mb-4 relative z-10" />
        </div>
        <h3 className="text-xl font-medium">AI 导演正在解析结构...</h3>
        <p className="text-muted-foreground mt-2 text-sm flex flex-col items-center gap-1 font-mono">
          <span>构建场景空间拓扑...</span>
          <span>拆解分镜逻辑...</span>
        </p>
      </div>
    );
  }

  // GENERATING_PROMPTS 状态
  if (segment.status === SegmentStatus.GENERATING_PROMPTS) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="relative">
          <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 animate-pulse"></div>
          <Loader2 className="w-16 h-16 text-indigo-500 animate-spin mb-4 relative z-10" />
        </div>
        <h3 className="text-xl font-medium">AI 正在批量生成提示词...</h3>
        <p className="text-muted-foreground mt-2 text-sm flex flex-col items-center gap-1 font-mono">
          <span>为每个分镜定制静态画面...</span>
          <span>渲染即梦风格 Prompt...</span>
        </p>
      </div>
    );
  }

  // DRAFTING 或 COMPLETED 状态
  if (segment.status === SegmentStatus.DRAFTING_SHOTS || segment.status === SegmentStatus.COMPLETED) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* Tab 头部 */}
        <div className="flex-none bg-card border-b px-4 py-3 flex items-center justify-between shadow-sm z-10">
          <div>
            <h2 className="text-lg font-bold truncate max-w-md" title={segment.title}>
              {segment.title}
            </h2>
            <div className="flex items-center gap-4 mt-2">
              <button 
                onClick={() => setActiveTab('topology')} 
                className={cn(
                  "text-xs font-bold uppercase tracking-wider pb-1 border-b-2 transition-all flex items-center gap-1.5",
                  activeTab === 'topology' 
                    ? 'border-amber-500 text-amber-600' 
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Map className="w-3 h-3" /> 空间拓扑
              </button>
              <button 
                onClick={() => setActiveTab('breakdown')} 
                className={cn(
                  "text-xs font-bold uppercase tracking-wider pb-1 border-b-2 transition-all flex items-center gap-1.5",
                  activeTab === 'breakdown' 
                    ? 'border-amber-500 text-amber-600' 
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <TableIcon className="w-3 h-3" /> 分镜脚本
              </button>
              <button 
                onClick={() => segment.status === SegmentStatus.COMPLETED && setActiveTab('rendering')} 
                disabled={segment.status !== SegmentStatus.COMPLETED}
                className={cn(
                  "text-xs font-bold uppercase tracking-wider pb-1 border-b-2 transition-all flex items-center gap-1.5",
                  activeTab === 'rendering' 
                    ? 'border-indigo-500 text-indigo-600' 
                    : 'border-transparent text-muted-foreground',
                  segment.status !== SegmentStatus.COMPLETED && 'opacity-50 cursor-not-allowed'
                )}
              >
                <Image className="w-3 h-3" /> 视觉渲染
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(segment.status === SegmentStatus.DRAFTING_SHOTS || segment.status === SegmentStatus.COMPLETED) && activeTab === 'breakdown' && (
              <Button 
                onClick={() => onBatchGeneratePrompts(segment.id)}
                size="sm"
                variant={segment.status === SegmentStatus.COMPLETED ? 'outline' : 'default'}
              >
                <Wand2 className="w-4 h-4 mr-2" /> 
                {segment.status === SegmentStatus.COMPLETED ? '重新生成 Prompt' : '生成渲染 Prompt'}
              </Button>
            )}
          </div>
        </div>

        {/* Tab 内容 */}
        <div className="flex-grow overflow-hidden">
          {activeTab === 'topology' && segment.sceneMap && (
            <TopologyView 
              sceneMap={segment.sceneMap} 
              onUpdateSceneMap={onUpdateSceneMap} 
            />
          )}
          {activeTab === 'breakdown' && segment.shots && (
            <BreakdownTable 
              shots={segment.shots} 
              onUpdateShot={onUpdateShot} 
              onDeleteShot={onDeleteShot} 
              onReorderShots={onReorderShots} 
              onAddShot={onAddShot} 
            />
          )}
          {activeTab === 'rendering' && segment.shots && segment.sceneMap && (
            <RenderingView 
              shots={segment.shots} 
              sceneMap={segment.sceneMap}
              onRegeneratePrompt={onRegeneratePrompt}
              onEnterFrameWorkspace={() => onEnterFrameWorkspace && onEnterFrameWorkspace(segment.id)}
            />
          )}
        </div>
      </div>
    );
  }

  return null;
};

export default SegmentDetailPanel;

