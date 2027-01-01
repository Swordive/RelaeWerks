import { AudioLines } from "lucide-react";
import { useEffect, useState } from "react";

// [speaker, before, owner, between, deadline, after]
const LINES = [
  ["Meera", "Arjun was going to redo the quote, but he’s swamped, so ", "Dev", ", can you? Not Monday, the client moved it up. Call it ", "Friday", "."],
  ["Nikhil", "I said I’d send the deck, but ", "Ananya", " has the new numbers, so it’s hers. Before the board call, which means ", "Monday", "."],
  ["Sara", "If the login fix isn’t in, we can’t demo. ", "Kabir", ", you broke it last, kidding, but it’s yours, and not tomorrow, ", "tonight", "."],
  ["Farah", "Priya’s on leave, so the venue goes to ", "Rohan", ". They hold our slot until midweek, so lock it in by ", "Tuesday", "."],
  ["Isha", "Someone has to call the client before this gets awkward. ", "Sam", ", you know them best. Let’s not leave it past ", "Thursday", "."],
];
// Any line but the one on screen, so nobody knows who is next.
const other = (i) => (i + 1 + Math.floor(Math.random() * (LINES.length - 1))) % LINES.length;

export default function SaidToDone() {
  const [n, setN] = useState(() => Math.floor(Math.random() * LINES.length));
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [who, before, owner, between, due, after] = LINES[n];

  // Fade the old line out before the next one arrives.
  useEffect(() => {
    if (!leaving) return undefined;
    const swap = window.setTimeout(() => { setN(other); setLeaving(false); }, 450);
    return () => window.clearTimeout(swap);
  }, [leaving]);

  return (
    <figure className={`s2d${paused ? " is-paused" : ""}${leaving ? " is-leaving" : ""}`}>
      <span key={`t${n}`} className="s2d-time" aria-hidden="true" onAnimationEnd={() => setLeaving(true)} />
      <div key={n} className="s2d-body">
        <figcaption><AudioLines size={15} aria-hidden="true" />{who}, in the room</figcaption>
        <blockquote>{before}<mark>{owner}</mark>{between}<mark>{due}</mark>{after}</blockquote>
        <p className="s2d-result">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <defs><linearGradient id="s2d-tick" gradientUnits="userSpaceOnUse" x1="3" x2="21">
              <stop offset="0" /><stop offset="0.5" /><stop offset="1" />
            </linearGradient></defs>
            <path d="M4 12.5l5.2 5.2L20 6.5" pathLength="1" />
          </svg>
          <span>{owner} has it <em>by {due}.</em></span>
        </p>
      </div>
      <div className="s2d-ctl">
        <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Carry on" : "Hold that thought"}</button>
        <button type="button" onClick={() => { setPaused(false); setLeaving(true); }}>Who’s next?</button>
      </div>
    </figure>
  );
}
