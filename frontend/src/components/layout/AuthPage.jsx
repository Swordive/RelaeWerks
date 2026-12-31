import PublicShell from "./PublicShell";

// Shared visual frame for sign-up, verification and password recovery screens.
export default function AuthPage({ title, subtitle, children }) {
  return (
    <PublicShell>
      <div className="rd-public-auth">
        <header className="rd-hero rd-public-hero">
          <span className="label">RelaeWerks account</span>
          <h1>{title}</h1>
          {subtitle && <p className="rd-sub">{subtitle}</p>}
        </header>
        {children}
      </div>
    </PublicShell>
  );
}
