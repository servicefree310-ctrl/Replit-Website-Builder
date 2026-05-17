import { Play, FileCode2, Loader2, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  projectName: string;
  setProjectName: (name: string) => void;
  onRun: () => void;
  onLoadTemplate: () => void;
  isPending: boolean;
}

export function Header({ projectName, setProjectName, onRun, onLoadTemplate, isPending }: HeaderProps) {
  return (
    <header className="h-[42px] border-b border-border/60 bg-[#0d0e12] flex items-center justify-between px-4 shrink-0 z-10">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 bg-primary rounded-[5px] flex items-center justify-center shadow-sm shadow-primary/30">
            <Code2 className="h-3.5 w-3.5 text-[#0d0e12] stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm tracking-tight text-foreground">
            Nexus<span className="text-primary">IDE</span>
          </span>
        </div>
        <div className="h-3.5 w-px bg-border/50" />
        <input
          className="bg-transparent border-none outline-none text-[12px] text-muted-foreground hover:text-foreground focus:text-foreground transition-colors w-44 font-medium placeholder:text-muted-foreground/40"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          placeholder="Untitled Project"
        />
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={onLoadTemplate}
          className="h-7 px-3 text-[11px] font-medium rounded-[4px] transition-all text-muted-foreground hover:text-foreground hover:bg-white/5 border border-border/40"
        >
          <FileCode2 className="h-3 w-3 mr-1.5 text-muted-foreground" />
          HTML Template
        </Button>
        <Button
          size="sm"
          onClick={onRun}
          disabled={isPending}
          className="h-7 px-4 text-[11px] font-bold rounded-[4px] transition-all bg-primary hover:bg-primary/90 text-[#0d0e12] shadow-sm shadow-primary/20 gap-1.5"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Play className="h-3 w-3 fill-current" />
          )}
          Run
        </Button>
      </div>
    </header>
  );
}
