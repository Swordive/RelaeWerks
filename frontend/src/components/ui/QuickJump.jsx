import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

// Ctrl+K (Cmd+K on a Mac): type a few letters, press Enter, land on the page.
export default function QuickJump({ nav }) {
  const dialog = useRef(null);
  const [text, setText] = useState("");
  const navigate = useNavigate();
  const items = [...nav, { to: "/meetings/new", label: "New meeting" }, { to: "/help", label: "Help & FAQ" }, { to: "/security", label: "Safety & security" }];
  const found = items.filter((item) => item.label.toLowerCase().includes(text.trim().toLowerCase()));

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      setText("");
      if (dialog.current.open) dialog.current.close();
      else dialog.current.showModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (to) => { dialog.current.close(); navigate(to); };

  return (
    <dialog ref={dialog} className="rw-jump" aria-label="Quick jump" onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <form onSubmit={(e) => { e.preventDefault(); if (found[0]) go(found[0].to); }}>
        <input autoFocus aria-label="Jump to" placeholder="Jump to…" value={text} onChange={(e) => setText(e.target.value)} />
        <ul>{found.map((item) => <li key={item.to}><button type="button" onClick={() => go(item.to)}>{item.label}</button></li>)}</ul>
        {!found.length && <p>No page by that name.</p>}
      </form>
    </dialog>
  );
}
