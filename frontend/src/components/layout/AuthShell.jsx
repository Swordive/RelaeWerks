import { createContext } from "react";
import { Outlet } from "react-router-dom";
import FlowThread from "../visual/FlowThread";
import RibbonRing from "../visual/RibbonRing";
import ThemeSwitch, { useTheme } from "../visual/ThemeSwitch";

export const InShell = createContext(false);

// Everything around the form on the sign-in and account screens. As a layout route it stays
// mounted, so moving between those screens only swaps the form.
export default function AuthShell({ rail = false, children }) {
  const { dark, ring, toggleTheme } = useTheme();
  return (
    <div className={dark ? "rx rx--dark" : "rx"}>
      <header className="rx-head">
        <span>RelaeWerks</span><span>EVERY WORD ACCOUNTED FOR</span>
        <ThemeSwitch dark={dark} toggleTheme={toggleTheme} />
      </header>
      {/* The gradients the field lines and the success tick point to. */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <linearGradient id="rxn-line" gradientUnits="userSpaceOnUse" x1="0" x2="400" y1="0" y2="0"><stop offset="0" stopColor="#4f86d9" /><stop offset="0.5" stopColor="#a48fd0" /><stop offset="1" stopColor="#ee8a5c" /></linearGradient>
          <linearGradient id="rxn-tick" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#4f86d9" /><stop offset="0.5" stopColor="#a48fd0" /><stop offset="1" stopColor="#ee8a5c" /></linearGradient>
        </defs>
      </svg>
      <main className="rx-main">
        <div className="rx-stage"><RibbonRing className="rx-ring" dark={dark} control={ring} /></div>
        <div className="rxn-panel">
          <div className="rxn-brand">
            <h1 aria-label="RelaeWerks"><span className="rw-cap">R</span>elæ<span className="rw-cap">W</span>erks</h1>
            <p>From conversation to execution.</p>
          </div>
          <InShell.Provider value={true}>{children ?? <Outlet />}</InShell.Provider>
          {rail && <FlowThread />}
        </div>
      </main>
    </div>
  );
}
