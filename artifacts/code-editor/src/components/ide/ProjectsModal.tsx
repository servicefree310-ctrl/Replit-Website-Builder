import { useState, useRef } from "react";
import { useProjects, useDeleteProject, Project, ProjectFile } from "@/hooks/useProjects";
import { Loader2, Trash2, FolderOpen, Download, Upload, Clock, X, Save } from "lucide-react";

interface ProjectsModalProps {
  onClose: () => void;
  onLoad: (project: Project) => void;
  currentName: string;
  currentFiles: Record<string, ProjectFile>;
  onSave: () => void;
  isSaving: boolean;
  savedProjectId: string | null;
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) +
    " · " + d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function ProjectsModal({ onClose, onLoad, currentName, currentFiles, onSave, isSaving, savedProjectId }: ProjectsModalProps) {
  const { data: projects, isLoading } = useProjects();
  const deleteProject = useDeleteProject();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this project?")) return;
    setDeletingId(id);
    await deleteProject.mutateAsync(id).catch(() => null);
    setDeletingId(null);
  };

  const handleExport = () => {
    const data = { name: currentName, files: currentFiles, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentName.replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (!data.files) throw new Error("Invalid format");
        onLoad({ id: "", name: data.name || file.name.replace(".json", ""), files: data.files, language: "python", createdAt: "", updatedAt: "" });
        onClose();
      } catch {
        alert("Invalid project file. Please export a .json project first.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-[#13141a] border border-border/60 rounded-xl w-full max-w-lg shadow-2xl flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/40">
          <h2 className="text-sm font-bold text-foreground">My Projects</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="px-5 py-3 border-b border-border/30 flex gap-2">
          <button
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-1.5 h-7 px-3 text-[11px] font-semibold bg-primary text-[#0d0e12] rounded-[5px] hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
            {savedProjectId ? "Update Saved" : "Save Current"}
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 h-7 px-3 text-[11px] font-medium border border-border/60 text-muted-foreground hover:text-foreground hover:bg-white/5 rounded-[5px] transition-colors"
          >
            <Download className="h-3 w-3" /> Export .json
          </button>
          <button
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1.5 h-7 px-3 text-[11px] font-medium border border-border/60 text-muted-foreground hover:text-foreground hover:bg-white/5 rounded-[5px] transition-colors"
          >
            <Upload className="h-3 w-3" /> Import .json
          </button>
          <input ref={importRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
        </div>

        {/* Project List */}
        <div className="flex-1 overflow-auto p-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Loading projects...</span>
            </div>
          ) : !projects?.length ? (
            <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
              <FolderOpen className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No saved projects yet.</p>
              <p className="text-[11px] text-muted-foreground/60">Save your current project to see it here.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {projects.map((p) => (
                <div
                  key={p.id}
                  onClick={() => { onLoad(p); onClose(); }}
                  className="group flex items-center justify-between p-3 rounded-lg border border-border/40 bg-[#0d0e12] hover:bg-[#1c1d24] hover:border-primary/30 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      <FolderOpen className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-foreground truncate">{p.name}</p>
                      <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1 mt-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {formatDate(p.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => handleDelete(p.id, e)}
                      disabled={deletingId === p.id}
                      className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-[#f85149] hover:bg-[#f85149]/10 transition-colors"
                    >
                      {deletingId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
