import { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';

export interface CommandItemProps {
  id: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  iconUrl?: string;
  active: boolean;
  onMouseEnter: () => void;
  onClick: () => void;
}

export function CommandItem({ title, subtitle, icon: Icon, iconUrl, active, onMouseEnter, onClick }: CommandItemProps) {
  return (
    <div
      onMouseEnter={onMouseEnter}
      onClick={onClick}
      className={cn(
        "flex items-center justify-between px-3 h-12 rounded-lg cursor-pointer transition-none select-none",
        active ? "bg-surfaceHover text-textMain" : "bg-transparent text-textMain/90"
      )}
    >
      <div className="flex items-center space-x-3 overflow-hidden">
        <div className="flex items-center justify-center text-textMain/70 w-5 h-5 shrink-0 rounded overflow-hidden">
          {iconUrl ? (
            <img src={iconUrl} alt={title} className="w-full h-full object-cover" />
          ) : (
            <Icon size={16} strokeWidth={2} />
          )}
        </div>
        <div className="flex items-center">
          <span className="text-[14px] font-medium tracking-tight truncate">{title}</span>
          {subtitle && (
            <span className="text-[13px] text-textMuted truncate font-normal ml-3">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
