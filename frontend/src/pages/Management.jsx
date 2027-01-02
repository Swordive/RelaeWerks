import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import DirectoryPanel from "../components/management/DirectoryPanel";
import AccountsPanel from "../components/management/AccountsPanel";
import OperationsPanel from "../components/management/OperationsPanel";
import IntegrationsPanel from "../components/management/IntegrationsPanel";
import { can } from "../utils/permissions";

const TAB_COPY = {
  directory: "People, departments and the projects that bring them together.",
  accounts: "Login identities, access levels and account status.",
  operations: "Workspace rules, queues and operational records.",
  integrations: "Connected services and the routes between them.",
};

const COUNTS = [["employees", "People"], ["departments", "Departments"], ["projects", "Projects"]];

export default function Management() {
  const { user } = useAuth();
  const canManage = can(user, "directory.view");
  const isAdmin = can(user, "directory.manage");
  const showAccounts = can(user, "accounts.manage");
  const showOperations = can(user, "audit.view") || can(user, "system.health");
  const showIntegrations = can(user, "integrations.manage");
  const [tab, setTab] = useState("directory");
  const [counts, setCounts] = useState({});
  useEffect(() => {
    if (!canManage) return;
    COUNTS.forEach(([key]) => api(`/${key}`, { params: { page: 1, page_size: 200 } })
      .then((r) => setCounts((c) => ({ ...c, [key]: r.total ?? r.items?.length ?? 0 })))
      .catch(() => setCounts((c) => ({ ...c, [key]: "–" }))));
  }, [canManage, tab]);
  if (!canManage) return <Navigate to="/" replace />;

  const tabs = [
    { value: "directory", label: "Directory" },
    ...(showAccounts ? [{ value: "accounts", label: "Accounts" }] : []),
    ...(showOperations ? [{ value: "operations", label: "Operations" }] : []),
    ...(showIntegrations ? [{ value: "integrations", label: "Integrations" }] : []),
  ];

  return (
    <div className="page wk wk--manage">
      <div className="mg-side">
        <div className="rd-hero">
          <h1>Manage.</h1>
          <p className="rd-sub">The people, permissions and connected services behind the work.</p>
        </div>
        <nav className="mg-areas rd-glass" aria-label="Manage sections">
          {tabs.map((t) => (
            <button type="button" key={t.value} aria-current={tab === t.value ? "page" : undefined} onClick={() => setTab(t.value)}>
              <strong>{t.label}</strong><span>{TAB_COPY[t.value]}</span>
            </button>
          ))}
        </nav>
        <dl className="mg-counts" aria-label="Workspace at a glance">
          {COUNTS.map(([key, label]) => (
            <div className="rd-glass" key={key}><dd className={counts[key] === undefined ? "is-waiting" : undefined}>{counts[key] ?? "0"}</dd><dt>{label}</dt></div>
          ))}
        </dl>
      </div>
      <section className="wk-panel rd-glass" aria-label={tab}>
        <div className="wk-scroll" key={tab}>
          {tab === "directory" && <DirectoryPanel isAdmin={isAdmin}/>}
          {tab === "accounts" && showAccounts && <AccountsPanel/>}
          {tab === "operations" && showOperations && <OperationsPanel/>}
          {tab === "integrations" && showIntegrations && <IntegrationsPanel/>}
        </div>
      </section>
    </div>
  );
}
