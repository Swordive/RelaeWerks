import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

// Same theme behaviour and switch as the sign-in screen.
export function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("relaewerks-theme");
      if (saved) return saved === "dark";
    } catch { /* storage blocked */ }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  // The tab icon follows the site's own theme, not the browser's.
  useEffect(() => {
    document.getElementById("rw-favicon")?.setAttribute("href", dark ? "/favicon-dark.svg" : "/favicon-light.svg");
  }, [dark]);
  const themeRun = useRef(null);
  const ring = useRef(null);
  function toggleTheme(e) {
    const next = !dark;
    const apply = () => {
      setDark(next);
      try { localStorage.setItem("relaewerks-theme", next ? "dark" : "light"); } catch { /* storage blocked */ }
    };
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.classList.add("rx-theming");
    ring.current?.hold(); // still until the reveal begins
    const run = document.startViewTransition(() => flushSync(apply));
    themeRun.current = run;
    run.ready.then(() => {
      ring.current?.release(next); // recolour in step with the reveal
      const d = r * 2.5; // the mask is solid to 80%, so this still covers the far corner
      root.animate(
        { maskSize: ["0px 0px", `${d}px ${d}px`], maskPosition: [`${x}px ${y}px`, `${x - d / 2}px ${y - d / 2}px`] },
      { duration: 1200, fill: "both", easing: "cubic-bezier(0.45, 0, 0.25, 1)", pseudoElement: "::view-transition-new(root)" },
    );
    }).catch(() => { // Skipped runs must not leave the ring frozen.
      if (themeRun.current === run) ring.current?.release(next);
    });
    run.finished.finally(() => {
      if (themeRun.current !== run) return;
      root.classList.remove("rx-theming");
    });
  }
  return { dark, ring, toggleTheme };
}

export default function ThemeSwitch({ dark, toggleTheme }) {
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" className="rx-theme" title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>
        <Sun className="rx-sun" size={15} aria-hidden="true" /><Moon className="rx-moon" size={15} aria-hidden="true" /><span className="rx-knob">
          <svg viewBox="-13 -13 26 26" aria-hidden="true">
            <defs>
              <linearGradient id="rx-ringfill" gradientUnits="userSpaceOnUse" x1="-9" y1="-9" x2="9" y2="9">
                <stop offset="0.08" /><stop offset="0.52" /><stop offset="0.92" />
              </linearGradient>
              <mask id="rx-finmask" maskUnits="userSpaceOnUse" x="-13" y="-13" width="26" height="26">
                <g className="rx-roll"><g className="rx-fins">
              {Array.from({ length: 11 }, (_, i) => (
                <ellipse key={i} rx="2.3" ry="5" cy="-6.4" transform={`rotate(${(i * 360) / 11}) skewX(-22)`}
                  style={{ "--i": i, "--mix": `${Math.round((1 - Math.abs(i - 5.5) / 5.5) * 100)}%` }} />
              ))}
            </g></g>
              </mask>
            </defs>
            <rect x="-13" y="-13" width="26" height="26" fill="url(#rx-ringfill)" mask="url(#rx-finmask)" />
          </svg>
        </span>
      </button>
  );
}
