import QRCode from "qrcode";
import { confirmDialog } from "../components/ui/confirmDialog";
import Toast from "../components/ui/Toast";
import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { api, downloadFile } from "../api/client";
import { Camera } from "lucide-react";
import Avatar, { displayName } from "../components/ui/Avatar";
import PhotoCropper from "../components/ui/PhotoCropper";
import { useAuth } from "../context/AuthContext";
import { can } from "../utils/permissions";

const commaList = (value) => (value || "").split(",").map((x) => x.trim()).filter(Boolean);
const toForm = (s) => ({
  organisation_name: s.organisation_name || "", timezone: s.timezone || "Asia/Kolkata", auto_assign_enabled: !!s.auto_assign_enabled,
  high_confidence_threshold: s.high_confidence_threshold ?? 0.85, medium_confidence_threshold: s.medium_confidence_threshold ?? 0.65,
  reminder_schedule_hours: (s.reminder_schedule_hours || []).join(", "), notify_managers_on_overdue: !!s.notify_managers_on_overdue,
  task_escalation_enabled: !!s.task_escalation_enabled, unacknowledged_escalation_hours: s.unacknowledged_escalation_hours ?? 24,
  overdue_escalation_hours: (s.overdue_escalation_hours || []).join(", "), task_escalation_max_attempts: s.task_escalation_max_attempts ?? 3,
  mom_formats: s.mom_formats || ["PDF", "DOCX"], mom_template: s.mom_template || "default", data_retention_days: s.data_retention_days ?? "",
  company_vocabulary: (s.company_vocabulary || []).join(", "),
});

function Chips({ label, value, onChange, placeholder, numeric }) {
  const [draft, setDraft] = useState("");
  const list = commaList(value);
  function add() {
    const next = commaList(draft).filter((x) => !list.includes(x) && (!numeric || Number.isFinite(Number(x))));
    if (next.length) onChange([...list, ...next].join(", "));
    setDraft("");
  }
  return <div className="field st-chips"><span className="label">{label}</span>
    <div>{list.map((x, i) => <button type="button" key={x + i} aria-label={`Remove ${x}`} onClick={() => onChange(list.filter((_, n) => n !== i).join(", "))}>{x} ×</button>)}
      <input aria-label={label} value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /></div></div>;
}

