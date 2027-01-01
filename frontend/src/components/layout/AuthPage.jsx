import { InfoLinks } from "../../pages/Info";
import RibbonRing from "../visual/RibbonRing";
import ThemeSwitch, { useTheme } from "../visual/ThemeSwitch";

// Sign-up, verification, recovery and OAuth screens share the sign-in screen's look.
export default function AuthPage({ title, subtitle, children }) {
  const { dark, ring, toggleTheme } = useTheme();
  return (
    <div className={dark ? "rx rx--dark" : "rx"}>
      <header className="rx-head">
        <span>RelaeWerks</span><span>EVERY WORD ACCOUNTED FOR</span>
        <ThemeSwitch dark={dark} toggleTheme={toggleTheme} />
      </header>
      <main className="rx-main">
        <div className="rx-stage"><RibbonRing className="rx-ring" dark={dark} control={ring} /></div>
        <div className="rxn-panel">
          <div className="rxn-brand">
            <h1 aria-label="RelaeWerks"><span className="rw-cap">R</span>elæ<span className="rw-cap">W</span>erks</h1>
            <p>From conversation to execution.</p>
          </div>
          <section className="rxn-form">
            <h2>{title}</h2>
            {subtitle && <p className="rxn-intro">{subtitle}</p>}
            {children}
            <InfoLinks />
          </section>
        </div>
      </main>
    </div>
  );
}
