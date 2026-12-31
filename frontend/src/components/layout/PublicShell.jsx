import { Link } from "react-router-dom";
import RibbonRing from "../visual/RibbonRing";
import ThemeSwitch, { useTheme } from "../visual/ThemeSwitch";

// Public account and invite flows use the same visual system as the signed-in workspace.
export default function PublicShell({ children, wide = false }) {
  const { dark, ring, toggleTheme } = useTheme();
  return (
    <div className={(dark ? "rx rx--dark rd rd--work rd--public" : "rx rd rd--work rd--public") + (wide ? " rd--public-wide" : "")}>
      <div className="rd-ring" aria-hidden="true"><RibbonRing control={ring} dark={dark} className="rd-canvas" calm /></div>
      <header className="rd-bar rd-glass">
        <Link to="/login" className="rd-word" aria-label="RelæWerks sign in"><span><i>R</i>elæ<i>W</i>erks</span></Link>
        <ThemeSwitch dark={dark} toggleTheme={toggleTheme} />
      </header>
      <main className="rd-public-main">
        <div className={wide ? "rd-public-surface rd-public-surface--wide rd-glass" : "rd-public-surface rd-glass"}>{children}</div>
      </main>
    </div>
  );
}
