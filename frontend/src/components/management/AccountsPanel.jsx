import Toast from "../ui/Toast";
import { confirmDialog } from "../ui/confirmDialog";
import Skeleton from "../ui/Skeleton";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { can } from "../../utils/permissions";

const GROUPS = [
  ["Full or company-wide access", ["SUPER_ADMIN", "ADMIN", "EXECUTIVE", "AUDITOR"]],
  ["Support functions", ["IT_ADMIN", "HR_MANAGER", "COORDINATOR"]],
  ["Leads a group", ["DEPARTMENT_HEAD", "PROJECT_MANAGER", "MANAGER", "TEAM_LEAD"]],
  ["Individual", ["EMPLOYEE", "CONTRACTOR"]],
];
export default function AccountsPanel() {
  const { user: me } = useAuth();
  const isSuperAdmin = me?.role === "SUPER_ADMIN";
  const [roles, setRoles] = useState([]);
  useEffect(() => { api("/users/roles").then(setRoles).catch((e) => setError(e.message)); }, []);
  // Mirrors the server rule: privileged roles and accounts belong to the Super Administrator.
  const locked = (u) => u.id === me?.id || (!isSuperAdmin && roles.find((r) => r.role === u.role)?.privileged);
  const [rows, setRows] = useState([]);
  const [suggested, setSuggested] = useState({});
  useEffect(() => {
    Promise.all([api("/departments/catalogue"), api("/employees", { params: { page: 1, page_size: 200 } })])
      .then(([departments, people]) => {
        const access = Object.fromEntries(departments.flatMap((d) => d.roles.flatMap((r) => r.sub_roles.map((t) => [t.title.toLowerCase(), t.access]))));
        setSuggested(Object.fromEntries(people.items.map((p) => [p.id, { name: p.full_name, title: p.designation, role: access[p.designation?.trim().toLowerCase()] }])));
      })
      .catch(() => {});
  }, []);
  const [query, setQuery] = useState("");
  const [disabledOnly, setDisabledOnly] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    try { const page = await api("/users", { params: { page: 1, page_size: 200, q: query || undefined } }); setRows(page.items || []); setError(""); }
    catch (e) { setError(e.message); } finally { setLoaded(true); }
  }, [query]);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => (disabledOnly ? rows.filter((u) => !u.is_active) : rows), [rows, disabledOnly]);

  async function update(id, path, body) {
    setBusy(id); setError(""); setNotice("");
    try { await api(`/users/${id}/${path}`, { method: "PATCH", body }); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  }

  async function deletePermanently(u, erase) {
    const question = erase
      ? `Erase ${u.email} completely?\n\nThis deletes the login account AND the linked employee record (so the employee code and email are free again), plus assignment history, voice profile, email logs and meeting attendance. Meeting transcripts, task titles and meeting audio are not rewritten. This cannot be undone.`
      : `Permanently delete the login account ${u.email}?\n\nThe employee record (code, email, history) stays in the directory. This cannot be undone.`;
    if (!await confirmDialog(question)) return;
    setBusy(u.id); setError(""); setNotice("");
    try {
      await api(`/users/${u.id}/permanent`, { method: "DELETE", params: erase ? { erase: true } : undefined });
      setNotice(erase ? `${u.email} was erased completely.` : `The account ${u.email} was permanently deleted.`);
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(""); }
  }

  return <div className={`manage-section${!loaded ? " is-loading" : ""}`}>
    <div className="rd-manage-directory-head rd-manage-accounts-head">
      <div className="rd-manage-directory-title"><h2>Accounts & permissions</h2><p className="muted">Manage sign-in identities separately from the employee directory.</p></div>
      <label className="rd-manage-search"><input aria-label="Search accounts" placeholder="Email address or account ID" value={query} onChange={(e) => setQuery(e.target.value)}/></label>
    </div>
    <label className="check-field"><input type="checkbox" checked={disabledOnly} onChange={(e) => setDisabledOnly(e.target.checked)}/>Show disabled accounts only</label>
    {error && <p className="form-error">{error}</p>}
    <Toast message={notice} onDone={() => setNotice("")} />
    <div className="rows account-list">{visible.map((u) => <article className="data-row account-row" key={u.id}>
      <div className="account-summary">
        <strong>{suggested[u.employee_id]?.name || u.email}{u.id === me?.id ? " (you)" : ""}</strong>
        <p className="muted">{[suggested[u.employee_id]?.name && u.email, suggested[u.employee_id]?.title, u.is_verified ? "Verified" : "Unverified", !u.employee_id && "No employee record"].filter(Boolean).join(" · ")}</p>
        <details className="account-id-block"><summary>Account ID</summary><small className="mono">{u.id}</small></details>
      </div>
      <div className="account-controls">
        <label className="field account-role-control"><span className="label">Access role</span><select aria-label={`Role for ${u.email}`} value={u.role} disabled={busy === u.id || !can(me, "accounts.assign_roles") || locked(u)} onChange={(e) => update(u.id, "role", { role: e.target.value })}>{GROUPS.map(([group, keys]) => <optgroup key={group} label={group}>{roles.filter((r) => keys.includes(r.role)).map((r) => <option key={r.role} value={r.role} disabled={!isSuperAdmin && r.privileged}>{r.label}</option>)}</optgroup>)}</select><small className="muted">{roles.find((r) => r.role === u.role)?.description}</small>{suggested[u.employee_id]?.role && suggested[u.employee_id].role !== u.role && <small>Usual access for {suggested[u.employee_id].title}: {roles.find((r) => r.role === suggested[u.employee_id].role)?.label}</small>}</label>
        <label className={`check-field account-active-control ${u.is_active ? "is-active" : "is-disabled"}`} title="Toggle whether this account can sign in"><input type="checkbox" checked={u.is_active} disabled={busy === u.id || locked(u)} onChange={(e) => update(u.id, "active", { is_active: e.target.checked })}/><span className="account-status-switch" aria-hidden="true"><i/></span><span className="account-active-copy">{u.is_active ? "Active" : "Disabled"}</span></label>
        {isSuperAdmin && !u.is_active && u.id !== me?.id && <div className="account-danger-actions">
          <button className="text-button danger-link" disabled={busy === u.id} onClick={() => deletePermanently(u, false)}>{busy === u.id ? "Deleting…" : "Delete account"}</button>
          <button className="text-button danger-link" disabled={busy === u.id} onClick={() => deletePermanently(u, true)}>Erase completely</button>
        </div>}
      </div>
    </article>)}{visible.length === 0 && <div className="rd-manage-empty rd-manage-empty--account"><span className="rd-manage-empty-index">08</span><div className="rd-manage-empty-copy"><span className="label">ACCESS REGISTER</span><h3>{disabledOnly ? "No disabled accounts." : "No accounts to show."}</h3><p>{disabledOnly ? "Every account in the register is currently active." : "Login accounts will appear here as people are invited into the workspace."}</p></div></div>}</div>
    {!loaded && <Skeleton variant="account" />}
    </div>;
}
