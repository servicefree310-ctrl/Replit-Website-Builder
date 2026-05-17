import { useIdeState } from "@/hooks/useIdeState";
import { Language } from "@workspace/api-client-react";
import Editor from "@monaco-editor/react";
import { X, Code2 } from "lucide-react";
import { useEffect, useRef } from "react";

interface EditorAreaProps {
  ide: ReturnType<typeof useIdeState>;
  languages: Language[];
}

export function EditorArea({ ide, languages }: EditorAreaProps) {
  const activeFileContent = ide.state.activeFile ? ide.state.files[ide.state.activeFile]?.content || "" : "";
  const activeFileLangId = ide.state.activeFile ? ide.state.files[ide.state.activeFile]?.language : "";
  
  const monacoLang = languages.find(l => l.id === activeFileLangId)?.monacoLang || "plaintext";

  const handleEditorChange = (value: string | undefined) => {
    if (ide.state.activeFile && value !== undefined) {
      ide.updateFileContent(ide.state.activeFile, value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (ide.state.activeFile) {
        ide.markFileSaved(ide.state.activeFile);
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0c]" onKeyDown={handleKeyDown}>
      {/* Tabs */}
      <div className="flex items-end h-10 border-b border-border bg-[#050505] overflow-x-auto scrollbar-hide">
        {ide.state.openTabs.map(path => {
          const isActive = ide.state.activeFile === path;
          const isDirty = ide.state.files[path]?.isDirty;
          
          return (
            <div 
              key={path}
              className={`flex items-center gap-2 h-9 px-3 min-w-[120px] max-w-[200px] border-r border-border cursor-pointer text-xs font-mono transition-colors group relative ${isActive ? 'bg-[#0a0a0c] text-foreground border-t-2 border-t-primary' : 'bg-[#101014] text-muted-foreground hover:bg-[#15151a] border-t-2 border-t-transparent'}`}
              onClick={() => ide.openFile(path)}
            >
              <span className="truncate flex-1">{path.split('/').pop()}</span>
              
              <div className="flex items-center justify-center w-5 h-5 shrink-0">
                {isDirty ? (
                  <div className={`w-2 h-2 rounded-full transition-all ${isActive ? 'bg-primary' : 'bg-muted-foreground'} group-hover:hidden`} />
                ) : null}
                <button 
                  className={`w-4 h-4 flex items-center justify-center rounded hover:bg-white/10 ${isDirty ? 'hidden group-hover:flex' : 'opacity-0 group-hover:opacity-100'} ${isActive ? 'opacity-100' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    ide.closeFile(path);
                  }}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Editor */}
      <div className="flex-1 relative">
        {ide.state.activeFile ? (
          <Editor
            height="100%"
            language={monacoLang}
            theme="vs-dark"
            value={activeFileContent}
            onChange={handleEditorChange}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              fontFamily: "JetBrains Mono, monospace",
              lineHeight: 1.6,
              padding: { top: 16, bottom: 16 },
              scrollBeyondLastLine: false,
              smoothScrolling: true,
              cursorBlinking: "smooth",
              renderLineHighlight: "all",
              fontLigatures: true,
            }}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
            <Code2 className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-sm font-medium">Select a file to edit</p>
            <p className="text-xs opacity-50 mt-1">Or use the AI Assistant to generate a project</p>
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div className="h-6 flex items-center justify-end px-4 bg-primary text-primary-foreground text-[10px] font-mono tracking-wider font-bold shrink-0">
        <div className="flex items-center gap-4">
          <span>{ide.state.activeFile ? (ide.state.files[ide.state.activeFile]?.isDirty ? "UNSAVED" : "SAVED") : ""}</span>
          <span>{monacoLang.toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}
