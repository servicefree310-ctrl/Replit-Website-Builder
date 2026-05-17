import { useIdeState } from "@/hooks/useIdeState";
import { Language, useGenerateProject, useGenerateCode, useFixCode, useExplainCode } from "@workspace/api-client-react";
import { Terminal, Sparkles, Send, Loader2, Play, AlertCircle, CheckCircle2, X, Clock, Trash2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export type ConsoleOutput = { stdout: string; stderr: string; status?: string; exitCode?: number | null; time?: string | null };

interface RightPanelProps {
  ide: ReturnType<typeof useIdeState>;
  languages: Language[];
  output: ConsoleOutput | null;
  setOutput: (val: ConsoleOutput | null) => void;
  onRun: () => void;
  isRunning: boolean;
}

type ChatMessage = {
  id: string;
  role: "user" | "ai";
  content: string;
  code?: string;
};

type RunHistoryItem = ConsoleOutput & { timestamp: Date };

export function RightPanel({ ide, languages, output, setOutput, onRun, isRunning }: RightPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<"project" | "chat">("project");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [runHistory, setRunHistory] = useState<RunHistoryItem[]>([]);
  
  const generateProject = useGenerateProject();
  const generateCode = useGenerateCode();
  const fixCode = useFixCode();
  const explainCode = useExplainCode();

  const chatEndRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, generateProject.isPending, generateCode.isPending]);

  useEffect(() => {
    if (output) {
      setRunHistory(prev => [
        { ...output, timestamp: new Date() },
        ...prev
      ].slice(0, 3));
    }
  }, [output]);

  const handleGenerate = () => {
    if (!prompt.trim()) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: prompt };
    setChatHistory(prev => [...prev, userMsg]);

    const currentPrompt = prompt;
    setPrompt("");

    if (mode === "project") {
      generateProject.mutate({ data: { prompt: currentPrompt, language: "typescript" } }, {
        onSuccess: (res) => {
          ide.generateProjectFiles(res.files, res.entryFile);
          setChatHistory(prev => [...prev, { 
            id: Date.now().toString(), 
            role: "ai", 
            content: `Generated project with ${res.files.length} files.` 
          }]);
        },
        onError: () => {
           setChatHistory(prev => [...prev, { 
            id: Date.now().toString(), 
            role: "ai", 
            content: `Failed to generate project. Please try again.` 
          }]);
        }
      });
    } else {
      generateCode.mutate({ data: { prompt: currentPrompt, language: "typescript" } }, {
        onSuccess: (res) => {
          if (ide.state.activeFile) {
             ide.updateFileContent(ide.state.activeFile, res.code);
          } else {
             ide.createFile("generated.ts", "typescript", res.code);
          }
          setChatHistory(prev => [...prev, { 
            id: Date.now().toString(), 
            role: "ai", 
            content: res.explanation || "Generated code.",
            code: res.code
          }]);
        }
      });
    }
  };

  const handleFix = () => {
    if (!ide.state.activeFile) return;
    const file = ide.state.files[ide.state.activeFile];
    
    setChatHistory(prev => [...prev, { id: Date.now().toString(), role: "user", content: "Please fix the errors in my code." }]);
    
    fixCode.mutate({ data: { code: file.content, language: file.language, error: output?.stderr || "Fix errors" } }, {
      onSuccess: (res) => {
        ide.updateFileContent(ide.state.activeFile as string, res.code);
        setChatHistory(prev => [...prev, { 
            id: Date.now().toString(), 
            role: "ai", 
            content: res.explanation || "Fixed the code.",
            code: res.code
          }]);
      }
    });
  };

  const handleExplain = () => {
     if (!ide.state.activeFile) return;
     const file = ide.state.files[ide.state.activeFile];
     
     setChatHistory(prev => [...prev, { id: Date.now().toString(), role: "user", content: "Explain this code to me." }]);
     
     explainCode.mutate({ data: { code: file.content, language: file.language } }, {
        onSuccess: (res) => {
           setChatHistory(prev => [...prev, { 
            id: Date.now().toString(), 
            role: "ai", 
            content: res.explanation
          }]);
        }
     })
  };

  return (
    <ResizablePanelGroup direction="vertical">
      <ResizablePanel defaultSize={60} minSize={30} className="flex flex-col bg-[#101014]">
        <div className="h-10 border-b border-border flex items-center px-4 justify-between shrink-0 bg-[#0a0a0c]">
          <span className="text-xs font-bold text-primary flex items-center gap-1.5 uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            AI Assistant
          </span>
          <div className="flex items-center bg-[#15151a] rounded p-0.5 border border-border/50">
            <button 
              className={`text-[10px] font-bold px-3 py-1 rounded transition-colors ${mode === "project" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setMode("project")}
            >
              PROJECT
            </button>
            <button 
              className={`text-[10px] font-bold px-3 py-1 rounded transition-colors ${mode === "chat" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setMode("chat")}
            >
              CHAT
            </button>
          </div>
        </div>

        {generateProject.isPending && (
          <div className="w-full bg-[#15151a] border-b border-border overflow-hidden">
            <div className="h-1 bg-primary/20 w-full relative">
              <div className="absolute top-0 left-0 h-full bg-primary animate-[pulse_2s_ease-in-out_infinite]" style={{ width: '60%' }}></div>
            </div>
            <div className="flex items-center justify-between px-4 py-2 text-[10px] font-mono tracking-wider font-bold">
              <span className="text-primary flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" /> GENERATING PROJECT...</span>
              <span className="text-muted-foreground">STEP 2 OF 4</span>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
          {chatHistory.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
               <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
                 <Sparkles className="h-6 w-6 text-primary" />
               </div>
               <h3 className="text-sm font-bold mb-2 text-foreground">
                 {mode === "project" ? "Generate Entire Project" : "Chat & Edit"}
               </h3>
               <p className="text-xs text-muted-foreground leading-relaxed max-w-[250px]">
                 {mode === "project" 
                   ? "Describe what you want to build, and I will generate all necessary files and folder structure." 
                   : "Ask me to write, modify, or explain code in your current file."}
               </p>
               
               {mode === "chat" && ide.state.activeFile && (
                 <Button variant="outline" size="sm" className="mt-4 text-xs h-7 bg-[#15151a] border-border" onClick={handleExplain} disabled={explainCode.isPending}>
                   Explain current file
                 </Button>
               )}
            </div>
          ) : (
            <div className="flex flex-col gap-4 pb-4">
              {chatHistory.map((msg) => (
                <div key={msg.id} className={`flex gap-3 text-sm ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                  <div className={`w-7 h-7 rounded flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-secondary text-secondary-foreground" : "bg-primary/20 text-primary border border-primary/30"}`}>
                    {msg.role === "user" ? <span className="text-xs font-bold">U</span> : <Sparkles className="h-3.5 w-3.5" />}
                  </div>
                  <div className={`flex flex-col gap-2 max-w-[85%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                    <div className={`px-3 py-2 rounded-md ${msg.role === "user" ? "bg-secondary text-secondary-foreground rounded-tr-none" : "bg-[#15151a] border border-border text-foreground rounded-tl-none"}`}>
                      <span className="whitespace-pre-wrap leading-relaxed text-[13px]">{msg.content}</span>
                    </div>
                    {msg.code && (
                      <div className="bg-[#0a0a0c] border border-border rounded-md p-3 w-full max-w-full overflow-hidden">
                        <pre className="text-xs font-mono text-muted-foreground overflow-auto"><code className="whitespace-pre-wrap break-all">{msg.code}</code></pre>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {(generateProject.isPending || generateCode.isPending || fixCode.isPending || explainCode.isPending) && (
                <div className="flex gap-3 text-sm">
                   <div className="w-7 h-7 rounded flex items-center justify-center shrink-0 bg-primary/20 text-primary border border-primary/30">
                     <Sparkles className="h-3.5 w-3.5" />
                   </div>
                   <div className="px-3 py-2 rounded-md bg-[#15151a] border border-border rounded-tl-none flex items-center gap-2">
                     <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                     <span className="text-[13px] text-muted-foreground">Thinking...</span>
                   </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        <div className="p-3 bg-[#0a0a0c] border-t border-border shrink-0">
          <div className="relative border border-border bg-[#15151a] rounded overflow-hidden focus-within:border-primary/50 transition-colors">
            <Textarea 
              className="min-h-[80px] bg-transparent border-none focus-visible:ring-0 resize-none text-sm p-3 pb-10 shadow-none font-sans"
              placeholder={mode === "project" ? "E.g. A fastify server with a simple sqlite db..." : "E.g. Add error handling to this function..."}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleGenerate();
                }
              }}
            />
            <div className="absolute bottom-2 right-2 flex gap-2">
              <Button 
                size="sm" 
                className="h-6 px-3 text-[11px] bg-primary hover:bg-primary/90 text-primary-foreground font-bold tracking-wide rounded-[3px]"
                onClick={handleGenerate}
                disabled={generateProject.isPending || generateCode.isPending || !prompt.trim()}
              >
                {(generateProject.isPending || generateCode.isPending) ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3 mr-1.5" />}
                {mode === "project" ? "GENERATE PROJECT" : "SEND"}
              </Button>
            </div>
          </div>
        </div>
      </ResizablePanel>

      <ResizableHandle className="h-[1px] bg-border hover:bg-primary/50 transition-colors" />

      <ResizablePanel defaultSize={40} minSize={20} className="flex flex-col bg-[#050505]">
        <div className="h-10 border-b border-border bg-[#0a0a0c] flex items-center justify-between px-4 shrink-0">
          <span className="text-xs font-bold text-muted-foreground flex items-center gap-2 uppercase tracking-wider">
            <Terminal className="h-3.5 w-3.5 text-primary" />
            CONSOLE
          </span>
          <div className="flex items-center gap-1.5">
            {output?.status === 'error' && (
              <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px] font-bold text-destructive hover:bg-destructive/10 rounded-[3px]" onClick={handleFix} disabled={fixCode.isPending}>
                {fixCode.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Sparkles className="h-3 w-3 mr-1.5" />} FIX ERRORS
              </Button>
            )}
            <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px] font-bold text-foreground bg-white/5 hover:bg-white/10 rounded-[3px]" onClick={onRun} disabled={isRunning}>
              {isRunning ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Play className="h-3 w-3 mr-1.5" />} RUN
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6 rounded-[3px] hover:bg-white/10 text-muted-foreground ml-1" onClick={() => setOutput(null)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed text-[#c9d1d9] flex flex-col gap-6">
          {isRunning ? (
             <div className="flex items-center gap-2 text-primary font-bold tracking-wide text-xs">
               <Loader2 className="h-3.5 w-3.5 animate-spin" />
               EXECUTING...
             </div>
          ) : runHistory.length > 0 ? (
            runHistory.map((historyItem, idx) => (
              <div key={idx} className={`space-y-3 ${idx > 0 ? 'opacity-50 grayscale pt-6 border-t border-border/50' : ''}`}>
                <div className="flex items-center gap-3 text-[10px] uppercase font-bold tracking-wider">
                   {historyItem.status === 'success' && <span className="bg-[#3fb950]/10 text-[#3fb950] px-1.5 py-0.5 rounded flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> SUCCESS</span>}
                   {historyItem.status === 'error' && <span className="bg-destructive/10 text-destructive px-1.5 py-0.5 rounded flex items-center gap-1"><AlertCircle className="h-3 w-3" /> ERROR</span>}
                   {historyItem.status === 'timeout' && <span className="bg-[#d29922]/10 text-[#d29922] px-1.5 py-0.5 rounded flex items-center gap-1"><Clock className="h-3 w-3" /> TIMEOUT</span>}
                   
                   <span className="text-muted-foreground flex items-center gap-1">
                     <Clock className="h-3 w-3" />
                     {historyItem.timestamp.toLocaleTimeString()}
                   </span>
                   
                   {historyItem.time && <span className="text-muted-foreground">({historyItem.time})</span>}
                </div>
                
                <div className="space-y-2 pl-1 border-l-2 border-border/50">
                  {historyItem.stdout && <pre className="whitespace-pre-wrap break-words pl-2">{historyItem.stdout}</pre>}
                  {historyItem.stderr && <pre className="whitespace-pre-wrap break-words text-destructive pl-2">{historyItem.stderr}</pre>}
                  {!historyItem.stdout && !historyItem.stderr && <div className="text-muted-foreground italic pl-2 text-xs">No output</div>}
                </div>
              </div>
            ))
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground/40 italic font-sans text-sm">
              Run your code to see output here
            </div>
          )}
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}