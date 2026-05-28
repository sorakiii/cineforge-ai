/**
 * 分镜脚本表格
 * 可编辑表格，支持增删改、拖拽排序
 */

import { useState } from 'react';
import { GripVertical, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import EditableField from './EditableField';
import { createEmptyShot } from '@/types/script';

const BreakdownTable = ({ 
  shots, 
  onUpdateShot, 
  onDeleteShot, 
  onReorderShots, 
  onAddShot 
}) => {
  const [draggedIdx, setDraggedIdx] = useState(null);

  const handleDragStart = (e, idx) => {
    setDraggedIdx(idx);
    e.dataTransfer.setData("text/plain", idx.toString());
  };
  
  const handleDrop = (e, dropIdx) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === dropIdx) return;
    onReorderShots(draggedIdx, dropIdx);
    setDraggedIdx(null);
  };

  return (
    <div className="p-4 h-full">
      <ScrollArea className="h-full">
        <div className="border rounded-lg overflow-hidden bg-card shadow-sm">
          <table className="w-full text-left text-sm table-fixed">
            <thead className="bg-muted border-b text-muted-foreground font-bold text-xs">
              <tr>
                <th className="px-1 py-3 w-[32px]"></th>
                <th className="px-1 py-3 w-[40px] text-center">镜号</th>
                <th className="px-2 py-3 w-[60px]">镜头</th>
                <th className="px-2 py-3">画面内容</th>
                <th className="px-2 py-3 w-[15%]">声音/对白</th>
                <th className="px-2 py-3 w-[40px] text-center">时长</th>
                <th className="px-2 py-3 w-[80px]">备注</th>
                <th className="px-1 py-3 w-[36px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y text-xs">
              {shots?.map((shot, idx) => (
                <tr 
                  key={shot.shotId} 
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, idx)}
                  className={`group transition-colors ${
                    draggedIdx === idx ? 'bg-muted' : 'hover:bg-muted/50'
                  }`}
                >
                  <td className="px-1 py-2 text-center cursor-move text-muted-foreground group-hover:text-amber-500">
                    <GripVertical className="w-3 h-3 mx-auto" />
                  </td>
                  <td className="px-1 py-2 text-center font-mono font-bold text-muted-foreground">
                    {shot.shotId}
                  </td>
                  <td className="px-2 py-2 align-top break-words">
                    <EditableField 
                      value={shot.shotSpec} 
                      onSave={(v) => onUpdateShot(idx, { ...shot, shotSpec: v })} 
                      placeholder="特写" 
                    />
                  </td>
                  <td className="px-2 py-2 align-top leading-snug break-words">
                    <EditableField 
                      value={shot.visualContent} 
                      onSave={(v) => onUpdateShot(idx, { ...shot, visualContent: v })} 
                      multiline 
                      placeholder="画面描述..." 
                    />
                  </td>
                  <td className="px-2 py-2 align-top break-words">
                    <EditableField 
                      value={shot.audio} 
                      onSave={(v) => onUpdateShot(idx, { ...shot, audio: v })} 
                      multiline 
                      placeholder="对白..." 
                    />
                  </td>
                  <td className="px-2 py-2 align-top text-center">
                    <EditableField 
                      value={shot.duration} 
                      onSave={(v) => onUpdateShot(idx, { ...shot, duration: v })} 
                      placeholder="2s" 
                    />
                  </td>
                  <td className="px-2 py-2 align-top italic text-muted-foreground break-words">
                    <EditableField 
                      value={shot.notes || ""} 
                      onSave={(v) => onUpdateShot(idx, { ...shot, notes: v })} 
                      placeholder="备注" 
                    />
                  </td>
                  <td className="px-1 py-2 text-center">
                    <button 
                      onClick={() => onDeleteShot(idx)} 
                      className="p-1 text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Button 
            onClick={onAddShot} 
            variant="ghost"
            className="w-full py-4 border-t text-muted-foreground hover:text-amber-600"
          >
            <Plus className="w-4 h-4 mr-2" /> 新增聚焦镜头
          </Button>
        </div>
      </ScrollArea>
    </div>
  );
};

export default BreakdownTable;

