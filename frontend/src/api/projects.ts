import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, json } from "./client";

/** Projects (SPEC rule B19). Owner and accountant only: counter staff get a 403. */

export type ProjectStatus = "in_progress" | "at_risk" | "completed" | "on_hold";

export interface Project {
  id: number;
  name: string;
  party_id: number;
  party_name: string;
  site_id: number;
  site_name: string;
  contract_value: string;
  billed: string;
  progress_pct: string;
  start_date: string;
  end_date: string | null;
  on_hold: boolean;
  completed_on: string | null;
  status: ProjectStatus;
  notes: string | null;
}

export interface ProjectCounts {
  in_progress: number;
  at_risk: number;
  completed: number;
  on_hold: number;
  total: number;
}

export interface ProjectCreate {
  name: string;
  party_id: number;
  site_id: number;
  contract_value: string;
  start_date: string;
  end_date?: string | null;
  notes?: string | null;
}

export interface ProjectUpdate {
  name?: string;
  contract_value?: string;
  start_date?: string;
  end_date?: string | null;
  clear_end_date?: boolean;
  on_hold?: boolean;
  completed?: boolean;
  notes?: string | null;
}

export const PROJECT_LABEL: Record<ProjectStatus, string> = {
  in_progress: "In Progress",
  at_risk: "At Risk",
  completed: "Completed",
  on_hold: "On Hold",
};

export function useProjects(q: string, status: string, enabled = true) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  return useQuery({
    queryKey: ["projects", q, status],
    enabled,
    queryFn: () => api<Project[]>(`/projects?${params.toString()}`),
  });
}

export function useProjectCounts(enabled = true) {
  return useQuery({
    queryKey: ["projects", "counts"],
    enabled,
    retry: false,
    queryFn: () => api<ProjectCounts>("/projects/counts"),
  });
}

export function useCreateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ProjectCreate) =>
      api<Project>("/projects", { method: "POST", body: json(body) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useUpdateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProjectUpdate }) =>
      api<Project>(`/projects/${id}`, { method: "PATCH", body: json(body) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["projects"] }),
  });
}
