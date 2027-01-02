// The installed app's loading screen. index.html carries the same markup and the styles, so it shows before any
// script arrives; `--t` keeps the animation in step when React takes over.
export default function Splash({ note }) {
  return (
    <div className="rw-splash" role="status" aria-label="Loading RelæWerks" style={{ "--t": `-${Math.round(performance.now())}ms` }}>
      <svg viewBox="-13 -13 26 26" aria-hidden="true">
        <defs>
          <linearGradient id="rw-splash-fill" gradientUnits="userSpaceOnUse" x1="-9" y1="-9" x2="9" y2="9">
            <stop offset="0.08" stopColor="#4f7dff" /><stop offset="0.52" stopColor="#d99ccb" /><stop offset="0.92" stopColor="#ff9060" />
          </linearGradient>
          <mask id="rw-splash-mask" maskUnits="userSpaceOnUse" x="-13" y="-13" width="26" height="26">
          <g className="rw-splash-spin">
          {Array.from({ length: 11 }, (_, i) => (
            <g transform={`rotate(${(i * 360) / 11})`} key={i}>
              <ellipse style={{ "--i": i }} rx="2.3" ry="5" cy="-6.4" transform="skewX(-22)" />
            </g>
          ))}
        </g>
          </mask>
        </defs>
        <rect x="-13" y="-13" width="26" height="26" fill="url(#rw-splash-fill)" mask="url(#rw-splash-mask)" />
      </svg>
      <p><span>R</span>elæ<span>W</span>erks</p>
      {note && <small>{note}</small>}
    </div>
  );
}
