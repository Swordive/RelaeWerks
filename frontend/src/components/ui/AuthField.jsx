import { useId, useState } from "react";

// The sign-in screen's floating-label field, for the other account screens.
export default function AuthField({ label, type = "text", value, onChange, ...input }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <div className="rxn-field">
      <input id={id} type={secret && shown ? "text" : type} placeholder=" " value={value} onChange={(e) => onChange(e.target.value)} {...input} />
      <label htmlFor={id}>{label}</label>
      {secret && <button type="button" className="rxn-show" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button>}
      <svg className="rxn-wave" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 7 C50 7 60 2 110 2 S190 12 250 12 S340 7 400 7" pathLength="1" />
      </svg>
    </div>
  );
}
