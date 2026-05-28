/**
 * 剧本管理模块
 * 用于上传、解析和管理剧本文件，支持分集/分场结构解析
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, FileText, Upload, File } from 'lucide-react';
import { uploadScript, getScript } from '@/api/projects';
import { parseScriptFull } from '@/api/scriptAnalysis';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// 引入 segments 模块
import { SegmentListPanel, SegmentDetailPanel } from '@/components/segments';
import { useSegments } from '@/hooks/useSegments';

// ========== 主组件 ==========
const ScriptPanel = ({ projectId, onUploadSuccess }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  // 文件上传相关状态
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [scriptInfo, setScriptInfo] = useState(null);
  const [scriptContent, setScriptContent] = useState(null);
  const [isLoadingScript, setIsLoadingScript] = useState(false);
  const [isParsingScript, setIsParsingScript] = useState(false);
  const fileInputRef = useRef(null);

  // 使用 segments hook（传入 projectId 以启用自动加载和自动保存）
  const {
    segments,
    selectedSegmentId,
    currentSegment,
    activeTab,
    isLoading: isLoadingSegments,
    setSelectedSegmentId,
    setActiveTab,
    initializeSegments,
    clearSegments,
    handleGenerateSegment,
    handleBatchGeneratePrompts,
    handleRegeneratePrompt,
    handleUpdateShot,
    handleDeleteShot,
    handleReorderShots,
    handleAddShot,
    handleUpdateSceneMap
  } = useSegments(projectId);

  // 加载剧本信息
  const loadScript = useCallback(async () => {
    if (!projectId) return;
    
    setIsLoadingScript(true);
    try {
      const data = await getScript(projectId);
      setScriptInfo(data.info);
      setScriptContent(data.content);
    } catch (error) {
      console.error('加载剧本失败:', error);
      setScriptInfo(null);
      setScriptContent(null);
    } finally {
      setIsLoadingScript(false);
    }
  }, [projectId]);

  // 组件挂载时加载剧本
  useEffect(() => {
    loadScript();
  }, [loadScript]);

  // 处理文件上传
  const handleFileUpload = async (file) => {
    if (!file) return;

    // 验证文件类型
    const allowedTypes = ['.txt', '.md', '.docx'];
    const fileExt = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
    if (!allowedTypes.includes(fileExt)) {
      toast.error('不支持的文件格式，仅支持 .txt、.md 和 .docx 格式');
      return;
    }

    // 验证文件大小（10MB）
    if (file.size > 10 * 1024 * 1024) {
      toast.error('文件大小不能超过 10MB');
      return;
    }

    setIsUploading(true);
    try {
      await uploadScript(projectId, file);
      await loadScript();
      // 清空之前的解析结果
      clearSegments();
      toast.success('剧本上传成功');
      if (onUploadSuccess) {
        onUploadSuccess();
      }
    } catch (error) {
      console.error('上传失败:', error);
      toast.error('上传失败: ' + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  // 处理文件选择
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // 处理拖拽
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  // 格式化文件大小
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  // 格式化日期
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const hasScript = scriptInfo && scriptContent;

  // 处理解析剧本
  const handleParseScript = async () => {
    if (!projectId || !hasScript || !scriptContent?.content) return;
    
    setIsParsingScript(true);
    try {
      // 调用完整解析接口：解析结构 + 提取并保存角色和场景
      const result = await parseScriptFull(projectId, scriptContent.content, {
        extractCharacters: true,
        extractScenes: true
      });
      
      const rawSegments = result.segments || [];
      const characters = result.characters || [];
      const scenes = result.scenes || [];
      
      // 使用 hook 初始化场次
      initializeSegments(rawSegments);
      
      // 刷新角色和场景列表
      queryClient.invalidateQueries({ queryKey: ['characters', projectId] });
      queryClient.invalidateQueries({ queryKey: ['scenes', projectId] });
      
      // 显示成功提示
      const messages = ['剧本解析成功'];
      if (characters.length > 0) {
        messages.push(`已提取 ${characters.length} 个角色`);
      }
      if (scenes.length > 0) {
        messages.push(`已提取 ${scenes.length} 个场景`);
      }
      toast.success(messages.join('，'));
    } catch (error) {
      console.error('解析剧本失败:', error);
      toast.error('解析剧本失败: ' + error.message);
    } finally {
      setIsParsingScript(false);
    }
  };

  // 进入定帧工作台
  const handleEnterFrameWorkspace = (segmentId) => {
    navigate(`/projects/${projectId}/segments/${segmentId}/frame-workspace`);
  };

  return (
    <div className="space-y-6">
      {/* 操作按钮区域 */}
      <div className="flex items-center gap-4">
        <Button 
          onClick={handleParseScript} 
          disabled={isParsingScript || !hasScript}
          variant="default"
        >
          {isParsingScript ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              解析中...
            </>
          ) : (
            <>
              <FileText className="h-4 w-4 mr-2" />
              解析剧本
            </>
          )}
        </Button>
        {!hasScript && (
          <p className="text-sm text-muted-foreground">
            请先上传剧本文件
          </p>
        )}
      </div>

      {/* 文件上传区域 */}
      <Card>
        <CardHeader>
          <CardTitle>剧本管理</CardTitle>
          <CardDescription>上传和解析剧本文件（支持 .txt、.md、.docx 格式）</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 上传区域 */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
              isDragging
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-muted-foreground/50",
              isUploading && "opacity-50 pointer-events-none"
            )}
          >
            {isUploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">上传中...</p>
              </div>
            ) : (
              <>
                <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-sm font-medium mb-2">
                  拖拽文件到此处或点击上传
                </p>
                <p className="text-xs text-muted-foreground mb-4">
                  支持 .txt、.md、.docx 格式，最大 10MB
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  选择文件
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.docx"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </>
            )}
          </div>

          {/* 已上传文件信息 */}
          {scriptInfo && (
            <div className="border rounded-lg p-4 bg-muted/50">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <File className="h-5 w-5 mt-0.5 text-primary" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{scriptInfo.fileName}</p>
                    <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                      <span>大小: {formatFileSize(scriptInfo.size)}</span>
                      <span>上传时间: {formatDate(scriptInfo.uploadedAt)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 剧本内容预览 */}
          {isLoadingScript ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : hasScript && scriptContent?.content ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">剧本预览</h3>
                <span className="text-xs text-muted-foreground">
                  格式: {scriptContent.format?.toUpperCase() || '未知'}
                </span>
              </div>
              <div className="border rounded-lg p-4 bg-muted/30 h-[200px] overflow-y-auto">
                <pre className="whitespace-pre-wrap font-mono text-sm text-foreground">
                  {scriptContent.content}
                </pre>
              </div>
            </div>
          ) : scriptInfo ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              无法读取剧本内容
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* 分集/分场列表 - 左右布局 */}
      {segments.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>分集/分场列表</CardTitle>
              <span className="text-xs text-muted-foreground">
                共 {segments.length} 个场次
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex flex-col lg:flex-row min-h-[600px] lg:h-[700px] border-t">
              {/* 左侧场次列表 */}
              <div className="w-full lg:w-72 h-48 lg:h-full border-b lg:border-b-0 lg:border-r bg-muted/20 flex-shrink-0 overflow-hidden">
                <SegmentListPanel
                  segments={segments}
                  selectedSegmentId={selectedSegmentId}
                  onSelectSegment={setSelectedSegmentId}
                />
              </div>
              
              {/* 右侧详情面板 */}
              <div className="flex-grow overflow-hidden bg-muted/10 min-h-[450px] lg:min-h-0">
                <SegmentDetailPanel
                  segment={currentSegment}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  onGenerateSegment={handleGenerateSegment}
                  onBatchGeneratePrompts={handleBatchGeneratePrompts}
                  onUpdateShot={handleUpdateShot}
                  onDeleteShot={handleDeleteShot}
                  onReorderShots={handleReorderShots}
                  onAddShot={handleAddShot}
                  onUpdateSceneMap={handleUpdateSceneMap}
                  onRegeneratePrompt={handleRegeneratePrompt}
                  onEnterFrameWorkspace={handleEnterFrameWorkspace}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ScriptPanel;
