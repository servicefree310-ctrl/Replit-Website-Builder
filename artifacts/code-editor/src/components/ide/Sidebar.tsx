import { Folder, FolderOpen, FileCode, FileJson, FileText, Plus, Trash2, ChevronRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIdeState } from "@/hooks/useIdeState";
import { useState } from "react";
import { Language } from "@workspace/api-client-react";

interface SidebarProps {
  ide: ReturnType<typeof useIdeState>;
  languages: Language[];
}

type FileTree = {
  [key: string]: FileTree | string;
};

export function Sidebar({ ide, languages }: SidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({"root": true});

  const toggleFolder = (folder: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedFolders(prev => ({...prev, [folder]: !prev[folder]}));
  };

  const getFileIcon = (filename: string) => {
    if (filename.endsWith('.ts') || filename.endsWith('.tsx') || filename.endsWith('.js')) return <FileCode className="w-3.5 h-3.5 text-[#e3b341]" />;
    if (filename.endsWith('.html') || filename.endsWith('.css')) return <FileCode className="w-3.5 h-3.5 text-[#e34c26]" />;
    if (filename.endsWith('.json')) return <FileJson className="w-3.5 h-3.5 text-[#cb3837]" />;
    if (filename.endsWith('.py')) return <FileCode className="w-3.5 h-3.5 text-[#3572A5]" />;
    return <FileText className="w-3.5 h-3.5 text-muted-foreground" />;
  };

  const files = Object.keys(ide.state.files);

  // Build tree
  const tree: FileTree = {};
  files.forEach(path => {
    const parts = path.split('/');
    let current = tree;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!current[parts[i]]) current[parts[i]] = {};
      current = current[parts[i]] as FileTree;
    }
    current[parts[parts.length - 1]] = path;
  });

  const handleNewFile = () => {
    const name = prompt("Enter file name (e.g. src/index.ts):");
    if (!name) return;
    
    // Guess language
    let langId = "plaintext";
    if (name.endsWith('.js') || name.endsWith('.jsx')) langId = "javascript";
    else if (name.endsWith('.ts') || name.endsWith('.tsx')) langId = "typescript";
    else if (name.endsWith('.py')) langId = "python";
    else if (name.endsWith('.rs')) langId = "rust";
    else if (name.endsWith('.go')) langId = "go";
    else if (name.endsWith('.json')) langId = "json";
    else if (name.endsWith('.html')) langId = "html";
    else if (name.endsWith('.css')) langId = "css";
    
    ide.createFile(name, langId, "");
  };

  const handleDelete = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Delete ${path}?`)) {
      ide.deleteFile(path);
    }
  };

  const renderTree = (node: FileTree, pathPrefix: string = "", depth: number = 0) => {
    return Object.entries(node).sort(([aKey, aVal], [bKey, bVal]) => {
       const aIsFolder = typeof aVal !== 'string';
       const bIsFolder = typeof bVal !== 'string';
       if (aIsFolder && !bIsFolder) return -1;
       if (!aIsFolder && bIsFolder) return 1;
       return aKey.localeCompare(bKey);
    }).map(([name, val]) => {
      const fullPath = pathPrefix ? `${pathPrefix}/${name}` : name;
      const isFolder = typeof val !== 'string';
      const folderKey = `folder-${fullPath}`;

      if (isFolder) {
        const isExpanded = expandedFolders[folderKey];
        return (
          <div key={folderKey} className="w-full">
            <div 
              className="flex items-center gap-1.5 px-2 py-1 cursor-pointer hover:bg-white/5 rounded text-muted-foreground transition-colors group"
              style={{ paddingLeft: `${(depth * 12) + 8}px` }}
              onClick={(e) => toggleFolder(folderKey, e)}
            >
              {isExpanded ? <ChevronDown className="w-3 h-3 opacity-50" /> : <ChevronRight className="w-3 h-3 opacity-50" />}
              {isExpanded ? <FolderOpen className="w-3.5 h-3.5 text-primary" /> : <Folder className="w-3.5 h-3.5 text-primary/80" />}
              <span className="font-medium text-xs text-foreground/80 group-hover:text-foreground">{name}</span>
            </div>
            {isExpanded && (
              <div className="flex flex-col">
                {renderTree(val as FileTree, fullPath, depth + 1)}
              </div>
            )}
          </div>
        );
      } else {
        const path = val as string;
        const isActive = ide.state.activeFile === path;
        const isDirty = ide.state.files[path]?.isDirty;
        
        return (
          <div 
            key={path}
            className={`group flex items-center justify-between py-1.5 cursor-pointer rounded transition-colors ${isActive ? 'bg-primary/10 text-primary' : 'hover:bg-white/5 text-muted-foreground hover:text-foreground'}`}
            style={{ paddingLeft: `${(depth * 12) + 24}px`, paddingRight: '8px' }}
            onClick={() => ide.openFile(path)}
          >
            <div className="flex items-center gap-2 truncate">
              {getFileIcon(path)}
              <span className="truncate text-xs">{name}</span>
            </div>
            
            <div className="flex items-center gap-1.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
              {isDirty && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
              <button className="h-5 w-5 rounded flex items-center justify-center hover:bg-destructive/20 hover:text-destructive text-muted-foreground transition-colors" onClick={(e) => handleDelete(path, e)}>
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            {isDirty && !isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary absolute right-3 opacity-100 group-hover:opacity-0" />}
          </div>
        );
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1d22]">
      <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
        <span className="text-xs font-bold tracking-wide text-foreground opacity-80 flex items-center gap-2">
          Files
        </span>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="h-6 w-6 rounded hover:bg-[#2b2d31]" onClick={handleNewFile}>
            <Plus className="h-3.5 w-3.5 text-foreground" />
          </Button>
        </div>
      </div>
      
      <div className="flex-1 overflow-auto py-2 px-1">
        <div className="flex flex-col">
          <div 
            className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer hover:bg-white/5 rounded text-muted-foreground group mb-1"
            onClick={(e) => toggleFolder("root", e)}
          >
            {expandedFolders["root"] ? <ChevronDown className="w-3 h-3 opacity-50" /> : <ChevronRight className="w-3 h-3 opacity-50" />}
            {expandedFolders["root"] ? <FolderOpen className="w-3.5 h-3.5 text-primary" /> : <Folder className="w-3.5 h-3.5 text-primary/80" />}
            <span className="font-bold text-xs text-foreground tracking-wide">{ide.state.projectName.toUpperCase()}</span>
          </div>
          
          {expandedFolders["root"] && (
            <div className="flex flex-col space-y-0.5">
              {files.length > 0 ? renderTree(tree) : (
                <div className="px-6 py-2 text-muted-foreground/50 italic text-[11px]">No files yet.</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
