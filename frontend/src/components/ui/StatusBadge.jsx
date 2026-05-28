import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, XCircle, Clock, AlertCircle, Eye } from "lucide-react";
import { cn } from "@/lib/utils";

const statusConfig = {
  // 通用状态
  queued: { label: "排队中", icon: Clock, variant: "secondary", color: "bg-slate-100 text-slate-700" },
  generating: { label: "生成中", icon: Loader2, variant: "default", color: "bg-blue-100 text-blue-700", spin: true },
  running: { label: "处理中", icon: Loader2, variant: "default", color: "bg-blue-100 text-blue-700", spin: true },
  success: { label: "成功", icon: CheckCircle2, variant: "default", color: "bg-green-100 text-green-700" },
  done: { label: "已完成", icon: CheckCircle2, variant: "default", color: "bg-green-100 text-green-700" },
  failed: { label: "失败", icon: XCircle, variant: "destructive", color: "bg-red-100 text-red-700" },
  canceled: { label: "已取消", icon: XCircle, variant: "secondary", color: "bg-gray-100 text-gray-500" },
  
  // 人物特殊状态
  need_views: { label: "三视图未生成", icon: Eye, variant: "outline", color: "bg-amber-100 text-amber-700" },
  
  // 场景特殊状态
  need_angles: { label: "多角度图未生成", icon: Eye, variant: "outline", color: "bg-amber-100 text-amber-700" },
  
  // 脚本状态
  uploading: { label: "上传中", icon: Loader2, variant: "default", color: "bg-blue-100 text-blue-700", spin: true },
  parsing: { label: "解析中", icon: Loader2, variant: "default", color: "bg-blue-100 text-blue-700", spin: true },
  parsed: { label: "解析完成", icon: CheckCircle2, variant: "default", color: "bg-green-100 text-green-700" },
  
  // 项目状态
  draft: { label: "草稿", icon: Clock, variant: "secondary", color: "bg-slate-100 text-slate-600" },
  script_uploaded: { label: "剧本已上传", icon: CheckCircle2, variant: "outline", color: "bg-blue-100 text-blue-700" },
  characters_extracted: { label: "人物已提取", icon: CheckCircle2, variant: "outline", color: "bg-purple-100 text-purple-700" },
  scenes_extracted: { label: "场景已提取", icon: CheckCircle2, variant: "outline", color: "bg-indigo-100 text-indigo-700" },
  shots_generated: { label: "分镜已生成", icon: CheckCircle2, variant: "outline", color: "bg-cyan-100 text-cyan-700" },
  stills_generating: { label: "定帧生成中", icon: Loader2, variant: "default", color: "bg-orange-100 text-orange-700", spin: true },
  stills_done: { label: "定帧完成", icon: CheckCircle2, variant: "default", color: "bg-green-100 text-green-700" },
  videos_generating: { label: "视频生成中", icon: Loader2, variant: "default", color: "bg-pink-100 text-pink-700", spin: true },
  video_done: { label: "视频完成", icon: CheckCircle2, variant: "default", color: "bg-green-100 text-green-700" },
  completed: { label: "已完成", icon: CheckCircle2, variant: "default", color: "bg-emerald-100 text-emerald-700" },
  
  // 分镜状态
  ready: { label: "就绪", icon: CheckCircle2, variant: "outline", color: "bg-green-100 text-green-700" },
};

export default function StatusBadge({ status, className, showIcon = true }) {
  const config = statusConfig[status] || { label: status, icon: AlertCircle, color: "bg-gray-100 text-gray-600" };
  const Icon = config.icon;
  
  return (
    <Badge 
      variant={config.variant}
      className={cn(
        "gap-1.5 font-medium px-2.5 py-0.5",
        config.color,
        className
      )}
    >
      {showIcon && <Icon className={cn("h-3 w-3", config.spin && "animate-spin")} />}
      {config.label}
    </Badge>
  );
}