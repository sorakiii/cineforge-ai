import { useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Settings,
  Film,
  ArrowLeft
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const ProjectSidebar = ({ project, activeTab, onTabChange }) => {
  const navigate = useNavigate();
  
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

  const menuItems = [
    { 
      id: 'script', 
      label: '剧集管理', 
      icon: FileText 
    },
    { 
      id: 'script-settings', 
      label: '剧本设置', 
      icon: Settings
    },
    { 
      id: 'storyboard-settings', 
      label: '分镜制作', 
      icon: Film
    }
  ];

  const handleItemClick = (itemId) => {
    // 点击顶级标签时，切换到对应的第一个子标签
    if (itemId === 'script-settings') {
      onTabChange('characters');
    } else if (itemId === 'storyboard-settings') {
      onTabChange('storyboards');
    } else {
      onTabChange(itemId);
    }
  };

  return (
    <div className="w-64 border-r bg-background h-screen flex flex-col">
      {/* 返回项目列表 */}
      <div className="p-4 border-b">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="w-full justify-start"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          返回项目列表
        </Button>
      </div>

      {/* 项目名称 */}
      {project && (
        <div className="p-4 border-b">
          <h2 className="font-semibold text-lg truncate">{project.name}</h2>
        </div>
      )}

      {/* 导航菜单 - 三个平级标签页 */}
      <nav className="flex-1 overflow-y-auto p-4">
        <div className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMainTab === item.id;
            
            return (
              <Button
                key={item.id}
                variant={isActive ? 'secondary' : 'ghost'}
                className={cn(
                  'w-full justify-start',
                  isActive && 'bg-accent font-medium'
                )}
                onClick={() => handleItemClick(item.id)}
              >
                <Icon className="h-4 w-4 mr-2" />
                <span>{item.label}</span>
              </Button>
            );
          })}
        </div>
      </nav>

      {/* 版本信息 */}
      <div className="p-4 border-t text-xs text-muted-foreground text-center">
        短剧生产工作台v1.0
      </div>
    </div>
  );
};

export default ProjectSidebar;

