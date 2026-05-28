/**
 * 空间拓扑视图
 * 9宫格布局，支持拖拽角色/道具到不同位置
 */

import { useState } from 'react';
import { Plus, Lightbulb, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { GRID_ZONES, createEmptyNode } from '@/types/script';

const TopologyView = ({ sceneMap, onUpdateSceneMap }) => {
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeType, setNewNodeType] = useState('CHARACTER');
  const [isDraggingOver, setIsDraggingOver] = useState(null);

  const handleDragStart = (e, nodeId) => {
    e.dataTransfer.setData("nodeId", nodeId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = (e, targetGrid) => {
    e.preventDefault();
    setIsDraggingOver(null);
    const nodeId = e.dataTransfer.getData("nodeId");
    
    const updatedNodes = sceneMap.nodes.map(node => {
      if (node.id === nodeId) {
        return { ...node, gridPosition: targetGrid };
      }
      return node;
    });
    
    onUpdateSceneMap({ ...sceneMap, nodes: updatedNodes });
  };

  const handleDragOver = (e, gridId) => {
    e.preventDefault();
    if (isDraggingOver !== gridId) setIsDraggingOver(gridId);
  };
  
  const handleDragLeave = () => {
    setIsDraggingOver(null);
  };

  const handleAddNode = () => {
    if (!newNodeName.trim()) return;
    const newNode = createEmptyNode(newNodeName, newNodeType);
    onUpdateSceneMap({ ...sceneMap, nodes: [...sceneMap.nodes, newNode] });
    setNewNodeName('');
  };

  const handleDeleteNode = (nodeId) => {
    if (confirm("确认移除此元素？")) {
      const updatedNodes = sceneMap.nodes.filter(n => n.id !== nodeId);
      onUpdateSceneMap({ ...sceneMap, nodes: updatedNodes });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 h-full min-h-[650px]">
      {/* 左侧面板 */}
      <div className="lg:col-span-3 space-y-6 flex flex-col h-full">
        {/* 添加元素 */}
        <div className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-muted-foreground font-bold uppercase text-xs tracking-wider">
            <Plus className="w-4 h-4" /> 添加画布元素
          </div>
          <div className="space-y-3">
            <Input 
              value={newNodeName}
              onChange={(e) => setNewNodeName(e.target.value)}
              placeholder="如：秦大山、木盆"
            />
            <div className="flex gap-2">
              <Button 
                variant={newNodeType === 'CHARACTER' ? 'default' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={() => setNewNodeType('CHARACTER')}
              >
                角色
              </Button>
              <Button 
                variant={newNodeType === 'PROP' ? 'default' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={() => setNewNodeType('PROP')}
              >
                道具
              </Button>
            </div>
            <Button 
              onClick={handleAddNode}
              disabled={!newNodeName.trim()}
              className="w-full"
            >
              置入场景
            </Button>
          </div>
        </div>

        {/* 场景描述 */}
        <div className="bg-card p-5 rounded-xl border shadow-sm space-y-4 flex-grow">
          <div className="flex items-center gap-2 text-muted-foreground font-bold uppercase text-xs tracking-wider">
            <Lightbulb className="w-4 h-4" /> 场景全局描述
          </div>
          <Textarea 
            className="min-h-[150px] resize-none"
            value={sceneMap.layoutDescription || ''}
            onChange={(e) => onUpdateSceneMap({...sceneMap, layoutDescription: e.target.value})}
            placeholder="在此描述整体环境空间..."
          />
        </div>
      </div>

      {/* 右侧9宫格 */}
      <div className="lg:col-span-9 h-full flex flex-col">
        <div className="bg-slate-800 dark:bg-slate-900 rounded-xl p-8 shadow-inner border border-slate-700 h-full flex items-center justify-center">
          <div className="grid grid-cols-3 gap-4 aspect-[4/3] w-full max-w-4xl">
            {GRID_ZONES.map((zone) => {
              const nodes = sceneMap.nodes?.filter(n => n.gridPosition === zone.id) || [];
              const isOver = isDraggingOver === zone.id;
              return (
                <div 
                  key={zone.id} 
                  onDragOver={(e) => handleDragOver(e, zone.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, zone.id)}
                  className={`relative rounded-xl border-2 flex flex-col items-center p-3 transition-all duration-200 min-h-[120px] ${
                    isOver 
                      ? 'bg-amber-500/20 border-amber-400 scale-[1.02]' 
                      : 'bg-slate-700/50 border-slate-600'
                  }`}
                >
                  <div className="text-[10px] text-slate-500 uppercase font-bold mb-3 tracking-widest">
                    {zone.label}
                  </div>
                  <div className="flex flex-wrap gap-2 w-full justify-center">
                    {nodes.length > 0 ? nodes.map((node) => (
                      <div 
                        key={node.id} 
                        draggable 
                        onDragStart={(e) => handleDragStart(e, node.id)} 
                        className={`relative group cursor-move text-xs px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 border transition-all ${
                          node.type === 'CHARACTER' 
                            ? 'bg-indigo-600 text-white border-indigo-400' 
                            : 'bg-amber-600 text-white border-amber-400'
                        }`}
                      >
                        <span className="font-bold">{node.name}</span>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDeleteNode(node.id); }} 
                          className="w-4 h-4 rounded-full bg-white/20 hover:bg-red-500 flex items-center justify-center transition-colors"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    )) : (
                      <div className="text-slate-600/30 text-[9px] font-bold select-none">可拖拽至此</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-4 flex gap-4 text-[10px] text-muted-foreground font-bold uppercase justify-center">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-indigo-500"></div> 角色节点
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div> 核心道具
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopologyView;

