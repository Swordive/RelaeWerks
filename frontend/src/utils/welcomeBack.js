// Coming back after 30+ minutes away shows the landing page first, whether or not the tab reloaded.
const KEY = "rw_last_seen";
const AWAY_MS = 30 * 60 * 1000;
// No welcome on public pages, and never pull someone out of a meeting room.
const skip = /^\/(welcome|login|register|verify-email|forgot-password|reset-password|auth|join|acknowledge|help|privacy|terms|security)(\/|$)|\/room\/?$/;
let due = false;
const listeners = new Set();

export const welcomeDue = () => due;
export const subscribeWelcome = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

// While the welcome is pending the old time stays, so a reload shows it again.
function stamp() {
  try { if (!due) localStorage.setItem(KEY, String(Date.now())); } catch { /* storage unavailable */ }
}

function check() {
  let last = 0;
  try { last = Number(localStorage.getItem(KEY)); } catch { return; }
  if (last > 0 && Date.now() - last > AWAY_MS && !skip.test(window.location.pathname)) {
    due = true;
    listeners.forEach((listener) => listener());
  } else stamp();
}

export const dismissWelcome = () => { due = false; stamp(); };

check();
setInterval(() => { if (document.visibilityState === "visible") check(); }, 15000); // also catches a computer waking from sleep
document.addEventListener("visibilitychange", () => (document.visibilityState === "visible" ? check() : stamp()));
window.addEventListener("pagehide", stamp);
