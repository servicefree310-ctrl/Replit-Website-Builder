import { useState, useCallback, useMemo } from 'react';

export interface FileData {
  content: string;
  language: string;
  isDirty?: boolean;
}

export interface IdeState {
  projectName: string;
  files: Record<string, FileData>;
  activeFile: string | null;
  openTabs: string[];
}

export function useIdeState() {
  const [state, setState] = useState<IdeState>({
    projectName: "Untitled Project",
    files: {
      "main.py": {
        content: "# Welcome to Nexus IDE\n# Describe a project above and click Generate Project\n# Or write your own code and click Run\n\nprint('Hello, Nexus IDE!')",
        language: "python"
      }
    },
    activeFile: "main.py",
    openTabs: ["main.py"]
  });

  const setProjectName = useCallback((name: string) => {
    setState(s => ({ ...s, projectName: name }));
  }, []);

  const openFile = useCallback((path: string) => {
    setState(s => {
      const openTabs = s.openTabs.includes(path) ? s.openTabs : [...s.openTabs, path];
      return { ...s, activeFile: path, openTabs };
    });
  }, []);

  const closeFile = useCallback((path: string) => {
    setState(s => {
      const openTabs = s.openTabs.filter(t => t !== path);
      let activeFile = s.activeFile;
      if (activeFile === path) {
        activeFile = openTabs.length > 0 ? openTabs[openTabs.length - 1] : null;
      }
      return { ...s, openTabs, activeFile };
    });
  }, []);

  const updateFileContent = useCallback((path: string, content: string) => {
    setState(s => {
      if (!s.files[path]) return s;
      return {
        ...s,
        files: {
          ...s.files,
          [path]: { ...s.files[path], content, isDirty: true }
        }
      };
    });
  }, []);

  const markFileSaved = useCallback((path: string) => {
    setState(s => {
      if (!s.files[path]) return s;
      return {
        ...s,
        files: {
          ...s.files,
          [path]: { ...s.files[path], isDirty: false }
        }
      };
    });
  }, []);

  const createFile = useCallback((path: string, language: string, content: string = "") => {
    setState(s => ({
      ...s,
      files: { ...s.files, [path]: { content, language, isDirty: false } },
      openTabs: [...s.openTabs, path],
      activeFile: path
    }));
  }, []);

  const deleteFile = useCallback((path: string) => {
    setState(s => {
      const { [path]: _, ...remainingFiles } = s.files;
      const openTabs = s.openTabs.filter(t => t !== path);
      let activeFile = s.activeFile;
      if (activeFile === path) {
        activeFile = openTabs.length > 0 ? openTabs[openTabs.length - 1] : null;
      }
      return {
        ...s,
        files: remainingFiles,
        openTabs,
        activeFile
      };
    });
  }, []);

  const generateProjectFiles = useCallback((newFiles: { path: string, content: string, language: string }[], entryFile?: string) => {
    setState(s => {
      const updatedFiles = { ...s.files };
      newFiles.forEach(f => {
        updatedFiles[f.path] = { content: f.content, language: f.language, isDirty: false };
      });
      
      const newTabs = [...s.openTabs];
      newFiles.forEach(f => {
        if (!newTabs.includes(f.path)) newTabs.push(f.path);
      });
      
      const activeFile = entryFile || (newFiles.length > 0 ? newFiles[0].path : s.activeFile);
      
      return {
        ...s,
        files: updatedFiles,
        openTabs: newTabs,
        activeFile
      };
    });
  }, []);

  return {
    state,
    setProjectName,
    openFile,
    closeFile,
    updateFileContent,
    markFileSaved,
    createFile,
    deleteFile,
    generateProjectFiles
  };
}
