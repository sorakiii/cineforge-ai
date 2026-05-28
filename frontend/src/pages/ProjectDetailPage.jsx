import { useParams, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useProject } from '@/hooks/useProjects';
import { useCharacters, useScenes, useItems } from '@/hooks/useAssets';
import { useSegments } from '@/hooks/useSegments';
import { Loader2, Film, Image, Video, Users, MapPin, Package } from 'lucide-react';
import { cn } from '@/lib/utils';
import ProjectSidebar from '@/components/project/ProjectSidebar';
import {
  ScriptPanel,
  CharactersPanel,
  ScenesPanel,
  ItemsPanel,
  StoryboardsPanel,
  FramesPanel,
  VideosPanel
} from '@/components/project/panels';

const ProjectDetailPage = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: project, isLoading } = useProject(id);
  const { data: characters } = useCharacters(id);
  const { data: scenes } = useScenes(id);
  const { data: items } = useItems(id);
  const { segments } = useSegments(id);
  
  // 从 URL 查询参数读取 activeTab，默认为 script（剧集管理）
  const activeTab = searchParams.get('tab') || 'script';

  // 判断当前激活的顶级标签
  const getActiveMainTab = () => {
    if (activeTab === 'script') {
      return 'script';
    }
    if (activeTab === 'characters' || activeTab === 'scenes' || activeTab === 'items') {
      return 'script-settings';
    }
    if (activeTab === 'storyboards' || activeTab === 'frames' || activeTab === 'videos') {
      return 'storyboard-settings';
    }
    return 'script';
  };

  const activeMainTab = getActiveMainTab();

  // 子标签页配置
  const subTabsConfig = {
    'script-settings': [
      { id: 'characters', label: '人物库', icon: Users },
      { id: 'scenes', label: '场景库', icon: MapPin },
      { id: 'items', label: '道具库', icon: Package }
    ],
    'storyboard-settings': [
      { id: 'storyboards', label: '分镜制作', icon: Film },
      { id: 'frames', label: '定帧延展', icon: Image },
      { id: 'videos', label: '视频生成', icon: Video }
    ]
  };

  // 当顶级标签变化时，自动切换到第一个子标签
  useEffect(() => {
    const validScriptTabs = ['characters', 'scenes', 'items'];
    const validStoryboardTabs = ['storyboards', 'frames', 'videos'];
    
    if (activeMainTab === 'script-settings' && !validScriptTabs.includes(activeTab)) {
      setSearchParams({ tab: 'characters' }, { replace: true });
    } else if (activeMainTab === 'storyboard-settings' && !validStoryboardTabs.includes(activeTab)) {
      setSearchParams({ tab: 'storyboards' }, { replace: true });
    }
  }, [activeMainTab, activeTab, setSearchParams]);

  const handleUploadSuccess = () => {
    // 上传成功后可以执行一些操作
    console.log('剧本上传成功');
  };

  // 切换 tab 时更新 URL 查询参数
  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  // 获取当前应该显示的子标签页
  const currentSubTabs = subTabsConfig[activeMainTab];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return <div>项目不存在</div>;
  }

  // 渲染内容区域
  const renderContent = () => {
    switch (activeTab) {
      case 'script':
        return (
          <ScriptPanel
            projectId={id}
            onUploadSuccess={handleUploadSuccess}
          />
        );
      case 'characters':
        return <CharactersPanel characters={characters} projectId={id} />;
      case 'scenes':
        return <ScenesPanel scenes={scenes} projectId={id} />;
      case 'items':
        return <ItemsPanel items={items} projectId={id} />;
      case 'storyboards':
        return <StoryboardsPanel segments={segments} projectId={id} />;
      case 'frames':
        return <FramesPanel projectId={id} />;
      case 'videos':
        return <VideosPanel projectId={id} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* 左侧导航栏 */}
      <ProjectSidebar 
        project={project} 
        activeTab={activeTab} 
        onTabChange={handleTabChange}
      />

      {/* 主内容区 */}
      <div className="flex-1 overflow-y-auto">
        <div className="container mx-auto px-6 py-6">
          {/* 标题和简介 */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold mb-2">{project.name}</h1>
            {project.description && (
              <p className="text-muted-foreground">{project.description}</p>
            )}
          </div>

          {/* 子标签页切换 - 仅在需要时显示 */}
          {currentSubTabs && currentSubTabs.length > 0 && (
            <div className="mb-6 border-b">
              <div className="flex items-center gap-4">
                {currentSubTabs.map((subTab) => {
                  const SubIcon = subTab.icon;
                  const isSubActive = activeTab === subTab.id;
                  return (
                    <button
                      key={subTab.id}
                      onClick={() => handleTabChange(subTab.id)}
                      className={cn(
                        'flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px',
                        isSubActive
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30'
                      )}
                    >
                      <SubIcon className="h-4 w-4" />
                      <span>{subTab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 内容区域 */}
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailPage;
