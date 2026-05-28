import { Link, useLocation } from 'react-router-dom';
import { Home, Film } from 'lucide-react';
import { cn } from '@/lib/utils';
import ThemeToggle from './ThemeToggle';

const MainLayout = ({ children }) => {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
                <Film className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">短剧生产工作台</h1>
                <p className="text-sm text-muted-foreground">一站式 AI 短剧制作平台</p>
              </div>
            </Link>
            <nav className="flex items-center space-x-4">
              <Link
                to="/"
                className={cn(
                  'flex items-center space-x-2 px-3 py-2 rounded-md transition-colors',
                  location.pathname === '/'
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-accent'
                )}
              >
                <Home className="h-4 w-4" />
                <span className="hidden sm:inline">项目列表</span>
              </Link>
              <ThemeToggle />
            </nav>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-4 sm:py-8">
        {children}
      </main>
    </div>
  );
};

export default MainLayout;

