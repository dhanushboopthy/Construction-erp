import { useCallback, useState } from "react";
import { Plus } from "lucide-react";

import { PROJECT_LABEL, useProjects, type Project, type ProjectStatus } from "@/api/projects";
import { Button } from "@/components/Button";
import { DataTable, PrimaryCell, type Column } from "@/components/DataTable";
import styles from "@/components/Ledger.module.css";
import { PageHeader } from "@/components/PageHeader";
import { ProgressBar } from "@/components/ProgressBar";
import { StatusPill, type PillTone } from "@/components/StatusPill";
import { TableToolbar } from "@/components/TableToolbar";
import { useTableFilters } from "@/hooks/useTableFilters";
import { formatDay, formatMoney, plural } from "@/lib/format";
import { useShortcut } from "@/shortcuts/ShortcutsContext";

import { ProjectEditor } from "./ProjectEditor";

type Mode = { kind: "closed" } | { kind: "new" } | { kind: "edit"; id: number };

const TONE: Record<ProjectStatus, PillTone> = {
  in_progress: "info",
  at_risk: "critical",
  completed: "good",
  on_hold: "warn",
};

const COLUMNS: Column<Project>[] = [
  {
    id: "name",
    header: "Project",
    cell: (p) => <PrimaryCell name={p.name} sub={`${p.party_name} · ${p.site_name}`} />,
  },
  {
    id: "value",
    header: "Contract (₹)",
    numeric: true,
    cell: (p) => formatMoney(p.contract_value),
  },
  {
    id: "progress",
    header: "Progress",
    cell: (p) => (
      <div style={{ minWidth: 140 }}>
        <ProgressBar
          value={Number(p.progress_pct)}
          label={`Billed so far on ${p.name}`}
          tone={p.status === "at_risk" ? "critical" : "accent"}
        />
      </div>
    ),
  },
  { id: "start", header: "Start", cell: (p) => formatDay(p.start_date) },
  { id: "end", header: "End", cell: (p) => (p.end_date ? formatDay(p.end_date) : "—") },
  {
    id: "status",
    header: "Status",
    cell: (p) => <StatusPill tone={TONE[p.status]} label={PROJECT_LABEL[p.status]} />,
  },
];

/** Customers' jobs with contract value, progress (billed over contract) and a worked-out status.
 * Owner and accountant only: counter staff never see contract value. */
export function ProjectsPage() {
  const filters = useTableFilters();
  const query = useProjects(filters.q, filters.status);
  const [mode, setMode] = useState<Mode>({ kind: "closed" });
  const [notice, setNotice] = useState<string | null>(null);

  const openNew = useCallback(() => {
    setNotice(null);
    setMode({ kind: "new" });
  }, []);
  useShortcut("new", openNew);

  const rows = query.data ?? [];
  const selected = mode.kind === "edit" ? rows.find((r) => r.id === mode.id) : undefined;

  return (
    <section aria-labelledby="projects-title" className={styles.page}>
      <PageHeader
        eyebrow="Jobs"
        title="Projects"
        titleId="projects-title"
        subtitle="Contract value, progress and dates for each customer job. Alt+N new project."
        actions={
          <Button variant="primary" onClick={openNew} aria-keyshortcuts="Alt+N">
            <Plus size={18} aria-hidden="true" /> New Project
          </Button>
        }
      />
      <TableToolbar
        filters={filters}
        searchPlaceholder="Project name"
        statusOptions={(Object.keys(PROJECT_LABEL) as ProjectStatus[]).map((s) => ({
          value: s,
          label: PROJECT_LABEL[s],
        }))}
      />
      {notice ? (
        <p role="status" className={styles.saved}>
          {notice}
        </p>
      ) : null}
      <div className={styles.split}>
        <DataTable
          caption="Projects"
          columns={COLUMNS}
          rows={rows}
          rowKey={(r) => r.id}
          selectedKey={selected?.id ?? null}
          onOpen={(p) => {
            setNotice(null);
            setMode({ kind: "edit", id: p.id });
          }}
          loading={query.isPending}
          error={query.isError ? "Projects could not be loaded." : null}
          onRetry={() => void query.refetch()}
          empty={
            filters.q || filters.status
              ? "No project matches. Clear the search or the status."
              : "No projects yet. Press Alt+N to add the first."
          }
          footer={query.isSuccess ? plural(rows.length, "project") : undefined}
        />
        {mode.kind === "new" ? (
          <ProjectEditor
            key="new"
            onClose={() => setMode({ kind: "closed" })}
            onDone={(p) => {
              setNotice("Project saved.");
              setMode({ kind: "edit", id: p.id });
            }}
          />
        ) : selected ? (
          <ProjectEditor
            key={selected.id}
            project={selected}
            onClose={() => setMode({ kind: "closed" })}
            onDone={() => setNotice("Changes saved.")}
          />
        ) : null}
      </div>
    </section>
  );
}
