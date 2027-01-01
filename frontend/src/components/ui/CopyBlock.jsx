import { useRef, useState } from "react";

// Output can't be highlighted, so this is how people take it with them.
export default function CopyBlock({ children, label = "Copy" }) {
  const body = useRef(null);
  const [note, setNote] = useState("");
  async function copy() {
    body.current.classList.add("is-copying"); // leaves controls out of the text
    const text = body.current.innerText.trim();
    body.current.classList.remove("is-copying");
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied");
    } catch {
      setNote("Couldn’t copy");
    }
    window.setTimeout(() => setNote(""), 2000);
  }
  return (
    <div className="rw-copy">
      <button type="button" onClick={copy} aria-live="polite">{note || label}</button>
      <div ref={body}>{children}</div>
    </div>
  );
}
