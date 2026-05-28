/**
 * 分镜管理模块
 * 显示 segments 列表，提供定帧工作台和视频工作台入口
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, Workflow, Video } from 'lucide-react';
import { motion } from 'framer-motion';
import StoryboardSettingsConfig from '@/components/common/StoryboardSettingsConfig';
import AssetWarningDialog from '@/components/common/AssetWarningDialog';

const StoryboardsPanel = ({ segments, projectId }) => {
  const navigate = useNavigate();
  
  // 分镜数据缺失提示对话框状态
  const [showNoShotsWarning, setShowNoShotsWarning] = useState(false);

  /**
   * 进入工作台前检查分镜数据
   * @param {Object} segment - 场次对象
   * @param {string} workspaceType - 工作台类型：'frame-workspace' 或 'video-workspace'
   */
  const handleEnterWorkspace = (segment, workspaceType) => {
    if (!segment.shots || segment.shots.length === 0) {
      setShowNoShotsWarning(true);
      return;
    }
    navigate(`/projects/${projectId}/segments/${segment.id}/${workspaceType}`);
  };

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>分镜管理</CardTitle>
          <CardDescription>创建和管理分镜任务</CardDescription>
        </CardHeader>
        <CardContent>
          {/* 全局配置区域 */}
          <div className="mb-6">
            <StoryboardSettingsConfig />
          </div>
          
          {/* Segments 列表 */}
          <div className="space-y-3">
            {segments && segments.length > 0 ? (
              segments.map((segment, index) => (
                <motion.div
                  key={segment.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="bg-muted/50 hover:bg-muted/70 transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-medium truncate" title={segment.title}>
                            {segment.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleEnterWorkspace(segment, 'frame-workspace')}
                          >
                            <Workflow className="h-4 w-4 mr-1" />
                            进入定帧工作台
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleEnterWorkspace(segment, 'video-workspace')}
                          >
                            <Video className="h-4 w-4 mr-1" />
                            进入视频工作台
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            ) : (
              <Card className="p-8 text-center">
                <CardContent>
                  <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">暂无分镜数据</p>
                </CardContent>
              </Card>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 分镜数据缺失提示对话框 */}
      <AssetWarningDialog
        open={showNoShotsWarning}
        onOpenChange={setShowNoShotsWarning}
        title="分镜数据为空"
        description="当前场次尚未生成分镜脚本，无法进入工作台。请先前往「剧本管理」页面，选择该场次并完成分镜生成。"
        actionText="我知道了"
      />
    </div>
  );
};

export default StoryboardsPanel;
