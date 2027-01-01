import { useEffect, useRef, useState } from "react";

const STEPS = [
  ["Capture", "Record, upload or host a meeting, live or after the fact.", { across: 0.665 }],
  ["Prepare", "Audio is checked, converted and screened for duplicates.", { across: 0.78 }],
  ["Transcribe", "Speech becomes text, split by speaker, so every line has a name on it.", 0.77],
  ["Verify", "Every claim points back to its line in the transcript, then gets a second check before you rely on it.", 0.61],
  ["Minutes", "Discussion and decisions become Minutes of Meeting. You review and approve them before they are shared.", 0.44],
  ["Assign", "Action items turn into tasks with an owner, and each owner receives theirs by email.", 0.27],
  ["Follow through", "Tasks get acknowledged. Reminders go out, and work that stalls is escalated.", 0.1],
];
// Phones and tablets have no wave to watch, so the cards move on sooner.
const COMPACT = "(max-width: 1100px), (max-height: 600px) and (pointer: coarse)";
const timing = () => {
  const compact = window.matchMedia(COMPACT).matches;
  const step = compact ? 2500 : 5000; // ms the pulse takes from one node to the next
  const lead = compact ? 0 : 2000; // ms from the foot of the wave to the first node
  return { STEP: step, LEAD: lead, LOOP: lead + step * STEPS.length };
};
const POINTS = 400;
const HEAD = 56; // px of page header; heights below are fractions of the space under it

// The wave from top to bottom as [across, down] fractions: wide bends down the right, then a sweep under the form.
const SHAPE = [[0.69, -0.065], [0.745, -0.032], [0.8, 0], [0.866, 0.065], [0.88, 0.14], [0.848, 0.31], [0.87, 0.46], [0.826, 0.645], [0.846, 0.8], [0.79, 0.89], [0.665, 0.885], [0.605, 0.925], [0.597, 1]];

function curve(width, height) {
  const out = [];
  for (let n = 0; n < SHAPE.length - 1; n++) {
    const [a, b, c, d] = [n - 1, n, n + 1, n + 2].map((i) => SHAPE[Math.min(SHAPE.length - 1, Math.max(0, i))]);
    for (let k = 0; k < 24; k++) {
      const u = k / 24;
      const [x, y] = [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u));
      out.push([x * width, HEAD + y * (height - HEAD)]);
    }
  }
  return smooth(out.reverse()); // the pulse starts at the bottom
}

