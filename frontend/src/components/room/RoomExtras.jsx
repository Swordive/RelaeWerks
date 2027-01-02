import { useEffect, useRef, useState } from "react";

/** Call timer, plus M for mic and V for camera. */
export default function RoomExtras({ onMic, onCam }) {
  const [seconds, setSeconds] = useState(0);
  const actions = useRef({});
  actions.current = { m: onMic, v: onCam };
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      actions.current[e.key.toLowerCase()]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => { clearInterval(timer); window.removeEventListener("keydown", onKey); };
  }, []);
  const two = (n) => String(n).padStart(2, "0");
  return <span className="muted" title="Shortcuts: M mic, V camera">{two(Math.floor(seconds / 60))}:{two(seconds % 60)} · M mic · V camera</span>;
}
