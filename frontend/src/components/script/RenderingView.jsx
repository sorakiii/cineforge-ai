/**
 * 渲染提示词视图
 * 显示生成的提示词，支持复制和重新生成
 */

import { useState } from 'react';
import { RefreshCw, ChevronDown, ChevronRight, Loader2, ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import StoryboardSettingsConfig from '@/components/common/StoryboardSettingsConfig';

const RenderingView = ({ shots, sceneMap, onRegeneratePrompt, onEnterFrameWorkspace }) => {
  // 管理每个 shot 的结构化提示词块展开状态
  const [expandedBlocks, setExpandedBlocks] = useState({});
  // 管理正在重新生成的 shot ID
  const [regeneratingShots, setRegeneratingShots] = useState(new Set());

  const toggleBlock = (shotId) => {
    setExpandedBlocks(prev => ({
      ...prev,
      [shotId]: !prev[shotId]
    }));
  };

  const hasStructuredBlocks = (shot) => {
    return !!(shot.renderPrompt?.styleBlock || 
             shot.renderPrompt?.perspectiveBlock || 
             shot.renderPrompt?.objectsBlock || 
             shot.renderPrompt?.charactersBlock || 
             shot.renderPrompt?.spatialRelationBlock);
  };

  const handleRegeneratePrompt = async (shot, shotIndex) => {
    if (regeneratingShots.has(shot.shotId)) return;
    
    setRegeneratingShots(prev => new Set(prev).add(shot.shotId));
    
    try {
      await onRegeneratePrompt(shot, shotIndex);
      toast.success('提示词重新生成成功');
    } catch (error) {
      console.error("重新生成提示词失败:", error);
      toast.error('重新生成提示词失败，请重试');
    } finally {
      setRegeneratingShots(prev => {
        const newSet = new Set(prev);
        newSet.delete(shot.shotId);
        return newSet;
      });
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="p-6 max-w-5xl mx-auto">
        {/* 分镜配置 */}
        <div className="mb-6">
          <StoryboardSettingsConfig />
        </div>
        
        {/* 进入定帧工作台按钮 */}
        {onEnterFrameWorkspace && (
          <div className="mb-6">
            <Button 
              onClick={onEnterFrameWorkspace}
              size="lg"
              className="w-full"
            >
              <ImagePlus className="w-5 h-5 mr-2" /> 进入定帧工作台
            </Button>
          </div>
        )}
        
        {/* Shots 列表 */}
        <div className="grid grid-cols-1 gap-8">
        {shots?.map((shot, shotIndex) => {
          const isExpanded = expandedBlocks[shot.shotId] || false;
          const hasBlocks = hasStructuredBlocks(shot);
          const isRegenerating = regeneratingShots.has(shot.shotId);

          return (
            <div key={shot.shotId} className="bg-card border rounded-xl overflow-hidden shadow-sm flex flex-col">
              {/* 头部 */}
              <div className="bg-muted px-6 py-4 border-b flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold bg-slate-800 text-white px-3 py-1 rounded text-sm">
                    #{shot.shotId}
                  </span>
                  <span className="text-sm font-bold text-muted-foreground">{shot.shotSpec}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    size="sm"
                    variant="default"
                    onClick={() => handleRegeneratePrompt(shot, shotIndex)}
                    disabled={isRegenerating}
                  >
                    {isRegenerating ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-2 animate-spin" /> 重新生成中...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3 h-3 mr-2" /> 重新生成
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 内容 */}
              <div className="p-8 space-y-6">
                {/* 导演分镜描述 */}
                <div>
                  <span className="inline-block px-2 py-1 bg-muted text-muted-foreground text-[10px] font-bold uppercase tracking-wider rounded mb-3">
                    导演分镜聚焦描述
                  </span>
                  <p className="text-foreground text-base leading-relaxed font-serif pl-4 border-l-2 border-muted italic">
                    {shot.visualContent}
                  </p>
                </div>
                
                {/* 结构化提示词块（可点击展开/折叠） */}
                {hasBlocks && (
                  <div className="space-y-2">
                    <button
                      onClick={() => toggleBlock(shot.shotId)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 rounded-lg border border-indigo-200 dark:border-indigo-800 transition-colors group"
                    >
                      <span className="inline-flex items-center gap-2 px-2 py-1 text-indigo-500 text-[10px] font-bold uppercase tracking-wider rounded">
                        结构化提示词块
                      </span>
                      {isExpanded 
                        ? <ChevronDown className="w-4 h-4 text-indigo-500" />
                        : <ChevronRight className="w-4 h-4 text-indigo-500" />
                      }
                    </button>
                    
                    {isExpanded && (
                      <div className="space-y-3 pl-2">
                        {shot.renderPrompt?.styleBlock && (
                          <div className="bg-blue-50 dark:bg-blue-950/30 p-3 rounded border border-blue-100 dark:border-blue-900">
                            <div className="text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">🎨 画面风格</div>
                            <div className="text-foreground text-sm leading-6">{shot.renderPrompt.styleBlock}</div>
                          </div>
                        )}
                        
                        {shot.renderPrompt?.perspectiveBlock && (
                          <div className="bg-purple-50 dark:bg-purple-950/30 p-3 rounded border border-purple-100 dark:border-purple-900">
                            <div className="text-xs font-bold text-purple-600 dark:text-purple-400 mb-1">📷 视角</div>
                            <div className="text-foreground text-sm leading-6">{shot.renderPrompt.perspectiveBlock}</div>
                          </div>
                        )}
                        
                        {shot.renderPrompt?.objectsBlock && (
                          <div className="bg-green-50 dark:bg-green-950/30 p-3 rounded border border-green-100 dark:border-green-900">
                            <div className="text-xs font-bold text-green-600 dark:text-green-400 mb-1">🏠 物体元素</div>
                            <div className="text-foreground text-sm leading-6">{shot.renderPrompt.objectsBlock}</div>
                          </div>
                        )}
                        
                        {shot.renderPrompt?.charactersBlock && (
                          <div className="bg-orange-50 dark:bg-orange-950/30 p-3 rounded border border-orange-100 dark:border-orange-900">
                            <div className="text-xs font-bold text-orange-600 dark:text-orange-400 mb-1">👥 人物</div>
                            <div className="text-foreground text-sm leading-6">{shot.renderPrompt.charactersBlock}</div>
                          </div>
                        )}
                        
                        {shot.renderPrompt?.spatialRelationBlock && (
                          <div className="bg-teal-50 dark:bg-teal-950/30 p-3 rounded border border-teal-100 dark:border-teal-900">
                            <div className="text-xs font-bold text-teal-600 dark:text-teal-400 mb-1">📍 位置关系</div>
                            <div className="text-foreground text-sm leading-6">{shot.renderPrompt.spatialRelationBlock}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                
                {/* 完整提示词 */}
                <div>
                  <span className="inline-block px-2 py-1 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500 text-[10px] font-bold uppercase tracking-wider rounded mb-3">
                    AI 渲染提示词（完整版）
                  </span>
                  <div className="text-foreground text-sm leading-8 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 rounded-lg border border-indigo-100 dark:border-indigo-900 whitespace-pre-wrap">
                    {shot.renderPrompt?.fullPrompt || "等待生成..."}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        </div>
      </div>
    </ScrollArea>
  );
};

export default RenderingView;

