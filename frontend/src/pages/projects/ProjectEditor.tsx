import { useEffect, useRef, useState, type FormEvent } from "react";

import { toFormError, type FormError } from "@/api/errors";
import { useParties } from "@/api/masters";
import { PROJECT_LABEL, useCreateProject, useUpdateProject, type Project } from "@/api/projects";
import { Button } from "@/components/Button";
import { SelectField, TextAreaField, TextField } from "@/components/Field";
import styles from "@/components/Ledger.module.css";
import { formatMoney } from "@/lib/format";

/** Make a project, or change one. The customer and site are chosen once and then kept for life. */
export function ProjectEditor({
  project,
  onClose,
  onDone,
}: {
  project?: Project;
  onClose: () => void;
  onDone: (project: Project) => void;
}) {
  const create = useCreateProject();
  const update = useUpdateProject();
  const customers = useParties("", "customer");
  const [name, setName] = useState(project?.name ?? "");
  const [partyId, setPartyId] = useState(project ? String(project.party_id) : "");
  const [siteId, setSiteId] = useState(project ? String(project.site_id) : "");
  const [contract, setContract] = useState(project?.contract_value ?? "");
  const [start, setStart] = useState(project?.start_date ?? new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState(project?.end_date ?? "");
  const [notes, setNotes] = useState(project?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<FormError | null>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);

  const titleId = `project-editor-${project?.id ?? "new"}`;
  const pending = create.isPending || update.isPending;
  const party = (customers.data?.items ?? []).find((p) => String(p.id) === partyId);
  const sites = (party?.sites ?? []).filter((s) => s.is_active);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = "Enter the project's name.";
    if (!project && !partyId) found.party = "Choose the customer.";
    if (!project && !siteId) found.site = "Choose the site the bills go to.";
    if (!/^\d+(\.\d{1,2})?$/.test(contract))
      found.contract = "Enter the contract value, like 1500000.";
    if (!start) found.start = "Enter the start date.";
    if (end && start && end < start) found.end = "The end date cannot be before the start date.";
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) return;
    try {
      const saved = project
        ? await update.mutateAsync({
            id: project.id,
            body: {
              name: name.trim(),
              contract_value: contract,
              start_date: start,
              end_date: end || null,
              clear_end_date: !end,
              notes: notes.trim() || null,
            },
          })
        : await create.mutateAsync({
            name: name.trim(),
            party_id: Number(partyId),
            site_id: Number(siteId),
            contract_value: contract,
            start_date: start,
            end_date: end || null,
            notes: notes.trim() || null,
          });
      onDone(saved);
    } catch (err) {
      setServerError(toFormError(err));
    }
  }

  async function mark(body: { on_hold?: boolean; completed?: boolean }) {
    if (!project) return;
    setServerError(null);
    try {
      onDone(await update.mutateAsync({ id: project.id, body }));
    } catch (err) {
      setServerError(toFormError(err));
    }
  }

  const fieldError = (key: string, serverField?: string) =>
    errors[key] ?? (serverField && serverError?.field === serverField ? serverError.message : null);
  const known = ["name", "party_id", "site_id", "end_date"];
  const general =
    serverError && !known.includes(serverError.field ?? "") ? serverError.message : null;

  return (
    <aside
      className={styles.panel}
      aria-labelledby={titleId}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className={styles.panelHead}>
        <h2 id={titleId}>{project ? project.name : "New project"}</h2>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
      {project ? (
        <p className={styles.sub}>
          {PROJECT_LABEL[project.status]} · billed ₹{formatMoney(project.billed)} of ₹
          {formatMoney(project.contract_value)} ({project.progress_pct}%)
        </p>
      ) : null}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <fieldset className={styles.stack} style={{ border: 0, padding: 0, margin: 0 }}>
          <TextField
            ref={first}
            label="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldError("name", "name")}
          />
          {project ? (
            <p className={styles.sub}>
              {project.party_name} · {project.site_name}
            </p>
          ) : (
            <>
              <SelectField
                label="Customer"
                value={partyId}
                error={fieldError("party", "party_id")}
                onChange={(e) => {
                  setPartyId(e.target.value);
                  setSiteId("");
                }}
              >
                <option value="">Choose a customer</option>
                {(customers.data?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Site"
                value={siteId}
                error={fieldError("site", "site_id")}
                onChange={(e) => setSiteId(e.target.value)}
                hint="Billed value is counted from the bills to this site."
              >
                <option value="">{partyId ? "Choose a site" : "Choose a customer first"}</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
            </>
          )}
          <TextField
            label="Contract value (₹)"
            inputMode="decimal"
            value={contract}
            onChange={(e) => setContract(e.target.value)}
            error={fieldError("contract")}
          />
          <TextField
            label="Start date"
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            error={fieldError("start")}
          />
          <TextField
            label="End date (optional)"
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            error={fieldError("end", "end_date")}
          />
          <TextAreaField label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </fieldset>
        {general ? (
          <p role="alert" className={styles.formError}>
            {general}
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Saving…" : project ? "Save changes" : "Save project"}
          </Button>
          {project && !project.completed_on ? (
            <Button onClick={() => void mark({ on_hold: !project.on_hold })} disabled={pending}>
              {project.on_hold ? "Resume" : "Put on hold"}
            </Button>
          ) : null}
          {project ? (
            <Button
              onClick={() => void mark({ completed: !project.completed_on })}
              disabled={pending}
            >
              {project.completed_on ? "Reopen" : "Mark completed"}
            </Button>
          ) : null}
        </div>
      </form>
    </aside>
  );
}
