import { FileText, Users, MapPin, Package, Film } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { motion } from 'framer-motion';

const OverviewCards = ({ stats, onCardClick }) => {
  const cards = [
    {
      id: 'script',
      label: '剧本',
      subLabel: '集',
      icon: FileText,
      count: stats?.script || 0,
      color: 'text-blue-600'
    },
    {
      id: 'characters',
      label: '角色',
      subLabel: '个角色',
      icon: Users,
      count: stats?.characters || 0,
      color: 'text-purple-600'
    },
    {
      id: 'scenes',
      label: '场景',
      subLabel: '个场景',
      icon: MapPin,
      count: stats?.scenes || 0,
      color: 'text-green-600'
    },
    {
      id: 'items',
      label: '物品',
      subLabel: '个物品',
      icon: Package,
      count: stats?.items || 0,
      color: 'text-orange-600'
    },
    {
      id: 'storyboards',
      label: '分镜',
      subLabel: '个分镜',
      icon: Film,
      count: stats?.storyboards || 0,
      color: 'text-red-600'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card
              className="cursor-pointer hover:shadow-lg transition-shadow"
              onClick={() => onCardClick(card.id)}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <Icon className={`h-6 w-6 ${card.color}`} />
                </div>
                <div className="text-3xl font-bold mb-1">{card.count}</div>
                <div className="text-sm text-muted-foreground">
                  {card.subLabel}
                </div>
                <div className="text-sm font-medium mt-2">{card.label}</div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};

export default OverviewCards;

