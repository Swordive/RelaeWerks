import { useEffect, useRef, useState } from "react";
import "./PhotoCropper.css";

const VIEW = 512; // preview canvas size
const OUT = 256; // saved photo size
const MAX_ZOOM = 4;

// Keeps the picture covering the whole frame.
function fit(image, { zoom, x, y }) {
  const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const scale = (VIEW / Math.min(image.width, image.height)) * z;
  const limitX = (image.width * scale - VIEW) / 2, limitY = (image.height * scale - VIEW) / 2;
  return { zoom: z, x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) };
}

function paint(canvas, image, { zoom, x, y }) {
  const ratio = canvas.width / VIEW;
  const scale = (VIEW / Math.min(image.width, image.height)) * zoom;
  const w = image.width * scale, h = image.height * scale;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent pictures would turn black as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, ((VIEW - w) / 2 + x) * ratio, ((VIEW - h) / 2 + y) * ratio, w * ratio, h * ratio);
}

// Drag to move, pinch or slide to zoom. Calls onSave with a square JPEG data URL.
export default function PhotoCropper({ file, onSave, onCancel, onError }) {
  const dialog = useRef(null);
  const canvas = useRef(null);
  const pointers = useRef(new Map());
  const [image, setImage] = useState(null);
  const [crop, setCrop] = useState({ zoom: 1, x: 0, y: 0 });

  useEffect(() => {
    let active = true;
    createImageBitmap(file)
      .then((bitmap) => { if (active) setImage(bitmap); })
      .catch(() => { if (active) onError("That picture couldn't be opened. Try a JPEG or PNG."); });
    return () => { active = false; };
  }, [file]);

  useEffect(() => {
    if (image && !dialog.current.open) dialog.current.showModal();
  }, [image]);

  useEffect(() => {
    if (image) paint(canvas.current, image, crop);
  }, [image, crop]);

  function move(e) {
    const from = pointers.current.get(e.pointerId);
    if (!from) return;
    const to = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, to);
    const unit = VIEW / canvas.current.getBoundingClientRect().width;
    if (other) { // pinch
      const before = Math.hypot(from.x - other.x, from.y - other.y);
      const after = Math.hypot(to.x - other.x, to.y - other.y);
      if (before) setCrop((c) => fit(image, { ...c, zoom: c.zoom * (after / before) }));
    } else {
      setCrop((c) => fit(image, { ...c, x: c.x + (to.x - from.x) * unit, y: c.y + (to.y - from.y) * unit }));
    }
  }
  const lift = (e) => pointers.current.delete(e.pointerId);

  function nudge(e) {
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
    if (!step) return;
    e.preventDefault();
    setCrop((c) => fit(image, { ...c, x: c.x + step[0], y: c.y + step[1] }));
  }

  function save() {
    const out = Object.assign(document.createElement("canvas"), { width: OUT, height: OUT });
    paint(out, image, crop);
    onSave(out.toDataURL("image/jpeg", 0.85));
  }

  if (!image) return null;
  return (
    <dialog ref={dialog} className="rw-confirm rw-crop" aria-label="Crop your photo" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2>Crop your photo</h2>
      <p>Drag to move. Pinch or use the slider to zoom.</p>
      <div className="rw-crop__frame">
        <canvas ref={canvas} width={VIEW} height={VIEW} tabIndex={0} aria-label="Photo position. Use the arrow keys to move."
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
          onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onKeyDown={nudge} />
      </div>
      <input type="range" aria-label="Zoom" min="1" max={MAX_ZOOM} step="0.01" value={crop.zoom} onChange={(e) => setCrop((c) => fit(image, { ...c, zoom: Number(e.target.value) }))} />
      <div className="rw-crop__actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" className="is-main" onClick={save}>Save photo</button>
      </div>
    </dialog>
  );
}
