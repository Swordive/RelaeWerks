import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// A short confirmation that fades in at the bottom and leaves by itself.
export default function Toast({ message, onDone }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => done.current(), Math.max(3500, String(message).length * 60));
    return () => clearTimeout(timer);
  }, [message]);
  return createPortal(
    <div className="toast-slot" role="status">
      {message && <div className="toast" key={message}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" /></svg>
        <span>{message}</span>
      </div>}
    </div>,
    document.querySelector(".rx") || document.body,
  );
}
