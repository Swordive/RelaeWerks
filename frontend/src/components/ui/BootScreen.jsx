import { useEffect, useState } from "react";
import PhoneSkeleton from "./PhoneSkeleton";

function isDark() {
  try {
    const saved = localStorage.getItem("relaewerks-theme");
    if (saved) return saved === "dark";
  } catch { /* storage blocked */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

// Shown while the saved session is restored: the shape of the app, not a blank page.
export default function BootScreen() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  if (window.matchMedia("(max-width: 600px)").matches) return <PhoneSkeleton note={slow ? "Still connecting to the server…" : ""} />;
  return (
    <div className={isDark() ? "rx rx--dark rd boot" : "rx rd boot"} role="status" aria-label="Loading RelæWerks">
      <header className="boot-bar">
        <span className="rd-word"><span><i>R</i>elæ<i>W</i>erks</span></span>
        <div>{[78, 66, 40, 50, 70, 68].map((w, i) => <i className="boot-block" style={{ width: w }} key={i} />)}</div>
        <i className="boot-block boot-dot" />
      </header>
      <div className="boot-grid">
        <div className="boot-hero">
          <i className="boot-block" style={{ width: "72%", height: 68 }} />
          <i className="boot-block" style={{ width: "56%" }} />
          <i className="boot-block boot-fill" />
        </div>
        <div className="boot-panel">
          <i className="boot-block" style={{ width: 160, height: 24 }} />
          {[0, 1, 2, 3, 4].map((i) => <i className="boot-block boot-row" style={{ animationDelay: `${i * 0.12}s` }} key={i} />)}
        </div>
      </div>
      {slow && <p className="boot-note">Still connecting to the server…</p>}
    </div>
  );
}
