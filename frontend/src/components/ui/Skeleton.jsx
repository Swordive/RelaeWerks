// Placeholders that reuse each list's own row classes, so what loads in lands where the placeholder was.
// lines: [width %, height px] for each line of text. end: [width px, height px] for each control on the right.
const ROWS = {
  meeting: { cls: "hairline-row meeting-list-row", lines: [[46, 14], [68, 10]], end: [[110, 26]] },
  task: { cls: "task-card", wrap: "cards", lines: [[72, 14], [40, 10], [50, 10], [34, 10]], end: [] },
  attention: { cls: "data-row", pill: true, lines: [[52, 14], [66, 10], [44, 9]], end: [] },
  notification: { cls: "data-row rd-notification", lines: [[34, 14], [72, 10], [26, 9]], end: [[92, 36]] },
  load: { cls: "data-row", lines: [[40, 14]], end: [[52, 16], [72, 16], [52, 16]] },
  employee: { cls: "data-row", lines: [[28, 14], [46, 10], [58, 9]], end: [[34, 12], [48, 12]] },
  department: { cls: "data-row", lines: [[24, 14], [52, 10]], end: [[34, 12], [48, 12]] },
  project: { cls: "data-row", lines: [[30, 14], [36, 10], [56, 9], [18, 10]], end: [[34, 12], [48, 12]] },
  account: { cls: "data-row", lines: [[36, 14], [48, 10], [62, 9]], end: [[180, 44], [40, 22]] },
  record: { cls: "data-row", lines: [[28, 14], [50, 10]], end: [[120, 10]] },
  link: { cls: "data-row", lines: [[40, 14], [32, 10], [64, 9]], end: [[104, 36]] },
};

const Bar = ({ w, h }) => <i style={{ width: w, height: h }} />;

export default function Skeleton({ variant = "record", rows = 14 }) {
  const list = Array.from({ length: rows }, (_, i) => i);
  if (variant === "status") {
    return (
      <div className="sk" role="status" aria-label="Loading">
        {list.map((i) => <div className="an-bar" key={i}><Bar w={96 - i * 8} h={12} /><Bar w={18} h={12} /><Bar w={`${88 - i * 15}%`} h={6} /></div>)}
      </div>
    );
  }
  const { cls, wrap, pill, lines, end } = ROWS[variant];
  return (
    <div className={wrap ? `sk ${wrap}` : "sk"} role="status" aria-label="Loading">
      {list.map((i) => (
        <div className={`sk-item ${cls}`} key={i}>
          <div className="sk-text">
            {lines.map(([w, h], n) => (
              <div className="sk-line" key={n}>
                {pill && n === 0 && <Bar w={64} h={20} />}
                <Bar w={`${w - ((i + n) % 3) * 4}%`} h={h} />
              </div>
            ))}
          </div>
          {end.length > 0 && <div className="sk-end">{end.map(([w, h], n) => <Bar w={w} h={h} key={n} />)}</div>}
        </div>
      ))}
    </div>
  );
}
