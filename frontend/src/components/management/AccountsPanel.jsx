import Toast from "../ui/Toast";
import { confirmDialog } from "../ui/confirmDialog";
import Skeleton from "../ui/Skeleton";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

const ROLES = ["EMPLOYEE", "MANAGER", "ADMIN", "SUPER_ADMIN"];
export default function AccountsPanel() {
  const { user: me } = useAuth();
  const isSuperAdmin = me?.role === "SUPER_ADMIN";
  const [rows, setRows] = useState([]);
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
        <strong>{u.email}</strong>
        <p className="muted">{u.is_verified ? "Verified" : "Unverified"} · {u.employee_id ? `Employee linked: ${u.employee_id.slice(0, 8)}…` : "No employee link"}</p>
        <div className="account-id-block" title={`Account ID: ${u.id}`}>
          <span className="account-id-label">ACCOUNT ID <span>· UNIQUE LOGIN IDENTIFIER</span></span>
          <small className="mono">{u.id}</small>
        </div>
      </div>
      <div className="account-controls">
        <label className="field account-role-control"><span className="label">Access role</span><select aria-label={`Role for ${u.email}`} value={u.role} disabled={busy === u.id} onChange={(e) => update(u.id, "role", { role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className={`check-field account-active-control ${u.is_active ? "is-active" : "is-disabled"}`} title="Toggle whether this account can sign in"><input type="checkbox" checked={u.is_active} disabled={busy === u.id} onChange={(e) => update(u.id, "active", { is_active: e.target.checked })}/><span className="account-status-switch" aria-hidden="true"><i/></span><span className="account-active-copy">{u.is_active ? "Active" : "Disabled"}</span></label>
        {isSuperAdmin && !u.is_active && u.id !== me?.id && <div className="account-danger-actions">
          <button className="text-button danger-link" disabled={busy === u.id} onClick={() => deletePermanently(u, false)}>{busy === u.id ? "Deleting…" : "Delete account"}</button>
          <button className="text-button danger-link" disabled={busy === u.id} onClick={() => deletePermanently(u, true)}>Erase completely</button>
        </div>}
      </div>
    </article>)}{visible.length === 0 && <div className="rd-manage-empty rd-manage-empty--account"><span className="rd-manage-empty-index">07</span><div className="rd-manage-empty-copy"><span className="label">ACCESS REGISTER</span><h3>{disabledOnly ? "No disabled accounts." : "No accounts to show."}</h3><p>{disabledOnly ? "Every account in the register is currently active." : "Login accounts will appear here as people are invited into the workspace."}</p></div></div>}</div>
    {!loaded && <Skeleton variant="account" />}
    </div>;
}
