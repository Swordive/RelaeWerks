import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import CookieConsent from "./components/ui/CookieConsent";
import RouteErrorBoundary from "./components/ui/RouteErrorBoundary";
import { AuthProvider } from "./context/AuthContext";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/animations.css";
import "./styles/layout.css";
import "./styles/stage78.css";
import "./styles/extensions.css";
import "./styles/polish.css";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/revamp.css";
import "./styles/dashboard.css";
import "./styles/mobile.css";
import "./styles/legal.css";
import "./styles/auth.css";

// The phone skeleton draws the name as shapes, so nothing asks for these fonts until the header appears, and it would
// flash in the phone's own font first. Ask for them now, while the skeleton is still up.
for (const font of ['800 23px "Instrument Sans Variable"', '800 52px "Bricolage Grotesque Variable"']) document.fonts?.load(font, "RelæWerks").catch(() => {});

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <RouteErrorBoundary>
        <AuthProvider>
          <App />
          <CookieConsent />
        </AuthProvider>
      </RouteErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>
);