// Evenly spaced points with the small kinks averaged away; the two ends stay put.
function smooth(raw) {
  const length = [0];
  for (let i = 1; i < raw.length; i++) length.push(length[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  let i = 1;
  let path = Array.from({ length: POINTS }, (_, n) => {
    const s = (n / (POINTS - 1)) * length[length.length - 1];
    while (i < raw.length - 1 && length[i] < s) i++;
    const u = (s - length[i - 1]) / (length[i] - length[i - 1] || 1);
    return [0, 1].map((j) => raw[i - 1][j] + (raw[i][j] - raw[i - 1][j]) * u);
  });
  for (let pass = 0; pass < 3; pass++) {
    path = path.map((point, n) => {
      const r = Math.min(8, n, path.length - 1 - n);
      const near = path.slice(n - r, n + r + 1);
      return [0, 1].map((j) => near.reduce((sum, q) => sum + q[j], 0) / near.length);
    });
  }
  return path;
}

// A live wave wrapping the content. The pulse travels it and brings each node to life.
export default function FlowThread() {
  const [active, setActive] = useState(0);
  const rail = useRef(null);
  const jump = useRef(() => {});

  useEffect(() => {
    const el = rail.current;
    const { STEP, LEAD, LOOP } = timing();
    const [base, pulse, ...echoes] = el.querySelectorAll("svg > path");
    const nodes = el.querySelectorAll("svg > g");
    const cards = el.querySelectorAll("button");
    const words = [...cards].map((card) => [...card.querySelectorAll("em")]);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let path = [], at = [], knots = [], frame = 0, offset = null, start = performance.now(), lit = null;

    const draw = (now) => {
      const t = still ? 0 : now / 1000;
      const last = path.length - 1;
      const time = (now - start + offset) % LOOP;
      // Every stretch between two nodes takes the same time, however long it is.
      const k = time < LEAD ? 0 : 1 + Math.floor((time - LEAD) / STEP);
      const u = time < LEAD ? time / LEAD : ((time - LEAD) % STEP) / STEP;
      const head = knots[k] + (knots[k + 1] - knots[k]) * u;
      const point = (i, sway = 0, speed = 1.2) => [path[i][0] + Math.sin((i / last) * Math.PI * 2 - t * speed) * sway, path[i][1]];
      const line = (from, to, sway, speed) => {
        let d = "";
        for (let i = from; i <= to; i++) d += `${i > from ? "L" : "M"}${point(i, sway, speed).map((v) => v.toFixed(1)).join(" ")}`;
        return d;
      };
      echoes.forEach((echo, n) => echo.setAttribute("d", line(0, last, [5, -6][n], 0.5)));
      // The pulse ends between points, so it glides instead of hopping from one to the next.
      const between = (i) => {
        const a = Math.floor(i), b = Math.min(last, a + 1), f = i - a;
        return [0, 1].map((j) => (path[a][j] + (path[b][j] - path[a][j]) * f).toFixed(2));
      };
      const tail = Math.max(0, head - last * 0.05);
      let d = `M${between(tail).join(" ")}`;
      for (let i = Math.floor(tail) + 1; i < head; i++) d += `L${path[i].join(" ")}`;
      pulse.setAttribute("d", `${d}L${between(head).join(" ")}`);
      if (!still) {
        if (k !== lit) {
          lit = k;
          setActive(k - 1); // nothing is lit on the way to the first node
          requestAnimationFrame(bendWords); // after the lit card has re-rendered
        }
        frame = requestAnimationFrame(draw);
      }
    };

    // Nodes, cards and words do not move with time, so place them only when the layout changes.
    const place = () => {
      if (!path.length) return;
      let d = "";
      path.forEach(([x, y], i) => { d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; });
      base.setAttribute("d", d);
      at.forEach((i, n) => {
        const [x, y] = path[i];
        nodes[n].setAttribute("transform", `translate(${x} ${y})`);
        // The bottom nodes write centred underneath themselves; the others write to the right.
        cards[n].style.transform = STEPS[n][2].across ? `translate(calc(${x}px - 50%), ${y + 10}px)` : `translate(${x + 8}px, ${y}px) translateY(-18px)`;
      });
      bendWords();
    };

    const bendWords = () => {
      if (!path.length) return;
      // Each line of a description bends with the wave beside it and then holds still.
      const right = path.filter(([x]) => x > el.clientWidth * 0.78);
      const waveX = (y) => right.reduce((best, q) => (Math.abs(q[1] - y) < Math.abs(best[1] - y) ? q : best))[0];
      const tops = words.map((list) => list.map((word) => word.offsetTop));
      words.forEach((list, n) => {
        const [x, y] = path[at[n]];
        list.forEach((word, w) => {
          const top = tops[n][w];
          const bend = STEPS[n][2].across || !right.length ? 0 : Math.max(-40, Math.min(40, waveX(y - 18 + top + 9) - x));
          word.style.left = `${bend.toFixed(1)}px`;
        });
      });
    };

    jump.current = (n) => {
      start = performance.now();
      offset = LEAD + n * STEP;
      setActive(n);
      lit = null;
    };
    const resize = new ResizeObserver(() => {
      const width = el.clientWidth, height = el.clientHeight;
      path = curve(width, height);
      // Each node sits on the right-hand run of the wave, at its own height.
      const closest = (gap, ok) => path.reduce((best, point, i) => (ok(point) && (best < 0 || gap(point) < gap(path[best])) ? i : best), -1);
      at = STEPS.map(([, , spot]) => Math.max(0, spot.across
        ? closest(([x]) => Math.abs(x - width * spot.across), ([, y]) => y > height * 0.8)
        : closest(([, y]) => Math.abs(y - HEAD - spot * (height - HEAD)), ([x]) => x > width * 0.78)));
      // The last node's turn runs on towards the top of the page.
      knots = [0, ...at, Math.min(path.length - 1, 2 * at[at.length - 1] - at[at.length - 2])];
      cards.forEach((card) => card.style.setProperty("--dur", `${STEP}ms`));
      if (offset === null) offset = LEAD;
      cancelAnimationFrame(frame);
      place();
      draw(performance.now());
    });
    resize.observe(el);
    document.fonts?.ready.then(bendWords);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); };
  }, []);

  // Phones and tablets: the row slides to whichever step is lit. A swipe pauses it.
  const touched = useRef(-Infinity);
  useEffect(() => {
    const el = rail.current;
    const mark = () => { touched.current = performance.now(); };
    const events = ["touchstart", "touchend", "wheel"];
    events.forEach((name) => el.addEventListener(name, mark, { passive: true }));
    return () => events.forEach((name) => el.removeEventListener(name, mark));
  }, []);
  useEffect(() => {
    if (active < 0 || !window.matchMedia(COMPACT).matches) return;
    if (performance.now() - touched.current < 8000) return;
    const row = rail.current;
    const cards = [...row.querySelectorAll("button")];
    const n = cards.length;
    const left = (card) => card.offsetLeft - Math.min(...cards.map((c) => c.offsetLeft));
    // Endless loop: move the cards round so one sits before the card on screen and the rest after it.
    const gap = (card) => Math.abs(left(card) - row.scrollLeft);
    const shown = cards.reduce((best, card, i) => (gap(card) < gap(cards[best]) ? i : best), 0);
    cards.forEach((card, i) => { card.style.order = (i - shown + 1 + n) % n; });
    row.scrollTo({ left: left(cards[shown]), behavior: "instant" }); // same card stays in view
    // scrollTo on the row only, so the page itself never jumps.
    row.scrollTo({ left: left(cards[active]), behavior: "smooth" });
  }, [active]);

  return (
    <div ref={rail} className="rxn-rail">
      <svg aria-hidden="true">
        <defs>
          <linearGradient id="rxn-grad" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="100%" y2="0%">
            <stop offset="0" stopColor="#4f86d9" /><stop offset="0.5" stopColor="#a48fd0" /><stop offset="0.86" stopColor="#ee8a5c" /><stop offset="1" stopColor="#ee8a5c" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="rxn-halo"><stop offset="0" stopColor="#a9a4ff" stopOpacity="0.85" /><stop offset="1" stopColor="#a9a4ff" stopOpacity="0" /></radialGradient>
        </defs>
        <path /><path className="rxn-pulse" /><path className="rxn-echo" /><path className="rxn-echo" />
        {STEPS.map(([name], i) => (
          <g key={name} className={i === active ? "is-on" : undefined}>
            <circle className="rxn-halo" r="30" fill="url(#rxn-halo)" />
            <circle className="rxn-ripple" r="11" />
            <circle className="rxn-ripple rxn-ripple--late" r="11" />
            <circle className="rxn-ring" r="11" />
            <circle className="rxn-core" r="4.5" />
          </g>
        ))}
      </svg>
      {STEPS.map(([name, text], i) => (
        <button key={name} type="button" data-under={STEPS[i][2].across ? "" : undefined} className={i === active ? "is-on" : undefined} aria-pressed={i === active} aria-label={`${name}. ${text}`} onClick={() => jump.current(i)}>
          <strong>{name}</strong>
          <span aria-hidden="true">{text.split(" ").map((word, w) => <em key={w} style={{ "--w": w }}>{word} </em>)}</span>
        </button>
      ))}
    </div>
  );
}
