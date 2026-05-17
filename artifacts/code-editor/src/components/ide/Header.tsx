import { Play, FileCode2 } from "lucide-react";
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
    <header className="h-[40px] border-b border-border bg-[#1c1d22] flex items-center justify-between px-4 shrink-0 shadow-sm z-10">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 bg-primary rounded-[4px] flex items-center justify-center font-bold text-[#1c1d22] text-sm">
            R
          </div>
          <span className="font-semibold text-sm tracking-wide text-foreground">ReplitClone</span>
        </div>
        <div className="h-4 w-px bg-border"></div>
        <input 
          className="bg-transparent border-none outline-none text-sm text-muted-foreground hover:text-foreground focus:text-foreground transition-colors w-48 font-medium placeholder:text-muted-foreground/50"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          placeholder="Untitled Project"
        />
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={onLoadTemplate}
          className="h-7 px-3 text-xs font-semibold rounded-[4px] transition-all bg-[#2b2d31] border-[#3b3d41] hover:bg-[#3b3d41]"
        >
          <FileCode2 className="h-3.5 w-3.5 mr-1.5" />
          Load HTML Template
        </Button>
        <Button 
          size="sm" 
          onClick={onRun} 
          disabled={isPending}
          className="h-7 px-4 text-xs font-bold rounded-[4px] transition-all bg-primary hover:bg-primary/90 text-[#0f1013]"
        >
          <Play className={`h-3.5 w-3.5 mr-1.5 ${isPending ? 'animate-pulse' : 'fill-current'}`} />
          Run
        </Button>
      </div>
    </header>
  );
}
