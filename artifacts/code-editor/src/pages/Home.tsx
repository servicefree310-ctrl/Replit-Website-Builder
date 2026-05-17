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
  const [activeRightTab, setActiveRightTab] = useState<"ai" | "output" | "preview">("ai");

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
    
    // Auto-switch to output tab
    setActiveRightTab("output");

    runCode.mutate({ data: { code: file.content, language: file.language } }, {
      onSuccess: (result) => {
        setOutput(result as ConsoleOutput);
      }
    });
  };

  const handleLoadHtmlTemplate = () => {
    ide.generateProjectFiles([
      { path: "index.html", content: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>HTML Template</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <div class="container">\n    <h1>Hello World</h1>\n    <p>This is a live web preview.</p>\n  </div>\n  <script src="script.js"></script>\n</body>\n</html>`, language: "html" },
      { path: "style.css", content: `body {\n  font-family: sans-serif;\n  background: #111;\n  color: #fff;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 100vh;\n  margin: 0;\n}\n.container {\n  text-align: center;\n  padding: 2rem;\n  border: 1px solid #333;\n  border-radius: 8px;\n  background: #222;\n}\nh1 {\n  color: #2e8b57;\n}`, language: "css" },
      { path: "script.js", content: `console.log("Template loaded successfully!");`, language: "javascript" }
    ], "index.html");
    setActiveRightTab("preview");
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background text-foreground overflow-hidden font-sans">
      <Header 
        projectName={ide.state.projectName} 
        setProjectName={ide.setProjectName} 
        onRun={handleRun}
        onLoadTemplate={handleLoadHtmlTemplate}
        isPending={runCode.isPending}
      />
      
      <div className="flex-1 flex overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          
          <ResizablePanel defaultSize={20} minSize={15} maxSize={30} className="bg-[#1c1d22] flex flex-col border-r border-border">
            <Sidebar ide={ide} languages={languages} />
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          <ResizablePanel defaultSize={45} minSize={30} className="bg-[#121316] flex flex-col">
            <EditorArea ide={ide} languages={languages} />
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          <ResizablePanel defaultSize={35} minSize={25} maxSize={50} className="bg-[#1c1d22] flex flex-col">
            <RightPanel 
              ide={ide} 
              languages={languages} 
              output={output} 
              setOutput={setOutput} 
              onRun={handleRun} 
              isRunning={runCode.isPending}
              activeTab={activeRightTab}
              setActiveTab={setActiveRightTab}
            />
          </ResizablePanel>

        </ResizablePanelGroup>
      </div>
    </div>
  );
}
