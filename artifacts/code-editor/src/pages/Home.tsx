import { useIdeState } from "@/hooks/useIdeState";
import { Header } from "@/components/ide/Header";
import { Sidebar } from "@/components/ide/Sidebar";
import { EditorArea } from "@/components/ide/EditorArea";
import { RightPanel } from "@/components/ide/RightPanel";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { useEffect, useState } from "react";
import { useRunCode, useGetSupportedLanguages } from "@workspace/api-client-react";

export type ConsoleOutput = { stdout: string; stderr: string; status?: string; exitCode?: number | null; time?: string | null };

export default function Home() {
  const ide = useIdeState();
  
  const [output, setOutput] = useState<ConsoleOutput | null>(null);

  const runCode = useRunCode();
  const { data: languages = [] } = useGetSupportedLanguages();

  useEffect(() => {
    document.documentElement.classList.add("dark");
    return () => document.documentElement.classList.remove("dark");
  }, []);

  const handleRun = () => {
    if (!ide.state.activeFile) return;
    const file = ide.state.files[ide.state.activeFile];
    if (!file) return;
    
    runCode.mutate({ data: { code: file.content, language: file.language } }, {
      onSuccess: (result) => {
        setOutput(result as ConsoleOutput);
      }
    });
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background text-foreground overflow-hidden font-sans">
      <Header 
        projectName={ide.state.projectName} 
        setProjectName={ide.setProjectName} 
        onRun={handleRun}
        isPending={runCode.isPending}
      />
      
      <div className="flex-1 flex overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          
          <ResizablePanel defaultSize={15} minSize={12} maxSize={25} className="bg-[#101014] flex flex-col border-r border-border">
            <Sidebar ide={ide} languages={languages} />
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          <ResizablePanel defaultSize={55} minSize={30} className="bg-[#0a0a0c] flex flex-col">
            <EditorArea ide={ide} languages={languages} />
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          <ResizablePanel defaultSize={30} minSize={20} maxSize={45} className="bg-[#101014] flex flex-col">
            <RightPanel ide={ide} languages={languages} output={output} setOutput={setOutput} onRun={handleRun} isRunning={runCode.isPending} />
          </ResizablePanel>

        </ResizablePanelGroup>
      </div>
    </div>
  );
}
