import { useIdeState } from "@/hooks/useIdeState";
import { Language, useGenerateProject, useGenerateCode, useFixCode, useExplainCode } from "@workspace/api-client-react";
import {
  Terminal, Sparkles, Send, Loader2, AlertCircle, CheckCircle2,
  Globe, Clock, Trash2, RefreshCcw, FilePlus, Wrench,
  BookOpen, ExternalLink, ChevronDown, ChevronRight,
  Zap, Copy, Monitor, Tablet, Smartphone
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export type ConsoleOutput = {
  stdout: string;
  stderr: string;
  status?: string;
  exitCode?: number | null;
  time?: string | null;
};

type ActivityType =
  | "run_success"
  | "run_error"
  | "ai_project"
  | "ai_code"
  | "ai_fix"
  | "ai_explain"
  | "ai_chat";

interface ActivityEvent {
  id: string;
  timestamp: Date;
  type: ActivityType;
  title: string;
  detail?: string;
  files?: string[];
  code?: string;
  outputLines?: string[];
  status: "success" | "error" | "warning";
}

interface RightPanelProps {
  ide: ReturnType<typeof useIdeState>;
  languages: Language[];
  output: ConsoleOutput | null;
  setOutput: (val: ConsoleOutput | null) => void;
  onRun: () => void;
  isRunning: boolean;
  activeTab: "ai" | "output" | "preview";
  setActiveTab: (tab: "ai" | "output" | "preview") => void;
}

type RunHistoryItem = ConsoleOutput & { timestamp: Date };

function buildPreviewHtml(files: Record<string, { content: string; language: string }>): string {
  const htmlFile = Object.keys(files).find((f) => f.endsWith(".html"));
  if (!htmlFile) {
    return `<!DOCTYPE html><html><body style="font-family:monospace;padding:24px;background:#0d1117;color:#8b949e;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><div style="text-align:center"><div style="font-size:2rem;margin-bottom:1rem">🌐</div><p style="margin:0;font-size:14px">No HTML file found.</p><p style="margin:4px 0 0;font-size:12px;opacity:0.6">Generate an HTML project or create an index.html file.</p></div></body></html>`;
  }
  let html = files[htmlFile].content;
  Object.entries(files).forEach(([path, file]) => {
    if (path.endsWith(".css")) {
      html = html.replace("</head>", `<style>/* ${path} */\n${file.content}</style>\n</head>`);
    }
  });
  Object.entries(files).forEach(([path, file]) => {
    if (path.endsWith(".js") && !path.endsWith(".min.js")) {
      html = html.replace("</body>", `<script>/* ${path} */\n${file.content}<\/script>\n</body>`);
    }
  });
  return html;
}

function buildProjectContext(files: Record<string, { content: string; language: string }>): string {
  const entries = Object.entries(files);
  if (entries.length === 0) return "";
  const summaries = entries
    .map(([path, file]) => {
      const preview = file.content.length > 400 ? file.content.slice(0, 400) + "\n... (truncated)" : file.content;
      return `### ${path} (${file.language})\n\`\`\`\n${preview}\n\`\`\``;
    })
    .join("\n\n");
  return `\n\n---\nCURRENT PROJECT (${entries.length} file${entries.length !== 1 ? "s" : ""}):\n${summaries}`;
}

function timeAgo(date: Date): string {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const ACTIVITY_ICONS: Record<ActivityType, React.ReactNode> = {
  run_success: <CheckCircle2 className="h-3.5 w-3.5 text-[#3fb950]" />,
  run_error: <AlertCircle className="h-3.5 w-3.5 text-[#f85149]" />,
  ai_project: <Sparkles className="h-3.5 w-3.5 text-primary" />,
  ai_code: <Zap className="h-3.5 w-3.5 text-primary" />,
  ai_fix: <Wrench className="h-3.5 w-3.5 text-[#d29922]" />,
  ai_explain: <BookOpen className="h-3.5 w-3.5 text-[#79c0ff]" />,
  ai_chat: <Sparkles className="h-3.5 w-3.5 text-primary" />,
};

const ACTIVITY_DOT: Record<string, string> = {
  success: "bg-[#3fb950]",
  error: "bg-[#f85149]",
  warning: "bg-[#d29922]",
};

function ActivityItem({ event }: { event: ActivityEvent }) {
  const [expanded, setExpanded] = useState(false);
  const hasExpandable = (event.outputLines && event.outputLines.length > 0) || (event.files && event.files.length > 0) || event.code;

  return (
    <div className="flex gap-2.5 group">
      <div className="flex flex-col items-center shrink-0 mt-0.5">
        <div className={`w-5 h-5 rounded flex items-center justify-center bg-[#1c1d22] border border-border/60`}>
          {ACTIVITY_ICONS[event.type]}
        </div>
        <div className="w-px flex-1 bg-border/30 mt-1 min-h-[8px]" />
      </div>
      <div className="flex flex-col gap-0.5 pb-3 min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-foreground truncate flex-1">{event.title}</span>
          <span className="text-[10px] text-muted-foreground/60 shrink-0 font-mono">{timeAgo(event.timestamp)}</span>
        </div>
        {event.detail && (
          <p className="text-[11px] text-muted-foreground leading-relaxed">{event.detail}</p>
        )}
        {hasExpandable && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 text-[10px] text-muted-foreground/60 hover:text-muted-foreground mt-0.5 font-mono transition-colors w-fit"
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {expanded ? "hide" : "show"} details
          </button>
        )}
        {expanded && (
          <div className="mt-1 rounded border border-border/60 bg-[#0d1117] overflow-hidden">
            {event.files && event.files.length > 0 && (
              <div className="p-2.5 flex flex-wrap gap-1.5">
                {event.files.map((f) => (
                  <span key={f} className="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 bg-primary/10 text-primary rounded border border-primary/20">
                    <FilePlus className="h-2.5 w-2.5" />
                    {f}
                  </span>
                ))}
              </div>
            )}
            {event.outputLines && event.outputLines.length > 0 && (
              <pre className="p-2.5 text-[11px] font-mono whitespace-pre-wrap break-words max-h-48 overflow-auto text-[#c9d1d9]">
                {event.outputLines.join("\n")}
              </pre>
            )}
            {event.code && !event.outputLines && (
              <pre className="p-2.5 text-[11px] font-mono whitespace-pre-wrap break-words max-h-48 overflow-auto text-[#c9d1d9]">
                {event.code}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const STEP_LABELS_PROJECT = [
  "Analyzing your prompt...",
  "Scanning project context...",
  "Designing file structure...",
  "Writing file contents...",
  "Finalizing project...",
];

const STEP_LABELS_CHAT = [
  "Reading active file...",
  "Processing your request...",
  "Generating code...",
];

const STEP_LABELS_FIX = ["Reading error output...", "Analyzing bugs...", "Applying fixes..."];
const STEP_LABELS_EXPLAIN = ["Reading code...", "Analyzing logic...", "Writing explanation..."];

function useStepCycle(labels: string[], active: boolean): string {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (!active) { setIdx(0); return; }
    const t = setInterval(() => setIdx((i) => (i + 1) % labels.length), 1800);
    return () => clearInterval(t);
  }, [active, labels.length]);
  return labels[idx];
}

type PreviewViewport = "desktop" | "tablet" | "mobile";
const VIEWPORT_WIDTHS: Record<PreviewViewport, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "375px",
};

export function RightPanel({
  ide,
  output,
  setOutput,
  isRunning,
  activeTab,
  setActiveTab,
}: RightPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<"project" | "chat">("project");
  const [activityLog, setActivityLog] = useState<ActivityEvent[]>([]);
  const [runHistory, setRunHistory] = useState<RunHistoryItem[]>([]);
  const [previewHtml, setPreviewHtml] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const activityEndRef = useRef<HTMLDivElement>(null);
  const prevOutputRef = useRef<ConsoleOutput | null>(null);

  const generateProject = useGenerateProject();
  const generateCode = useGenerateCode();
  const fixCode = useFixCode();
  const explainCode = useExplainCode();

  const isAnyAiPending = generateProject.isPending || generateCode.isPending || fixCode.isPending || explainCode.isPending;

  const projectStep = useStepCycle(STEP_LABELS_PROJECT, generateProject.isPending);
  const chatStep = useStepCycle(STEP_LABELS_CHAT, generateCode.isPending);
  const fixStep = useStepCycle(STEP_LABELS_FIX, fixCode.isPending);
  const explainStep = useStepCycle(STEP_LABELS_EXPLAIN, explainCode.isPending);

  const currentStep = generateProject.isPending
    ? projectStep
    : generateCode.isPending
    ? chatStep
    : fixCode.isPending
    ? fixStep
    : explainCode.isPending
    ? explainStep
    : "";

  const addActivity = useCallback((ev: Omit<ActivityEvent, "id" | "timestamp">) => {
    setActivityLog((prev) => [
      ...prev,
      { ...ev, id: `${Date.now()}-${Math.random()}`, timestamp: new Date() },
    ]);
  }, []);

  useEffect(() => {
    activityEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activityLog, isAnyAiPending]);

  // Track run output
  useEffect(() => {
    if (!output || output === prevOutputRef.current) return;
    prevOutputRef.current = output;
    setRunHistory((prev) => [{ ...output, timestamp: new Date() }, ...prev].slice(0, 5));
    const lines = [output.stdout, output.stderr].filter(Boolean).join("\n").split("\n").slice(0, 10);
    addActivity({
      type: output.status === "success" ? "run_success" : "run_error",
      title: output.status === "success" ? "Code ran successfully" : "Code execution error",
      detail: output.time ? `Completed in ${output.time}` : undefined,
      outputLines: lines,
      status: output.status === "success" ? "success" : "error",
    });
  }, [output, addActivity]);

  // Auto-refresh preview
  useEffect(() => {
    if (autoRefresh && activeTab === "preview") {
      refreshPreview();
    }
  }, [ide.state.files, autoRefresh, activeTab]);

  const refreshPreview = useCallback(() => {
    const html = buildPreviewHtml(ide.state.files);
    setPreviewHtml(html);
  }, [ide.state.files]);

  const openPreviewInNewTab = useCallback(() => {
    const html = buildPreviewHtml(ide.state.files);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }, [ide.state.files]);

  const handleGenerate = useCallback(() => {
    if (!prompt.trim() || isAnyAiPending) return;
    const currentPrompt = prompt;
    setPrompt("");

    const context = buildProjectContext(ide.state.files);

    if (mode === "project") {
      generateProject.mutate(
        { data: { prompt: currentPrompt + context, language: "typescript" } },
        {
          onSuccess: (res) => {
            ide.generateProjectFiles(res.files, res.entryFile);
            addActivity({
              type: "ai_project",
              title: `Generated project — ${res.files.length} files`,
              detail: res.description || undefined,
              files: res.files.map((f) => f.path),
              status: "success",
            });
            if (res.files.some((f) => f.path.endsWith(".html"))) {
              setActiveTab("preview");
            }
          },
          onError: () => {
            addActivity({
              type: "ai_project",
              title: "Project generation failed",
              detail: "Could not generate project. Please try again.",
              status: "error",
            });
          },
        }
      );
    } else {
      const activeFile = ide.state.activeFile;
      const fileCtx = activeFile
        ? `\n\nCurrent file (${activeFile}):\n\`\`\`\n${ide.state.files[activeFile]?.content}\n\`\`\``
        : context;

      generateCode.mutate(
        { data: { prompt: currentPrompt + fileCtx, language: activeFile ? (ide.state.files[activeFile]?.language || "typescript") : "typescript" } },
        {
          onSuccess: (res) => {
            const target = activeFile || "generated.ts";
            if (activeFile) {
              ide.updateFileContent(activeFile, res.code);
            } else {
              ide.createFile("generated.ts", "typescript", res.code);
            }
            addActivity({
              type: "ai_code",
              title: `Updated ${target}`,
              detail: res.explanation || undefined,
              code: res.code,
              status: "success",
            });
          },
          onError: () => {
            addActivity({
              type: "ai_code",
              title: "Code generation failed",
              detail: "Could not generate code. Please try again.",
              status: "error",
            });
          },
        }
      );
    }
  }, [prompt, isAnyAiPending, mode, ide, generateProject, generateCode, addActivity, setActiveTab]);

  const handleFix = useCallback(() => {
    if (!ide.state.activeFile) return;
    const file = ide.state.files[ide.state.activeFile];
    const errorText = output?.stderr || "Fix any bugs or errors in this code";
    fixCode.mutate(
      { data: { code: file.content, language: file.language, error: errorText } },
      {
        onSuccess: (res) => {
          ide.updateFileContent(ide.state.activeFile as string, res.code);
          addActivity({
            type: "ai_fix",
            title: `Fixed errors in ${ide.state.activeFile}`,
            detail: res.explanation || undefined,
            code: res.code,
            status: "success",
          });
          setActiveTab("ai");
        },
        onError: () => {
          addActivity({ type: "ai_fix", title: "Auto-fix failed", status: "error" });
        },
      }
    );
  }, [ide, output, fixCode, addActivity, setActiveTab]);

  const handleExplain = useCallback(() => {
    if (!ide.state.activeFile) return;
    const file = ide.state.files[ide.state.activeFile];
    explainCode.mutate(
      { data: { code: file.content, language: file.language } },
      {
        onSuccess: (res) => {
          addActivity({
            type: "ai_explain",
            title: `Explanation of ${ide.state.activeFile}`,
            detail: res.explanation,
            status: "success",
          });
        },
      }
    );
  }, [ide, explainCode, addActivity]);

  const fileCount = Object.keys(ide.state.files).length;
  const hasHtml = Object.keys(ide.state.files).some((f) => f.endsWith(".html"));

  return (
    <div className="flex flex-col h-full bg-[#13141a]">
      {/* Tab Bar */}
      <div className="flex h-9 border-b border-border/60 bg-[#0d0e12] px-1 items-end shrink-0">
        {(
          [
            { id: "ai", icon: <Sparkles className="h-3 w-3" />, label: "AI" },
            { id: "output", icon: <Terminal className="h-3 w-3" />, label: "Output" },
            { id: "preview", icon: <Globe className="h-3 w-3" />, label: "Preview" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              if (tab.id === "preview") refreshPreview();
            }}
            className={`flex items-center gap-1.5 px-3 h-8 text-[11px] font-semibold border-b-2 transition-all tracking-wide ${
              activeTab === tab.id
                ? "text-foreground border-primary bg-[#13141a]"
                : "text-muted-foreground border-transparent hover:text-foreground hover:bg-white/[0.03]"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.id === "output" && isRunning && (
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            )}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-hidden flex flex-col">
        {/* ── AI TAB ── */}
        {activeTab === "ai" && (
          <div className="flex flex-col h-full">
            {/* Context bar */}
            <div className="flex items-center justify-between px-3 h-8 border-b border-border/40 bg-[#0d0e12] shrink-0">
              <span className="text-[10px] font-mono text-muted-foreground/70">
                {fileCount} file{fileCount !== 1 ? "s" : ""} in project
              </span>
              <div className="flex items-center gap-1">
                <button
                  className={`text-[9px] font-bold px-2 py-0.5 rounded transition-colors ${
                    mode === "project"
                      ? "bg-primary text-[#0d0e12]"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }`}
                  onClick={() => setMode("project")}
                >
                  PROJECT
                </button>
                <button
                  className={`text-[9px] font-bold px-2 py-0.5 rounded transition-colors ${
                    mode === "chat"
                      ? "bg-primary text-[#0d0e12]"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }`}
                  onClick={() => setMode("chat")}
                >
                  CHAT
                </button>
              </div>
            </div>

            {/* Progress banner */}
            {isAnyAiPending && (
              <div className="border-b border-border/40 bg-[#0d0e12] shrink-0">
                <div className="h-0.5 bg-border overflow-hidden">
                  <div className="h-full bg-primary w-2/3 animate-pulse" />
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5">
                  <Loader2 className="h-3 w-3 animate-spin text-primary shrink-0" />
                  <span className="text-[11px] text-primary font-mono tracking-wide">{currentStep}</span>
                </div>
              </div>
            )}

            {/* Activity Feed */}
            <div className="flex-1 overflow-auto p-3">
              {activityLog.length === 0 && !isAnyAiPending ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <Sparkles className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground mb-1">
                      {mode === "project" ? "Generate a Project" : "Chat with AI"}
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {mode === "project"
                        ? "Describe what to build. AI will scan your project and create all files and folders."
                        : "Ask AI to write, edit, explain, or fix code in your current file."}
                    </p>
                  </div>
                  {mode === "chat" && ide.state.activeFile && (
                    <div className="flex gap-1.5 mt-1">
                      <button
                        onClick={handleExplain}
                        disabled={explainCode.isPending}
                        className="text-[10px] px-2.5 py-1 rounded border border-border hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors font-medium flex items-center gap-1"
                      >
                        <BookOpen className="h-3 w-3" /> Explain file
                      </button>
                      <button
                        onClick={handleFix}
                        disabled={fixCode.isPending}
                        className="text-[10px] px-2.5 py-1 rounded border border-border hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors font-medium flex items-center gap-1"
                      >
                        <Wrench className="h-3 w-3" /> Fix errors
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-0">
                  {activityLog.map((event) => (
                    <ActivityItem key={event.id} event={event} />
                  ))}
                  {isAnyAiPending && (
                    <div className="flex gap-2.5">
                      <div className="w-5 h-5 rounded flex items-center justify-center bg-[#1c1d22] border border-border/60 shrink-0 mt-0.5">
                        <Loader2 className="h-3 w-3 animate-spin text-primary" />
                      </div>
                      <div className="flex items-center gap-1.5 pb-3 pt-0.5">
                        <span className="text-[11px] text-muted-foreground font-mono">{currentStep}</span>
                        <span className="flex gap-0.5">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="w-1 h-1 rounded-full bg-primary/60 animate-bounce"
                              style={{ animationDelay: `${i * 150}ms` }}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  )}
                  <div ref={activityEndRef} />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-3 bg-[#0d0e12] border-t border-border/40 shrink-0">
              {activityLog.length > 0 && (
                <div className="flex items-center justify-between mb-2">
                  <button
                    onClick={handleExplain}
                    disabled={!ide.state.activeFile || isAnyAiPending}
                    className="text-[10px] px-2 py-0.5 rounded border border-border/60 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors flex items-center gap-1 disabled:opacity-40"
                  >
                    <BookOpen className="h-2.5 w-2.5" /> Explain
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleFix}
                      disabled={!ide.state.activeFile || isAnyAiPending}
                      className="text-[10px] px-2 py-0.5 rounded border border-border/60 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors flex items-center gap-1 disabled:opacity-40"
                    >
                      <Wrench className="h-2.5 w-2.5" /> Fix
                    </button>
                    <button
                      onClick={() => setActivityLog([])}
                      className="text-[10px] px-2 py-0.5 rounded border border-border/60 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors flex items-center gap-1"
                    >
                      <Trash2 className="h-2.5 w-2.5" /> Clear
                    </button>
                  </div>
                </div>
              )}
              <div className="relative border border-border/60 bg-[#13141a] rounded overflow-hidden focus-within:border-primary/50 transition-colors">
                <Textarea
                  className="min-h-[72px] max-h-32 bg-transparent border-none focus-visible:ring-0 resize-none text-[12px] p-2.5 pb-8 shadow-none font-mono"
                  placeholder={
                    mode === "project"
                      ? "Describe a project... AI will check existing files first"
                      : "Ask AI to edit, add a feature, or explain..."
                  }
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleGenerate();
                    }
                  }}
                />
                <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-center justify-between">
                  <span className="text-[9px] text-muted-foreground/50 font-mono">
                    {fileCount} files · Enter to send
                  </span>
                  <Button
                    size="sm"
                    className="h-5 px-2.5 text-[10px] bg-primary hover:bg-primary/90 text-[#0d0e12] font-bold rounded-sm"
                    onClick={handleGenerate}
                    disabled={isAnyAiPending || !prompt.trim()}
                  >
                    {isAnyAiPending ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : (
                      <Send className="h-2.5 w-2.5" />
                    )}
                    <span className="ml-1">{mode === "project" ? "GENERATE" : "SEND"}</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── OUTPUT TAB ── */}
        {activeTab === "output" && (
          <div className="flex flex-col h-full bg-[#0d1117]">
            <div className="h-8 border-b border-border/40 bg-[#0d0e12] flex items-center justify-between px-3 shrink-0">
              <span className="text-[10px] font-bold tracking-widest text-muted-foreground/70">CONSOLE</span>
              <div className="flex items-center gap-1">
                {output?.status === "error" && !isRunning && (
                  <button
                    onClick={handleFix}
                    disabled={fixCode.isPending}
                    className="flex items-center gap-1 h-5 px-2 text-[10px] font-bold text-[#f85149] hover:bg-[#f85149]/10 rounded transition-colors border border-[#f85149]/30"
                  >
                    {fixCode.isPending ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wrench className="h-2.5 w-2.5" />}
                    AUTO FIX
                  </button>
                )}
                <button
                  onClick={() => setOutput(null)}
                  className="h-5 w-5 flex items-center justify-center rounded hover:bg-white/10 text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3 font-mono text-[12px] leading-relaxed">
              {isRunning ? (
                <div className="flex items-center gap-2 text-primary font-bold tracking-widest text-[10px] pt-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  EXECUTING...
                </div>
              ) : runHistory.length > 0 ? (
                <div className="flex flex-col gap-5">
                  {runHistory.map((item, idx) => (
                    <div key={idx} className={idx > 0 ? "opacity-40 grayscale" : ""}>
                      <div className="flex items-center gap-2 mb-2 text-[10px] font-bold tracking-wider">
                        {item.status === "success" ? (
                          <span className="flex items-center gap-1 text-[#3fb950]">
                            <CheckCircle2 className="h-3 w-3" /> SUCCESS
                          </span>
                        ) : item.status === "error" ? (
                          <span className="flex items-center gap-1 text-[#f85149]">
                            <AlertCircle className="h-3 w-3" /> ERROR
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[#d29922]">
                            <Clock className="h-3 w-3" /> TIMEOUT
                          </span>
                        )}
                        <span className="text-muted-foreground/50 font-normal">
                          {item.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                        {item.time && <span className="text-muted-foreground/40">· {item.time}ms</span>}
                      </div>
                      <div className="border-l-2 border-border/40 pl-3 space-y-1">
                        {item.stdout && (
                          <pre className="whitespace-pre-wrap break-words text-[#c9d1d9]">{item.stdout}</pre>
                        )}
                        {item.stderr && (
                          <pre className="whitespace-pre-wrap break-words text-[#f85149]">{item.stderr}</pre>
                        )}
                        {!item.stdout && !item.stderr && (
                          <span className="text-muted-foreground/40 italic text-[11px]">No output</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground/30">
                  <Terminal className="h-8 w-8" />
                  <span className="text-[11px] font-mono">Run your code to see output</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── PREVIEW TAB ── */}
        {activeTab === "preview" && (
          <div className="flex flex-col h-full">
            {/* Browser chrome bar */}
            <div className="h-9 border-b border-border/40 bg-[#0d0e12] flex items-center gap-2 px-2 shrink-0">
              <div className="flex items-center gap-1 shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#f85149]/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#d29922]/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#3fb950]/60" />
              </div>

              <div className="flex-1 flex items-center gap-1.5 bg-[#13141a] border border-border/40 rounded-sm px-2 h-6 min-w-0">
                <Globe className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                <span className="text-[10px] font-mono text-muted-foreground/60 truncate">
                  {hasHtml
                    ? Object.keys(ide.state.files).find((f) => f.endsWith(".html")) || "preview"
                    : "no-html-file"}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setViewport("desktop")}
                  title="Desktop"
                  className={`h-5 w-5 rounded flex items-center justify-center transition-colors ${viewport === "desktop" ? "bg-primary/20 text-primary" : "text-muted-foreground/50 hover:text-muted-foreground"}`}
                >
                  <Monitor className="h-3 w-3" />
                </button>
                <button
                  onClick={() => setViewport("tablet")}
                  title="Tablet"
                  className={`h-5 w-5 rounded flex items-center justify-center transition-colors ${viewport === "tablet" ? "bg-primary/20 text-primary" : "text-muted-foreground/50 hover:text-muted-foreground"}`}
                >
                  <Tablet className="h-3 w-3" />
                </button>
                <button
                  onClick={() => setViewport("mobile")}
                  title="Mobile"
                  className={`h-5 w-5 rounded flex items-center justify-center transition-colors ${viewport === "mobile" ? "bg-primary/20 text-primary" : "text-muted-foreground/50 hover:text-muted-foreground"}`}
                >
                  <Smartphone className="h-3 w-3" />
                </button>
                <div className="w-px h-4 bg-border/40 mx-0.5" />
                <button
                  onClick={refreshPreview}
                  title="Refresh"
                  className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/5 transition-colors"
                >
                  <RefreshCcw className="h-3 w-3" />
                </button>
                <button
                  onClick={openPreviewInNewTab}
                  title="Open in new tab"
                  className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/5 transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Auto-refresh toggle */}
            <div className="flex items-center justify-between px-3 h-6 border-b border-border/30 bg-[#0a0b0f] shrink-0">
              <button
                onClick={() => setAutoRefresh((v) => !v)}
                className={`flex items-center gap-1.5 text-[9px] font-mono tracking-wide transition-colors ${autoRefresh ? "text-primary" : "text-muted-foreground/50"}`}
              >
                <div className={`w-5 h-2.5 rounded-full border transition-colors relative ${autoRefresh ? "bg-primary border-primary" : "bg-transparent border-border/60"}`}>
                  <div className={`absolute top-0.5 w-1.5 h-1.5 rounded-full bg-white transition-all ${autoRefresh ? "left-3" : "left-0.5"}`} />
                </div>
                AUTO-REFRESH
              </button>
              {!hasHtml && (
                <span className="text-[9px] text-[#d29922] font-mono">No HTML file — add index.html</span>
              )}
            </div>

            {/* iframe with viewport */}
            <div className="flex-1 bg-[#1a1b20] flex items-start justify-center overflow-auto p-2">
              <div
                className="bg-white h-full transition-all duration-300 shadow-lg shadow-black/40"
                style={{ width: VIEWPORT_WIDTHS[viewport], minHeight: "100%" }}
              >
                <iframe
                  ref={iframeRef}
                  title="Live Preview"
                  className="w-full h-full border-none"
                  srcDoc={previewHtml}
                  sandbox="allow-scripts allow-same-origin allow-forms"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
