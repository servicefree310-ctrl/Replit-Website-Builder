import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  projectName: string;
  setProjectName: (name: string) => void;
  onRun: () => void;
  isPending: boolean;
}

export function Header({ projectName, setProjectName, onRun, isPending }: HeaderProps) {
  return (
    <header className="h-12 border-b border-border bg-[#101014] flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 bg-primary rounded-[4px] flex items-center justify-center font-bold text-[#101014] text-sm">
            N
          </div>
          <span className="font-semibold text-sm tracking-wide">NEXUS</span>
        </div>
        <div className="h-4 w-px bg-border"></div>
        <input 
          className="bg-transparent border-none outline-none text-sm text-muted-foreground hover:text-foreground focus:text-foreground transition-colors w-48 font-medium"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
        />
      </div>

      <div className="flex items-center gap-3">
        <Button 
          size="sm" 
          onClick={onRun} 
          disabled={isPending}
          className="h-8 px-4 text-xs font-semibold rounded-[4px] transition-all"
        >
          <Play className={`h-3.5 w-3.5 mr-1.5 ${isPending ? 'animate-pulse' : 'fill-current'}`} />
          Run Project
        </Button>
      </div>
    </header>
  );
}
