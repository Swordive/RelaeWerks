import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import AppShell from "./components/layout/AppShell";
import Info from "./pages/Info";
import NotFound from "./pages/NotFound";
import BootScreen from "./components/ui/BootScreen";
import OverlayScrollbar from "./components/ui/OverlayScrollbar";
import Login from "./pages/Login";
import AuthShell from "./components/layout/AuthShell";
import Dashboard from "./pages/Dashboard";
import { Meetings, NewMeeting, MeetingDetail } from "./pages/Meetings";
import Tasks from "./pages/Tasks";
import TaskBoard from "./pages/TaskBoard";
import Team from "./pages/Team";
import MyTeam from "./pages/MyTeam";
import TaskDetail from "./pages/TaskDetail";
import Management from "./pages/Management";
import Notifications from "./pages/Notifications";
import Settings from "./pages/Settings";
// Added for backend Stages 7 and 8
import Room from "./pages/Room";
import GuestJoin from "./pages/GuestJoin";
import Acknowledge from "./pages/Acknowledge";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import OAuthCallback from "./pages/OAuthCallback";
import Attention from "./pages/Attention";
import Analytics from "./pages/Analytics";
import SearchAsk from "./pages/SearchAsk";

import { useSyncExternalStore } from "react";
import { subscribeWelcome, welcomeDue } from "./utils/welcomeBack";

// Only signed-in people may see these pages; everyone else is sent to the login screen.
function Protected({ children }) {
  const { user, booting } = useAuth();
  const location = useLocation();
  const welcome = useSyncExternalStore(subscribeWelcome, welcomeDue);
  if (booting) return <BootScreen />;
  if (!user && location.pathname === "/") return <Navigate to="/welcome" replace />;
  if (user && welcome) return <Navigate to="/welcome" replace state={{ from: location.pathname + location.search + location.hash }} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <>
    <OverlayScrollbar />
    <Routes>
      {/* Public pages: no account needed */}
      <Route path="/help" element={<Info />} />
      <Route path="/privacy" element={<Info />} />
      <Route path="/terms" element={<Info />} />
      <Route path="/security" element={<Info />} />
      {/* One shared screen: the ring and wave stay put while only the form changes */}
      <Route element={<AuthShell rail />}>
        <Route element={<Login />}>
          <Route path="/welcome" element={null} />
          <Route path="/login" element={null} />
        </Route>
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ForgotPassword />} />
      </Route>
      <Route path="/auth/callback" element={<OAuthCallback />} />
      <Route path="/join" element={<GuestJoin />} />
      <Route path="/acknowledge" element={<Acknowledge />} />

      {/* Signed-in pages */}
      <Route element={<Protected><AppShell /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="meetings" element={<Meetings />} />
        <Route path="meetings/new" element={<NewMeeting />} />
        <Route path="meetings/:id" element={<MeetingDetail />} />
        <Route path="meetings/:id/room" element={<Room />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="team" element={<Team />} />
        <Route path="my-team" element={<MyTeam />} />
        <Route path="tasks/board" element={<TaskBoard />} />
        <Route path="tasks/:id" element={<TaskDetail />} />
        <Route path="manage" element={<Management />} />
        <Route path="search" element={<SearchAsk />} />
        <Route path="attention" element={<Attention />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  );
}
