import { useContext } from "react";
import { InfoLinks } from "../../pages/Info";
import AuthShell, { InShell } from "./AuthShell";

// The form column of the account screens. Outside the shared layout route it brings its own surroundings.
export default function AuthPage({ title, subtitle, children }) {
  const inShell = useContext(InShell);
  const form = (
    <section className="rxn-form rxn-auth rw-swap">
      <h2 key={title}>{title}</h2>
      {subtitle && <p key={subtitle} className="rxn-intro">{subtitle}</p>}
      {children}
      <InfoLinks />
    </section>
  );
  return inShell ? form : <AuthShell>{form}</AuthShell>;
}
