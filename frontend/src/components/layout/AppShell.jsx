import { useAuth } from "../../context/AuthContext";
import DashShell from "./DashShell";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/meetings", label: "Meetings" },
  { to: "/tasks", label: "Tasks" },
  { to: "/search", label: "Search" },
  { to: "/attention", label: "Attention" },
  { to: "/analytics", label: "Analytics", managersOnly: true },
  { to: "/manage", label: "Manage", managersOnly: true },
  { to: "/notifications", label: "Notifications" },
  { to: "/settings", label: "Settings" },
];

export default function AppShell() {
  const { user } = useAuth();
  // Keep every signed-in screen inside the same navigation, theme and ribbon system.
  // Nested meeting/task routes inherit their parent navigation item automatically.
  return <DashShell nav={NAV.filter((n) => !n.managersOnly || user?.role !== "EMPLOYEE")} />;
}