function Confidence({ form, set }) {
  const high = Number(form.high_confidence_threshold), medium = Number(form.medium_confidence_threshold);
  const pct = (n) => `${Math.round(n * 100)}%`;
  const handle = (key, label, value, lo, hi) => <input type="range" aria-label={label} min="0" max="1" step="0.01" value={value} onChange={(e) => set(key, Math.min(hi, Math.max(lo, Number(e.target.value))))} />;
  return <div className="st-band">
    <div className="st-track">
      <div aria-hidden="true"><i style={{ flexGrow: medium }} /><i style={{ flexGrow: Math.max(0, high - medium) }} /><i style={{ flexGrow: 1 - high }} /></div>
      {handle("medium_confidence_threshold", "Medium starts at", medium, 0.01, high - 0.01)}
      {handle("high_confidence_threshold", "High starts at", high, medium + 0.01, 1)}
    </div>
    <dl>{[["Low", `below ${pct(medium)}`], ["Medium", `${pct(medium)} to ${pct(high)}`], ["High", `${pct(high)} and up`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  </div>;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n) => String(n).padStart(2, "0");

function Birthday({ user }) {
  const { refresh } = useAuth();
  const [month, setMonth] = useState(user?.birthday?.slice(0, 2) || "");
  const [day, setDay] = useState(user?.birthday?.slice(3) || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const days = month ? new Date(2000, Number(month), 0).getDate() : 31;
  async function save(birthday) {
    setError("");
    try {
      await api("/auth/account/birthday", { method: "PUT", body: { birthday } });
      await refresh();
      if (!birthday) { setMonth(""); setDay(""); }
      setMessage(birthday ? "Birthday saved." : "Birthday removed.");
    } catch (e) { setError(e.message); }
  }
  return <section className="manage-panel">
    <h3>Birthday</h3><p className="muted">Optional. Day and month only, used to greet you on the day.</p>
    <form className="st-birthday" onSubmit={(e) => { e.preventDefault(); save(`${month}-${day}`); }}>
      <select required aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}><option value="">Day</option>{Array.from({ length: days }, (_, i) => <option key={i} value={pad(i + 1)}>{i + 1}</option>)}</select>
      <select required aria-label="Month" value={month} onChange={(e) => { setMonth(e.target.value); if (Number(day) > new Date(2000, Number(e.target.value), 0).getDate()) setDay(""); }}><option value="">Month</option>{MONTHS.map((name, i) => <option key={name} value={pad(i + 1)}>{name}</option>)}</select>
      <button className="small-action">Save</button>
    </form>
    {user?.birthday && <button type="button" className="st-forget" onClick={() => save(null)}>Remove birthday</button>}
    {error && <p className="form-error" role="alert">{error}</p>}<Toast message={message} onDone={() => setMessage("")} />
  </section>;
}

function PersonalSettings({ user }) {
  const { logout, refresh } = useAuth();
  const [cropping, setCropping] = useState(null); // the picked file, while it is being cropped
  async function savePhoto(avatar) {
    setCropping(null); setBusy(true); setError(""); setMessage("");
    try {
      await api("/auth/account/avatar", { method: "PUT", body: { avatar } });
      await refresh();
      setMessage(avatar ? "Photo saved." : "Photo removed.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function exportAccount() {
    setBusy(true); setError(""); setMessage("");
    try { await downloadFile("/auth/account/export", "relaewerks-account-export.json"); setMessage("Account export prepared."); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function deleteAccount(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try { await api("/auth/account", { method: "DELETE", body: { confirmation } }); await logout(); }
    catch (e) { setError(e.message); setBusy(false); }
  }
  return <div className="manage-section st-account">
    <section className="st-hero">
      <div className="st-avatar">
      <label className="st-photo"><Avatar user={user} size={128} /><span className="st-cam" title={user?.avatar ? "Change photo" : "Add photo"}><Camera size={17} aria-hidden="true" /></span><input type="file" aria-label="Upload a profile photo" accept="image/*" disabled={busy} onChange={(e) => { if (e.target.files?.[0]) { setError(""); setMessage(""); setCropping(e.target.files[0]); } e.target.value = ""; }} /></label>
        {user?.avatar && <button type="button" className="st-remove" disabled={busy} onClick={() => savePhoto(null)}>Remove photo</button>}
        {cropping && <PhotoCropper file={cropping} onSave={savePhoto} onCancel={() => setCropping(null)} onError={(text) => { setCropping(null); setError(text); }} />}
      </div>
      <div className="st-id">
        <h2>{displayName(user)}</h2>
        <p>{user?.email}</p>
        <dl>{[["Access", user?.role?.replaceAll("_", " ").toLowerCase()], ["Email", user?.is_verified ? "Verified" : "Not verified"], ["Status", user?.is_active ? "Active" : "Inactive"], ["Employee record", user?.employee?.employee_code || "Not linked"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}<Toast message={message} onDone={() => setMessage("")} />
    <Birthday user={user} />
    <div className="st-duo">
      <section className="manage-panel"><h3>Take your data with you</h3><p className="muted">A JSON file of your account.</p>
        <ul className="st-list"><li>Your profile</li><li>Records you created</li><li>Available audit history</li><li className="is-out">Original audio files</li><li className="is-out">Every organisation record</li></ul>
        <button className="small-action" disabled={busy} onClick={exportAccount}>{busy ? "Please wait…" : "Export my account data"}</button></section>
      <section className="manage-panel danger-panel"><h3>Delete account</h3><p className="muted">This anonymises your login account and revokes sessions. Meeting, recording, transcript, task and organisation records are retained, with historical references kept against an anonymised account identifier.</p>
        <form onSubmit={deleteAccount}><label className="field"><span className="label">Type DELETE MY ACCOUNT to confirm</span><input required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="DELETE MY ACCOUNT"/></label><button className="small-action danger-action" disabled={busy || confirmation !== "DELETE MY ACCOUNT"}>Delete account</button></form></section>
    </div>
  </div>;
}

function AccountNames() {
  const { user, refresh } = useAuth();
  const [rows, setRows] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("/auth/accounts").then(setRows).catch((e) => setError(e.message)); }, []);

  async function rename(event, row) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const saved = await api(`/auth/accounts/${row.id}/name`, { method: "PATCH", body: { full_name: drafts[row.id] } });
      setRows((list) => list.map((r) => (r.id === saved.id ? saved : r)));
      setDrafts(({ [row.id]: _, ...rest }) => rest);
      if (saved.id === user.id) await refresh();
      setMessage("Name saved.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return <div className="manage-section">
    {error && <p className="form-error" role="alert">{error}</p>}<Toast message={message} onDone={() => setMessage("")} />
    {!rows && !error && <Skeleton variant="account" rows={4} />}
    {rows?.map((row) => <form className="st-row" key={row.id} onSubmit={(e) => rename(e, row)}>
      <Avatar user={row} size={42} />
      <p><strong>{row.full_name || "No name set"}</strong><span>{row.email}, {row.role.replaceAll("_", " ").toLowerCase()}</span></p>
      <input required maxLength={120} aria-label={`Name for ${row.email}`} placeholder="Full name" value={drafts[row.id] ?? row.full_name ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [row.id]: e.target.value }))} />
      <button className="small-action" disabled={busy || !drafts[row.id]?.trim()}>Save</button>
    </form>)}
  </div>;
}

function SecuritySettings() {
  const [status, setStatus] = useState(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState(null);
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDisable, setShowDisable] = useState(false);

  async function load() { try { setStatus(await api("/auth/2fa/status")); setError(""); } catch (e) { setError(e.message); } }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    setQr("");
    if (setup) QRCode.toDataURL(setup.provisioning_uri, { width: 440, margin: 2 }).then(setQr).catch(() => {});
  }, [setup]);

  async function begin(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try { setSetup(await api("/auth/2fa/setup", { method: "POST", body: { password } })); setCode(""); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function enable(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { const out = await api("/auth/2fa/enable", { method: "POST", body: { code } }); setRecoveryCodes(out.recovery_codes || []); setSetup(null); setPassword(""); setCode(""); await load(); setMessage(out.warning || "Two-factor authentication enabled."); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function disable(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { await api("/auth/2fa/disable", { method: "POST", body: { password, code } }); setShowDisable(false); setSetup(null); setPassword(""); setCode(""); setRecoveryCodes([]); await load(); setMessage("Two-factor authentication disabled."); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function regenerate(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { const out = await api("/auth/2fa/recovery-codes/regenerate", { method: "POST", body: { password, code } }); setRecoveryCodes(out.recovery_codes || []); setPassword(""); setCode(""); setMessage(out.warning || "New recovery codes generated."); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const step = setup ? 1 : 0;
  return <div className="manage-section">
    {recoveryCodes.length > 0 && <section className="manage-panel"><span className="label">Save these recovery codes now</span><p className="form-error">They are shown only once. Store them somewhere secure. They get you in if you lose your phone.</p><div className="recovery-grid">{recoveryCodes.map((v) => <code key={v}>{v}</code>)}</div><button className="small-action" onClick={() => navigator.clipboard?.writeText(recoveryCodes.join("\n"))}>Copy codes</button></section>}
    <section className="manage-panel"><span className="label">Two-step sign-in</span>
      {status && <p className="muted">{status.enabled ? `On. Recovery codes remaining: ${status.recovery_codes_remaining}` : "Off. Add a second check at sign-in, using a code from an app on your phone."}</p>}
      {status && !status.enabled && <ol className="st-steps">{["Confirm your password", "Scan the QR code", "Enter the 6-digit code"].map((t, i) => <li key={t} aria-current={step === i ? "step" : undefined}><b>{i + 1}</b>{t}</li>)}</ol>}
      {status && !status.enabled && !setup && <form className="inline-form" onSubmit={begin}><label className="field"><span className="label">Your password</span><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}/></label><button className="small-action" disabled={busy}>Continue</button></form>}
      {setup && <div className="st-totp">
        <div className="st-qr">{qr && <img src={qr} alt="QR code for your authenticator app" width="220" height="220" />}</div>
        <div className="st-totp-body">
          <p>Open Google Authenticator, Microsoft Authenticator or a similar app on your phone, tap <strong>+</strong> and scan this code.</p>
          <a className="text-button st-open-app" href={setup.provisioning_uri}>On this phone already? Open your authenticator app</a>
          <details><summary className="text-button">Can’t scan? Enter a key instead</summary><p className="muted">Account: {setup.account}. Type: time-based.</p><code className="st-key">{setup.secret.match(/.{1,4}/g).join(" ")}</code></details>
          <form className="inline-form" onSubmit={enable}><label className="field"><span className="label">6-digit code from the app</span><input inputMode="numeric" autoComplete="one-time-code" required minLength="6" maxLength="32" value={code} onChange={(e) => setCode(e.target.value)}/></label><button className="small-action" disabled={busy}>Turn on</button></form>
          <p className="muted">This setup expires in {Math.round(setup.expires_in / 60)} minutes.</p>
        </div>
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {status?.enabled && <div className="action-row"><button className="small-action" onClick={() => setShowDisable((v) => !v)}>Disable 2FA</button></div>}
      {showDisable && <form className="inline-form" onSubmit={disable}><label className="field"><span className="label">Current password</span><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}/></label><label className="field"><span className="label">Authenticator or recovery code</span><input required value={code} onChange={(e) => setCode(e.target.value)}/></label><button className="small-action danger-action" disabled={busy}>Confirm disable</button></form>}
    </section>
    {status?.enabled && <section className="manage-panel"><span className="label">Recovery codes</span><p className="muted">Each code can be used once. Regenerating them invalidates all previous codes.</p><form className="inline-form" onSubmit={regenerate}><label className="field"><span className="label">Current password</span><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}/></label><label className="field"><span className="label">Authenticator or recovery code</span><input required value={code} onChange={(e) => setCode(e.target.value)}/></label><button className="small-action" disabled={busy}>Regenerate recovery codes</button></form></section>}
    <Toast message={message} onDone={() => setMessage("")} />
  </div>;
}

function VoiceProfileSettings() {
  const [profile, setProfile] = useState(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() { try { setProfile(await api("/employees/me/voice-profile")); } catch (e) { setError(e.message); } }
  useEffect(() => { load(); }, []);
  async function consent() { setBusy(true); setError(""); try { const out = await api("/employees/me/voice-profile/consent", { method: "POST" }); setMessage(out.message); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  async function revoke() { if (!await confirmDialog("Revoke voice-profile consent and delete the stored voice vector and sample recording?")) return; setBusy(true); setError(""); try { const out = await api("/employees/me/voice-profile", { method: "DELETE" }); setMessage(out.message); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  async function upload(e) { e.preventDefault(); if (!file) return; setBusy(true); setError(""); try { const fd = new FormData(); fd.append("file", file); const out = await api("/employees/me/voice-profile/sample", { method: "POST", body: fd }); setMessage(out.message); setFile(null); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  async function rebuild() { setBusy(true); setError(""); try { const out = await api("/employees/me/voice-profile/rebuild", { method: "POST" }); setMessage(out.message); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  return <div className="manage-section"><section className="manage-panel"><span className="label">Speaker recognition consent</span><p className="muted">This optional feature stores a voice embedding for matching your speaker label in later meetings. It is separate from consent to record a particular meeting. Revoking consent deletes the stored voice vector and retained sample.</p>{profile && <p>Status: {profile.consent_given ? "Consent granted" : "Not enrolled"} · {profile.enrolled ? "Voice profile enrolled" : "No profile yet"} · Sample stored: {profile.sample_stored ? "Yes" : "No"}{profile.enrollment_status ? ` · ${profile.enrollment_status}` : ""}</p>}<div className="action-row">{!profile?.consent_given ? <button className="small-action" disabled={busy} onClick={consent}>Give consent</button> : <button className="small-action danger-action" disabled={busy} onClick={revoke}>Revoke consent and delete data</button>}</div></section>
    {profile?.consent_given && <section className="manage-panel"><span className="label">Add or rebuild voice sample</span><p className="muted">Upload a short recording of only you speaking, ideally 30–60 seconds in a quiet place. The recording is kept so the profile can be rebuilt.</p><form className="inline-form" onSubmit={upload}><input type="file" accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg" required onChange={(e) => setFile(e.target.files?.[0] || null)}/><button className="small-action" disabled={busy || !file}>Upload sample</button></form><button className="text-button" disabled={busy || !profile.sample_stored} onClick={rebuild}>Rebuild from stored sample</button></section>}
    {error && <p className="form-error">{error}</p>}<Toast message={message} onDone={() => setMessage("")} /></div>;
}

function OrganisationSettings() {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() { try { const out = await api("/admin/settings"); setSettings(out); setForm(toForm(out)); setError(""); } catch (e) { setError(e.message); } }
  useEffect(() => { load(); }, []);
  function set(key, value) { setForm((prev) => ({ ...prev, [key]: value })); }
  async function save(e) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    const body = {
      organisation_name: form.organisation_name, timezone: form.timezone, auto_assign_enabled: form.auto_assign_enabled,
      high_confidence_threshold: Number(form.high_confidence_threshold), medium_confidence_threshold: Number(form.medium_confidence_threshold),
      reminder_schedule_hours: commaList(form.reminder_schedule_hours).map(Number), notify_managers_on_overdue: form.notify_managers_on_overdue,
      task_escalation_enabled: form.task_escalation_enabled, unacknowledged_escalation_hours: Number(form.unacknowledged_escalation_hours),
      overdue_escalation_hours: commaList(form.overdue_escalation_hours).map(Number), task_escalation_max_attempts: Number(form.task_escalation_max_attempts),
      mom_formats: form.mom_formats, mom_template: form.mom_template, data_retention_days: form.data_retention_days === "" ? null : Number(form.data_retention_days),
      company_vocabulary: commaList(form.company_vocabulary),
    };
    try { const out = await api("/admin/settings", { method: "PUT", body }); setSettings(out); setForm(toForm(out)); setMessage("Organisation settings saved."); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  if (!form) return <div className="manage-section">{error ? <p className="form-error">{error}</p> : <p className="muted">Loading organisation settings…</p>}</div>;
  return <div className="manage-section"><form className="st-org" onSubmit={save}>
    <section className="st-card is-wide"><h3>Organisation</h3><div className="form-grid"><label className="field"><span className="label">Organisation name</span><input required maxLength="200" value={form.organisation_name} onChange={(e) => set("organisation_name", e.target.value)}/></label><label className="field"><span className="label">Timezone</span><input required value={form.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="Asia/Kolkata"/></label></div>
    </section><section className="st-card is-wide"><h3>Meeting analysis and assignment</h3><label className="check-field"><input type="checkbox" checked={form.auto_assign_enabled} onChange={(e) => set("auto_assign_enabled", e.target.checked)}/> Enable automatic task assignment when confidence is high</label><Confidence form={form} set={set}/></section><section className="st-card"><h3>Reminders</h3><Chips numeric label="Reminders (hours from deadline, negative is before)" value={form.reminder_schedule_hours} onChange={(v) => set("reminder_schedule_hours", v)} placeholder="Add hours"/><label className="check-field"><input type="checkbox" checked={form.notify_managers_on_overdue} onChange={(e) => set("notify_managers_on_overdue", e.target.checked)}/> Notify managers about overdue tasks</label>
    </section><section className="st-card"><h3>Task escalation</h3><label className="check-field"><input type="checkbox" checked={form.task_escalation_enabled} onChange={(e) => set("task_escalation_enabled", e.target.checked)}/> Enable automatic task escalation</label><div className="form-grid"><label className="field"><span className="label">Unacknowledged task threshold (hours)</span><input type="number" min="1" max="720" required value={form.unacknowledged_escalation_hours} onChange={(e) => set("unacknowledged_escalation_hours", e.target.value)}/></label><label className="field"><span className="label">Maximum delivery attempts</span><input type="number" min="1" max="10" required value={form.task_escalation_max_attempts} onChange={(e) => set("task_escalation_max_attempts", e.target.value)}/></label></div><Chips numeric label="Escalate when overdue by (hours)" value={form.overdue_escalation_hours} onChange={(v) => set("overdue_escalation_hours", v)} placeholder="Add hours"/>
    </section><section className="st-card"><h3>Minutes and retention</h3><div className="event-grid">{["PDF", "DOCX", "HTML"].map((f) => <label className="check-field" key={f}><input type="checkbox" checked={form.mom_formats.includes(f)} onChange={(e) => set("mom_formats", e.target.checked ? [...form.mom_formats, f] : form.mom_formats.filter((x) => x !== f))}/>{f}</label>)}</div><div className="form-grid"><label className="field"><span className="label">MoM template name</span><input value={form.mom_template} onChange={(e) => set("mom_template", e.target.value)}/></label><label className="field"><span className="label">Data retention (days)</span><input type="number" min="1" value={form.data_retention_days} onChange={(e) => set("data_retention_days", e.target.value)} placeholder="No policy set"/></label></div></section><section className="st-card"><h3>Company vocabulary</h3><Chips label="Company vocabulary" value={form.company_vocabulary} onChange={(v) => set("company_vocabulary", v)} placeholder="Add a name or acronym"/>
    </section>
    {JSON.stringify(form) !== JSON.stringify(toForm(settings)) && <div className="st-save"><span role="status">You have unsaved changes</span><button type="button" className="text-button" disabled={busy} onClick={() => setForm(toForm(settings))}>Discard</button><button className="round-btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>}
  </form>{error && <p className="form-error">{error}</p>}<Toast message={message} onDone={() => setMessage("")} /><p className="muted">Daily digest scheduling is controlled by backend environment settings (DAILY_DIGEST_ENABLED and DAILY_DIGEST_SEND_HOUR); it has no per-user API control. Delivery runs automatically through the existing scheduler and email worker.</p></div>;
}

const COPY = {
  accounts: "Change the name shown on any account.",
  account: "Your details, data export and account deletion.",
  security: "Two-step sign-in and recovery codes.",
  voice: "Consent and samples for speaker recognition.",
  organisation: "Assignment, reminders, escalation and retention.",
};

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = can(user, "org.settings");
  const [tab, setTab] = useState("account");
  const [twoStep, setTwoStep] = useState(null);
  const [voice, setVoice] = useState(null);
  useEffect(() => {
    api("/auth/2fa/status").then((s) => setTwoStep(s.enabled)).catch(() => {});
    if (user?.employee_id) api("/employees/me/voice-profile").then((p) => setVoice(p.enrolled)).catch(() => {});
  }, [tab, user?.employee_id]);
  const tabs = [
    ["account", "Account"], ["security", "Security"],
    ...(user?.employee_id && (can(user, "voice.self") || voice) ? [["voice", "Voice profile"]] : []),
    ...(isAdmin ? [["organisation", "Organisation"]] : []),
    ...(user?.role === "SUPER_ADMIN" ? [["accounts", "Accounts"]] : []),
  ];
  return <div className="page wk wk--manage wk--settings">
    <div className="mg-side">
      <div className="rd-hero"><h1>Settings.</h1><p className="rd-sub">Your account, your privacy and how the workspace behaves.</p></div>
      <nav className="mg-areas rd-glass" aria-label="Settings sections">
        {tabs.map(([value, label]) => { const on = value === "security" ? twoStep : value === "voice" ? voice : null;
          return <button type="button" key={value} aria-current={tab === value ? "page" : undefined} onClick={() => setTab(value)}><strong>{label}</strong><span>{COPY[value]}</span>{on != null && <em className={on ? "is-on" : undefined}>{on ? "On" : "Off"}</em>}</button>; })}
      </nav>
      <div className="st-pass rd-glass">
        {[["Email verified", !!user?.is_verified, "account"], ["Two-step sign-in", twoStep, "security"]].map(([label, on, to]) =>
          <button type="button" key={label} className={on ? "is-on" : undefined} onClick={() => setTab(to)}><i />{label}<span>{on == null ? "–" : on ? "On" : "Off"}</span></button>)}
      </div>
    </div>
    <section className="wk-panel rd-glass" aria-label={tab}>
      <div className="wk-scroll an-view" key={tab}>
        {tab === "account" && <PersonalSettings user={user} />}
        {tab === "security" && <SecuritySettings/>}
        {tab === "accounts" && user?.role === "SUPER_ADMIN" && <AccountNames/>}
        {tab === "voice" && user?.employee_id && <VoiceProfileSettings/>}
        {tab === "organisation" && isAdmin && <OrganisationSettings/>}
      </div>
    </section>
  </div>;
}
