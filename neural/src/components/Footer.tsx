interface FooterProps {
  hint?: string;
}

export function Footer({ hint }: FooterProps) {
  return (
    <div className="flex items-center justify-between px-4 h-10 border-t border-border/60 text-[12px] text-textMuted shrink-0 bg-transparent">
      {hint ? (
        <span className="text-textMuted/50 text-[11px]">{hint}</span>
      ) : (
        <span />
      )}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-1.5">
          <span className="opacity-90 font-medium text-textMain/80">Open</span>
          <kbd className="flex items-center justify-center min-w-[20px] h-5 px-1 rounded bg-white/10 text-[10px] font-sans font-medium text-textMain shadow-sm">
            ↵
          </kbd>
        </div>
        <div className="flex items-center space-x-1.5 border-l border-white/10 pl-4">
          <span className="opacity-90 font-medium text-textMain/80">Back</span>
          <kbd className="flex items-center justify-center min-w-[20px] h-5 px-1 rounded bg-white/10 text-[10px] font-sans font-medium text-textMain shadow-sm">
            Esc
          </kbd>
        </div>
      </div>
    </div>
  );
}
