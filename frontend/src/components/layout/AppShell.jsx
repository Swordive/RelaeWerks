import { useAuth } from "../../context/AuthContext";
import DashShell from "./DashShell";
import { can } from "../../utils/permissions";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/meetings", label: "Meetings" },
  { to: "/tasks", label: "Tasks" },
  { to: "/my-team", label: "My team" },
  { to: "/search", label: "Search" },
  { to: "/attention", label: "Attention" },
  { to: "/analytics", label: "Analytics", needs: "analytics.view" },
  { to: "/manage", label: "Manage", needs: "directory.view" },
  { to: "/notifications", label: "Notifications" },
  { to: "/settings", label: "Settings" },
];

export default function AppShell() {
  const { user } = useAuth();
  // Keep every signed-in screen inside the same navigation, theme and ribbon system.
  // Nested meeting/task routes inherit their parent navigation item automatically.
  return <DashShell nav={NAV.filter((n) => !n.needs || can(user, n.needs))} />;
}
