import { useState, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useGetSupportedLanguages, 
  useGenerateCode, 
  useFixCode, 
  useExplainCode, 
  useRunCode 
} from "@workspace/api-client-react";
import { Play, Code, Wrench, FileText, Send, Loader2, Sparkles, Terminal, FileCode2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export default function Home() {
  const [code, setCode] = useState<string>("console.log('Hello, world!');");
  const [language, setLanguage] = useState<string>("javascript");
  const [aiPrompt, setAiPrompt] = useState("");
  const [output, setOutput] = useState<{ stdout: string; stderr: string; status?: string; exitCode?: number | null } | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);

  const { data: languages = [], isLoading: isLoadingLanguages } = useGetSupportedLanguages();
  const generateCode = useGenerateCode();
  const fixCode = useFixCode();
  const explainCode = useExplainCode();
  const runCode = useRunCode();

  const handleRun = () => {
    runCode.mutate({ data: { code, language } }, {
      onSuccess: (result) => {
        setOutput(result);
      }
    });
  };

  const handleGenerate = () => {
    if (!aiPrompt.trim()) return;
    generateCode.mutate({ data: { prompt: aiPrompt, language } }, {
      onSuccess: (result) => {
        setCode(result.code);
        if (result.explanation) {
          setExplanation(result.explanation);
        }
      }
    });
  };

  const handleFix = () => {
    const errorMsg = output?.stderr || "Fix any issues in this code.";
    fixCode.mutate({ data: { code, language, error: errorMsg } }, {
      onSuccess: (result) => {
        setCode(result.code);
        if (result.explanation) {
          setExplanation(result.explanation);
        }
      }
    });
  };

  const handleExplain = () => {
    explainCode.mutate({ data: { code, language } }, {
      onSuccess: (result) => {
        setExplanation(result.explanation);
      }
    });
  };

  useEffect(() => {
    document.documentElement.classList.add("dark");
    return () => {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const getFileExtension = () => {
    const lang = languages.find(l => l.id === language);
    if (!lang) return "txt";
    if (lang.id === "javascript") return "js";
    if (lang.id === "python") return "py";
    if (lang.id === "typescript") return "ts";
    if (lang.id === "rust") return "rs";
    if (lang.id === "go") return "go";
    return lang.id;
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background text-foreground overflow-hidden">
      {/* Header */}
      <header className="h-12 border-b border-border flex items-center px-4 justify-between bg-[#0d1117] shrink-0">
        <div className="flex items-center gap-2">
          <Code className="h-5 w-5 text-primary" />
          <span className="font-semibold tracking-tight text-sm text-[#e6edf3]">Nexus IDE</span>
        </div>
        
        <div className="flex items-center gap-3">
          <Button 
            size="sm" 
            variant="default" 
            className="h-8 px-4 text-xs font-semibold bg-[#238636] hover:bg-[#2ea043] text-white border-0"
            onClick={handleRun}
            disabled={runCode.isPending}
            data-testid="button-run-top"
          >
            {runCode.isPending ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : <Play className="h-3 w-3 mr-2 fill-current" />}
            Run Code
          </Button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          
          {/* Left Panel: File & Actions */}
          <ResizablePanel defaultSize={15} minSize={12} maxSize={20} className="bg-[#0d1117] flex flex-col border-r border-border">
            <div className="p-3 border-b border-border shrink-0">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider mb-3">
                <FileCode2 className="h-3.5 w-3.5" />
                Workspace
              </span>
              
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Language</label>
                  <Select value={language} onValueChange={setLanguage} disabled={isLoadingLanguages}>
                    <SelectTrigger className="h-8 bg-[#161b22] border-[#30363d] text-xs focus:ring-1 focus:ring-primary">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#161b22] border-[#30363d]">
                      {languages.map((lang) => (
                        <SelectItem key={lang.id} value={lang.id} className="text-xs focus:bg-[#1f2428] focus:text-white">
                          {lang.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-2">
                  <div className="flex items-center gap-2 px-2 py-1.5 bg-[#161b22] border border-[#30363d] rounded-md text-xs font-mono text-[#e6edf3]">
                    <FileText className="h-3.5 w-3.5 text-[#8b949e]" />
                    <span>main.{getFileExtension()}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 flex-1 overflow-auto">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider mb-3">
                <Sparkles className="h-3.5 w-3.5" />
                Actions
              </span>
              
              <div className="flex flex-col gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start h-8 text-xs bg-[#161b22] hover:bg-[#1f2428] border-[#30363d] text-[#c9d1d9]" 
                  onClick={handleFix}
                  disabled={fixCode.isPending}
                  data-testid="button-fix"
                >
                  {fixCode.isPending ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin text-[#8b949e]" /> : <Wrench className="h-3.5 w-3.5 mr-2 text-[#8b949e]" />}
                  Auto-Fix Errors
                </Button>
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start h-8 text-xs bg-[#161b22] hover:bg-[#1f2428] border-[#30363d] text-[#c9d1d9]"
                  onClick={handleExplain}
                  disabled={explainCode.isPending}
                  data-testid="button-explain"
                >
                  {explainCode.isPending ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin text-[#8b949e]" /> : <FileText className="h-3.5 w-3.5 mr-2 text-[#8b949e]" />}
                  Explain Code
                </Button>
              </div>
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          {/* Center Panel: Editor */}
          <ResizablePanel defaultSize={55} minSize={30} className="flex flex-col bg-[#0d1117]">
            <div className="flex items-center h-9 bg-[#0d1117] border-b border-border px-3 shrink-0">
              <div className="flex items-center h-full px-4 bg-[#161b22] border-t-2 border-t-[#f78166] border-r border-l border-border text-xs font-mono text-[#c9d1d9] gap-2 rounded-t-md -mb-px">
                <FileCode2 className="h-3.5 w-3.5 text-[#8b949e]" />
                main.{getFileExtension()}
              </div>
            </div>
            <div className="flex-1 w-full">
              <Editor
                height="100%"
                language={languages.find(l => l.id === language)?.monacoLang || "javascript"}
                theme="vs-dark"
                value={code}
                onChange={(val) => setCode(val || "")}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "Fira Code, monospace",
                  lineHeight: 1.6,
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                  smoothScrolling: true,
                  cursorBlinking: "smooth",
                  renderLineHighlight: "all",
                  fontLigatures: true,
                }}
              />
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border hover:bg-primary/50 transition-colors" />

          {/* Right Panel: AI & Output */}
          <ResizablePanel defaultSize={30} minSize={20} maxSize={40} className="bg-[#0d1117] flex flex-col">
            <ResizablePanelGroup direction="vertical">
              
              {/* AI Chat */}
              <ResizablePanel defaultSize={60} minSize={30} className="flex flex-col border-b border-border">
                <div className="h-9 border-b border-border bg-[#161b22] flex items-center px-3 shrink-0">
                  <span className="text-xs font-semibold text-[#c9d1d9] flex items-center gap-1.5 tracking-wider">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    AI Assistant
                  </span>
                </div>
                
                <div className="flex-1 overflow-auto p-4 flex flex-col gap-4 bg-[#0d1117]">
                  {explanation ? (
                    <div className="bg-[#161b22] p-3.5 rounded-lg border border-[#30363d] text-sm">
                      <h3 className="text-xs font-bold mb-2.5 text-[#58a6ff] flex items-center gap-1.5 uppercase tracking-wide">
                        <Sparkles className="h-3 w-3" />
                        Explanation
                      </h3>
                      <div className="text-[#c9d1d9] prose prose-sm dark:prose-invert prose-p:leading-relaxed text-[13px]">
                        {explanation}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-[#8b949e] h-full flex flex-col items-center justify-center text-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#161b22] border border-[#30363d] flex items-center justify-center">
                        <Sparkles className="h-5 w-5 text-[#8b949e]" />
                      </div>
                      <p>How can I help you code today?</p>
                    </div>
                  )}
                </div>

                <div className="p-3 border-t border-border bg-[#161b22] shrink-0">
                  <div className="relative">
                    <Textarea 
                      placeholder="Ask AI to generate or modify code..." 
                      className="min-h-[80px] text-xs resize-none bg-[#0d1117] border-[#30363d] focus-visible:ring-1 focus-visible:ring-primary text-[#e6edf3] pb-10"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      data-testid="input-ai-prompt"
                    />
                    <div className="absolute bottom-2 right-2">
                      <Button 
                        size="sm" 
                        className="h-7 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-medium rounded-md shadow-sm"
                        onClick={handleGenerate}
                        disabled={generateCode.isPending || !aiPrompt.trim()}
                        data-testid="button-generate"
                      >
                        {generateCode.isPending ? <Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> : <Send className="h-3 w-3 mr-1.5" />}
                        Send
                      </Button>
                    </div>
                  </div>
                </div>
              </ResizablePanel>
              
              <ResizableHandle className="h-[1px] bg-border hover:bg-primary/50 transition-colors" />

              {/* Output Console */}
              <ResizablePanel defaultSize={40} minSize={20} className="flex flex-col bg-[#0d1117]">
                <div className="h-9 border-b border-border bg-[#161b22] flex items-center justify-between px-3 shrink-0">
                  <span className="text-xs font-semibold text-[#c9d1d9] flex items-center gap-1.5 tracking-wider">
                    <Terminal className="h-3.5 w-3.5 text-[#8b949e]" />
                    Console
                  </span>
                  {output && output.status === 'timeout' && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#d29922] bg-[#d29922]/10 px-2 py-0.5 rounded">Timeout</span>
                  )}
                </div>
                
                <div className="flex-1 overflow-auto p-3 font-mono text-[13px] leading-relaxed bg-[#0a0c10] text-[#e6edf3]">
                  {runCode.isPending ? (
                    <div className="flex items-center text-[#8b949e] gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Executing...
                    </div>
                  ) : output ? (
                    <div className="space-y-3">
                      {output.stdout && (
                        <div>
                          <pre className="whitespace-pre-wrap break-words">{output.stdout}</pre>
                        </div>
                      )}
                      {output.stderr && (
                        <div>
                          <pre className="whitespace-pre-wrap break-words text-[#ff7b72]">{output.stderr}</pre>
                        </div>
                      )}
                      {output.exitCode !== undefined && output.exitCode !== null && (
                        <div className={`mt-3 pt-2 border-t border-[#30363d] flex items-center gap-2 ${output.exitCode === 0 ? "text-[#3fb950]" : "text-[#ff7b72]"}`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${output.exitCode === 0 ? "bg-[#3fb950]" : "bg-[#ff7b72]"}`}></div>
                          Process exited with code {output.exitCode}
                        </div>
                      )}
                      {!output.stdout && !output.stderr && output.status === 'success' && (
                        <div className="text-[#8b949e] italic">No output.</div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[#8b949e] h-full flex items-center justify-center">
                      <div className="text-center space-y-2">
                        <Terminal className="h-8 w-8 mx-auto opacity-20" />
                        <p className="opacity-60 text-xs">Run code to see output</p>
                      </div>
                    </div>
                  )}
                </div>
              </ResizablePanel>

            </ResizablePanelGroup>
          </ResizablePanel>
          
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
