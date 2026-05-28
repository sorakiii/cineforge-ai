/**
 * 可编辑字段组件
 * 点击后变为输入框，支持单行和多行编辑
 */

import { useState, useEffect, useRef } from 'react';

const EditableField = ({ 
  value, 
  onSave, 
  multiline = false, 
  placeholder = '...', 
  disabled = false,
  className = '',
  transparent = false
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempValue, setTempValue] = useState(value);
  const inputRef = useRef(null);

  useEffect(() => { 
    setTempValue(value); 
  }, [value]);
  
  useEffect(() => { 
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleSave = () => { 
    onSave(tempValue); 
    setIsEditing(false); 
  };
  
  const handleCancel = () => { 
    setTempValue(value); 
    setIsEditing(false); 
  };

  if (isEditing) {
    return (
      <div className="relative w-full h-full min-h-[40px]">
        {multiline ? (
          <textarea
            ref={inputRef}
            value={tempValue}
            onChange={(e) => setTempValue(e.target.value)}
            className="w-full h-full min-h-[80px] bg-white border-2 border-amber-500 rounded p-2 text-sm focus:outline-none resize-none shadow-md z-10 relative"
            placeholder={placeholder}
            onBlur={handleSave}
            onKeyDown={(e) => { 
              if (e.key === 'Enter' && e.metaKey) handleSave(); 
              if (e.key === 'Escape') handleCancel(); 
            }}
          />
        ) : (
          <input
            ref={inputRef}
            value={tempValue}
            onChange={(e) => setTempValue(e.target.value)}
            className="w-full bg-white border-2 border-amber-500 rounded p-1 text-sm focus:outline-none shadow-md z-10 relative"
            placeholder={placeholder}
            onBlur={handleSave}
            onKeyDown={(e) => { 
              if (e.key === 'Enter') handleSave(); 
              if (e.key === 'Escape') handleCancel(); 
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div 
      onClick={() => !disabled && setIsEditing(true)}
      className={`w-full h-full min-h-[32px] cursor-pointer text-sm transition-colors flex items-start ${
        transparent 
          ? 'hover:bg-slate-100/50' 
          : 'hover:bg-amber-50 rounded px-2 py-1'
      } ${!value ? 'text-slate-300 italic' : ''} ${className}`}
    >
      {value || placeholder}
    </div>
  );
};

export default EditableField;

