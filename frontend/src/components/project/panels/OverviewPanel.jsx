/**
 * 项目概览模块
 * 用于显示项目的统计信息和快捷入口
 */
import OverviewCards from '@/components/project/OverviewCards';

const OverviewPanel = ({ stats, onCardClick }) => {
  return (
    <div>
      <OverviewCards stats={stats} onCardClick={onCardClick} />
    </div>
  );
};

export default OverviewPanel;

