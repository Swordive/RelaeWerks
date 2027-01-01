import { useEffect, useRef } from "react";

// The native bar takes width from the page, so it is hidden (base rule in dashboard.css)
// and this thumb is drawn on top instead. It only shows when the page really extends.
export default function OverlayScrollbar() {
  const thumb = useRef(null);

  useEffect(() => {
    const bar = thumb.current;
    const root = document.documentElement;
    let frame = 0;
    let travel = 0;
    let range = 0;
    let drag = null;

    const place = () => {
      bar.style.transform = `translateY(${range ? (window.scrollY / range) * travel : 0}px)`;
    };
    const measure = () => {
      frame = 0;
      const view = root.clientHeight;
      range = root.scrollHeight - view;
      const locked = getComputedStyle(root).overflowY === "hidden" || getComputedStyle(document.body).overflowY === "hidden";
      bar.hidden = locked || range <= 1;
      if (bar.hidden) return;
      const size = Math.max(40, (view * view) / root.scrollHeight);
      travel = view - size - 4;
      bar.style.height = `${size}px`;
      place();
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };

    const down = (e) => {
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, top: window.scrollY };
    };
    const move = (e) => {
      if (drag && travel > 0) window.scrollTo({ top: drag.top + ((e.clientY - drag.y) / travel) * range, behavior: "instant" });
    };
    const up = () => { drag = null; };

    // Content arriving or a page change can alter the height without resizing <body>.
    const sizes = new ResizeObserver(queue);
    sizes.observe(document.body);
    sizes.observe(root);
    const changes = new MutationObserver(queue);
    changes.observe(document.getElementById("root"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", queue);
    bar.addEventListener("pointerdown", down);
    bar.addEventListener("pointermove", move);
    bar.addEventListener("lostpointercapture", up);
    queue();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", queue);
      bar.removeEventListener("pointerdown", down);
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("lostpointercapture", up);
    };
  }, []);

  return <div ref={thumb} className="rw-scrollbar" aria-hidden="true" hidden />;
}
