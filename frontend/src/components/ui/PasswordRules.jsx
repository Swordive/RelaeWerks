// Mirrors password_policy_errors in backend/app/utils/security.py.
const RULES = [
  ["10+ characters", (p) => p.length >= 10],
  ["lowercase", (p) => /[a-z]/.test(p)],
  ["uppercase", (p) => /[A-Z]/.test(p)],
  ["number", (p) => /\d/.test(p)],
];

export default function PasswordRules({ password }) {
  return (
    <ul className="rxn-rules" aria-label="Password requirements">
      {RULES.map(([label, met]) => {
        const ok = met(password);
        return <li key={label} className={ok ? "is-met" : undefined}>{ok ? "✓" : "○"} {label}<span className="rxn-sr">{ok ? " met" : " not met yet"}</span></li>;
      })}
    </ul>
  );
}
