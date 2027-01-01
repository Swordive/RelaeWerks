import { Menu, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { CircleHelp, LogOut } from "lucide-react";
import { InfoLinks } from "../../pages/Info";
import { useAuth } from "../../context/AuthContext";
import RibbonRing from "../visual/RibbonRing";
import Avatar from "../ui/Avatar";
import ThemeSwitch, { useTheme } from "../visual/ThemeSwitch";
import QuickJump from "../ui/QuickJump";
import RouteErrorBoundary from "../ui/RouteErrorBoundary";

// Wordmark, lettered and coloured like the sign-in screen.
function Brand() {
  return (
    <Link to="/" className="rd-word" aria-label="RelæWerks home">
      <span><i>R</i>elæ<i>W</i>erks</span>
    </Link>
  );
}

// Where the highlight should sit: behind whichever nav link is active.
function usePill(pathname, count) {
  const ref = useRef(null);
  const [pill, setPill] = useState(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => {
      const a = el.querySelector("a.active");
      setPill(a ? { width: a.offsetWidth, height: a.offsetHeight, transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` } : null);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    document.fonts?.ready.then(measure);
    return () => watch.disconnect();
  }, [pathname, count]);
  return [ref, pill];
}

export default function DashShell({ nav }) {
  const { user, logout } = useAuth();
  const { dark, ring, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const list = /^\/(meetings|tasks|search|attention|analytics|manage|management|notifications|settings)\/?$/.test(pathname);
  const form = pathname === "/meetings/new";
  const room = /\/room\/?$/.test(pathname);
  const work = pathname === "/" ? "" : " rd--work" + (list ? " rd--list" : form ? " rd--form" : room ? " rd--room" : " rd--detail");
  const [navRef, pill] = usePill(pathname, nav.length);
  const [menuAt, setMenuAt] = useState(null);
  const menu = menuAt === pathname; // opening is tied to the page, so navigating closes it
  const help = useRef(null);
  // Phones and tablets: a tap anywhere outside the help panel closes it.
  useEffect(() => {
    const close = (e) => {
      const el = help.current;
      if (el?.open && !el.contains(e.target) && window.matchMedia("(max-width: 1100px)").matches) el.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <div className={(dark ? "rx rx--dark rd" : "rx rd") + work}>
      <div className="rd-ring" aria-hidden="true"><RibbonRing control={ring} dark={dark} className="rd-canvas" calm /></div>
      <QuickJump nav={nav} />
      <header className="rd-bar rd-glass">
        <Brand />
        <button type="button" className="rd-menu" aria-expanded={menu} aria-label="Menu" onClick={() => setMenuAt(menu ? null : pathname)}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
        <nav data-open={menu} onClick={(e) => e.target.closest("a") && setMenuAt(null)} ref={navRef} aria-label="Main">{pill && <i className="rd-pill" style={pill} aria-hidden="true" />}{nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>)}</nav>
        <details className="rd-help" key={pathname} ref={help}>
          <summary aria-label="Help and legal" title="Help and legal"><CircleHelp size={18} aria-hidden="true" /></summary>
          <InfoLinks />
        </details>
        <ThemeSwitch dark={dark} toggleTheme={toggleTheme} />
        <Link to="/settings" aria-label="Your profile"><Avatar user={user} /></Link>
        <button type="button" className="rd-out" onClick={logout} aria-label="Sign out" title={user?.email}><LogOut size={17} /></button>
      </header>
      <main className={work ? "rd-sheet" : ""}><RouteErrorBoundary resetKey={pathname}><Outlet /></RouteErrorBoundary></main>
    </div>
  );
}
