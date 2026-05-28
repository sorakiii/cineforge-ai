/**
 * 资产缺失提示对话框组件
 * 通用的提示对话框，可在多个页面复用
 */

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AlertTriangle } from 'lucide-react';

/**
 * @param {Object} props
 * @param {boolean} props.open - 控制对话框显示/隐藏
 * @param {function} props.onOpenChange - 状态变化回调
 * @param {string} [props.title='资产库为空'] - 对话框标题
 * @param {string} [props.description] - 对话框内容
 * @param {string} [props.actionText='我知道了'] - 按钮文字
 */
const AssetWarningDialog = ({
  open,
  onOpenChange,
  title = '资产库为空',
  description = '当前项目的角色库和场景库尚未添加任何资产。为获得最佳的定帧生成效果，建议您先前往项目详情页添加角色和场景资产。',
  actionText = '我知道了',
}) => {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <AlertDialogTitle>{title}</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-left">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => onOpenChange(false)}>
            {actionText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default AssetWarningDialog;

