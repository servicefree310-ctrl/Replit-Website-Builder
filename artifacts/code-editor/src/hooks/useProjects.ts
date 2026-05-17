import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/react";

export interface ProjectFile {
  content: string;
  language: string;
  isDirty?: boolean;
}

export interface Project {
  id: string;
  name: string;
  files: Record<string, ProjectFile>;
  language: string;
  createdAt: string;
  updatedAt: string;
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string, options?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function useProjects() {
  const { user } = useUser();
  return useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: () => apiFetch("/api/projects"),
    enabled: !!user,
    staleTime: 30_000,
  });
}

export function useSaveProject() {
  const qc = useQueryClient();
  return useMutation<Project, Error, { id?: string; name: string; files: Record<string, ProjectFile>; language: string }>({
    mutationFn: ({ id, name, files, language }) =>
      apiFetch(id ? `/api/projects/${id}` : "/api/projects", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify({ name, files, language }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => apiFetch(`/api/projects/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useLoadProject() {
  return useMutation<Project, Error, string>({
    mutationFn: (id) => apiFetch(`/api/projects/${id}`),
  });
}
