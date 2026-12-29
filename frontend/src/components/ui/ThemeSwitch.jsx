import { useState } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

// Shares the sign-in page's saved choice, so the theme follows the person into the app.
const KEY = "relaewerks-theme";

export function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) return saved === "dark";
    } catch { /* storage blocked */ }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  function toggle(e) {
    const next = !dark;
    const apply = () => {
      setDark(next);
      try { localStorage.setItem(KEY, next ? "dark" : "light"); } catch { /* storage blocked */ }
    };
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const d = Math.hypot(window.innerWidth, window.innerHeight) * 2.5;
    const root = document.documentElement;
    root.classList.add("rx-theming");
    const run = document.startViewTransition(() => flushSync(apply));
    run.ready.then(() => root.animate(
      { maskSize: ["0px 0px", `${d}px ${d}px`], maskPosition: [`${x}px ${y}px`, `${x - d / 2}px ${y - d / 2}px`] },
      { duration: 1000, fill: "both", easing: "cubic-bezier(0.45, 0, 0.25, 1)", pseudoElement: "::view-transition-new(root)" },
    )).catch(() => {});
    run.finished.finally(() => root.classList.remove("rx-theming"));
  }
  return [dark, toggle];
}

export default function ThemeSwitch({ dark, onToggle }) {
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" title={label} className="rw-switch" onClick={onToggle}>
      <Sun className="rw-sun" size={15} aria-hidden="true" /><Moon className="rw-moon" size={15} aria-hidden="true" />
      <span className="rw-knob">
        <svg viewBox="-13 -13 26 26" aria-hidden="true">
          <defs>
            <linearGradient id="rw-fill" gradientUnits="userSpaceOnUse" x1="-9" y1="-9" x2="9" y2="9">
              <stop offset="0.08" /><stop offset="0.52" /><stop offset="0.92" />
            </linearGradient>
            <mask id="rw-mask" maskUnits="userSpaceOnUse" x="-13" y="-13" width="26" height="26">
              <g className="rw-fins">
                {Array.from({ length: 11 }, (_, i) => (
                  <ellipse key={i} rx="2.3" ry="5" cy="-6.4" fill="#fff" stroke="#000" strokeWidth="0.6" transform={`rotate(${(i * 360) / 11}) skewX(-22)`} />
                ))}
              </g>
            </mask>
          </defs>
          <rect x="-13" y="-13" width="26" height="26" fill="url(#rw-fill)" mask="url(#rw-mask)" />
        </svg>
      </span>
    </button>
  );
}
