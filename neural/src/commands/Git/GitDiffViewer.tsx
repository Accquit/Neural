import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { FileEdit, CheckCircle2 } from 'lucide-react';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { AIService } from '../../core/ai/AIService';
import { Loader2, Sparkles, X } from 'lucide-react';

interface DiffLine {
  old_line: number | null;
  new_line: number | null; 
  line_type: string;
  content: string;
}

interface GitDiffViewerProps {
  repoPath: string;
  filePath: string;
  isStaged: boolean;
}

export function GitDiffViewer({ repoPath, filePath, isStaged }: GitDiffViewerProps) {
  const [lines, setLines] = useState<DiffLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExplainOpen, setIsExplainOpen] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  
  const { pop } = useNavigation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const aiScrollRef = useRef<HTMLDivElement>(null);

  const handleExplain = async (currentLines: DiffLine[]) => {
    if (isExplainOpen && explanation) {
      setIsExplainOpen(false);
      return;
    }
    
    setIsExplainOpen(true);
    if (!explanation && !isExplaining) {
      setIsExplaining(true);
      try {
        const diffString = currentLines.map(l => {
          let marker = l.line_type === 'added' ? '+' : l.line_type === 'removed' ? '-' : ' ';
          return `${marker} ${l.content.trimEnd()}`;
        }).join('\n');

        const prompt = `You are an expert software engineer. Review the following code diff. 
Explain what changed, why someone might have made this change, potential risks, and any obvious bugs or edge cases. 
Be concise and format your response as a code review. Do not simply summarize line-by-line.

File: ${filePath}
Diff:
${diffString}`;
        
        const response = await AIService.generateText(prompt);
        // The API returns JSON string because of GeminiProvider, let's attempt to parse it if it looks like JSON.
        // Or if we removed the JSON mime type, it might be raw text.
        let finalExplanation = response.text;
        try {
          const parsed = JSON.parse(response.text);
          if (parsed.summary || parsed.text) {
             finalExplanation = parsed.summary || parsed.text;
          }
        } catch(e) {}
        
        setExplanation(finalExplanation);
      } catch (err: any) {
        setExplanation("Failed to get explanation: " + err.message);
      } finally {
        setIsExplaining(false);
      }
    }
  };

  useEffect(() => {
    async function loadDiff() {
      try {
        const diff = await invoke<DiffLine[]>('get_file_diff', { repoPath, filePath, isStaged });
        setLines(diff);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDiff();
  }, [repoPath, filePath, isStaged]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If AI panel is open and focused or user wants to close
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isExplainOpen) {
          setIsExplainOpen(false);
        } else {
          pop();
        }
        return;
      }
      
      if (e.ctrlKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        handleExplain(lines);
        return;
      }

      if (!scrollRef.current) return;
      const el = scrollRef.current;
      const scrollAmount = 60;
      const fastScrollAmount = 300;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        el.scrollBy({ top: scrollAmount });
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        el.scrollBy({ top: -scrollAmount });
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        el.scrollBy({ top: fastScrollAmount });
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        el.scrollBy({ top: -fastScrollAmount });
      }
    };
    
    // Use capture phase to prevent GitStatus from swallowing events if it's still mounted
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [pop, isExplainOpen, lines, isExplaining, explanation]);

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center justify-between px-4 h-[52px] border-b border-border/60 shrink-0 mt-1">
        <div className="flex items-center gap-3">
          {isStaged ? (
            <CheckCircle2 size={16} strokeWidth={2} className="text-emerald-400 shrink-0" />
          ) : (
            <FileEdit size={16} strokeWidth={2} className="text-amber-400 shrink-0" />
          )}
          <span className="text-[13px] font-semibold text-textMain/80 truncate max-w-[400px]">
            {filePath}
          </span>
        </div>
        <div className="text-[11px] font-medium px-2 py-1 bg-white/5 border border-white/10 rounded">
          {isStaged ? 'Staged' : 'Modified'}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Diff Side */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-4 text-[13px] font-mono leading-[1.4] whitespace-pre">
          {isLoading ? (
            <div className="text-textMuted text-center mt-12 animate-pulse">Loading diff...</div>
          ) : lines.length === 0 ? (
            <div className="text-textMuted text-center mt-12">No changes found.</div>
          ) : (
            <div className="bg-black/20 border border-white/5 rounded-lg overflow-hidden py-2 shadow-inner">
              {lines.map((line, idx) => {
                const isAdded = line.line_type === 'added';
                const isRemoved = line.line_type === 'removed';
                let bgColor = 'bg-transparent';
                let textColor = 'text-textMain/80';
                let marker = ' ';

                if (isAdded) {
                  bgColor = 'bg-emerald-500/10';
                  textColor = 'text-emerald-300';
                  marker = '+';
                } else if (isRemoved) {
                  bgColor = 'bg-rose-500/10';
                  textColor = 'text-rose-300';
                  marker = '-';
                }

                return (
                  <div key={idx} className={`flex ${bgColor} hover:bg-white/5`}>
                    <div className="w-10 text-right pr-3 select-none text-textMuted/40 border-r border-white/5 flex flex-col justify-start text-[11px] pt-0.5">
                      {line.old_line || ' '}
                    </div>
                    <div className="w-10 text-right pr-3 select-none text-textMuted/40 border-r border-white/5 flex flex-col justify-start bg-white/[0.02] text-[11px] pt-0.5">
                      {line.new_line || ' '}
                    </div>
                    <div className={`w-8 text-center select-none ${textColor} font-bold`}>{marker}</div>
                    <div className={`flex-1 ${textColor}`}>{line.content.replace(/\r?\n$/, '') || ' '}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Explanation Panel */}
        {isExplainOpen && (
          <div className="w-[380px] flex flex-col border-l border-white/10 bg-black/10 shrink-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-purple-400" />
                <span className="text-[12px] font-semibold text-textMain">AI Code Review</span>
              </div>
              <button onClick={() => setIsExplainOpen(false)} className="text-textMuted hover:text-textMain">
                <X size={14} />
              </button>
            </div>
            <div ref={aiScrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-4 text-[13px] text-textMain/90 leading-relaxed whitespace-pre-wrap">
              {isExplaining ? (
                <div className="flex flex-col items-center justify-center h-40 text-textMuted/80 gap-3">
                  <Loader2 size={24} className="animate-spin text-purple-400/70" />
                  <span>Analyzing diff...</span>
                </div>
              ) : explanation ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  {explanation}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <Footer hint="Esc: back/close AI • j/k: scroll • Ctrl+E: explain changes" />
    </div>
  );
}
