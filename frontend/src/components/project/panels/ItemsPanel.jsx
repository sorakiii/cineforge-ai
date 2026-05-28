/**
 * 道具库模块
 * 用于管理项目中的道具资产，支持从剧本提取和手动添加
 */
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Package, Sparkles, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import ExtractAssetDialog from '../dialogs/ExtractAssetDialog';
import AddAssetDialog from '../dialogs/AddAssetDialog';
import { useExtractItems, useAddItems } from '@/hooks/useAssets';

const ItemsPanel = ({ items, projectId }) => {
  const [extractDialogOpen, setExtractDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  
  const extractItems = useExtractItems();
  const addItems = useAddItems();

  return (
    <div className="space-y-4">
      {/* 操作按钮 */}
      <div className="flex gap-2">
        <Button onClick={() => setExtractDialogOpen(true)}>
          <Sparkles className="h-4 w-4 mr-2" />
          从剧本提取
        </Button>
        <Button onClick={() => setAddDialogOpen(true)} variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          添加
        </Button>
      </div>

      {/* 道具列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items && items.length > 0 ? (
          items.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle>{item.name}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          ))
        ) : (
          <Card className="p-8 text-center col-span-full">
            <CardContent>
              <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">暂无物品数据</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 提取弹窗 */}
      <ExtractAssetDialog
        open={extractDialogOpen}
        onOpenChange={setExtractDialogOpen}
        projectId={projectId}
        extractFn={extractItems}
        addFn={addItems}
        type="item"
      />

      {/* 添加弹窗 */}
      <AddAssetDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        projectId={projectId}
        addFn={addItems}
        type="item"
      />
    </div>
  );
};

export default ItemsPanel;

