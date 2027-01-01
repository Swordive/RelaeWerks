// The "waiting for approval" request is kept in storage, because phones freeze or
// reload background tabs while the person is over in their email app.
const KEY = "relaewerks-pending-login";

export const pendingLogin = {
  get() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved?.login_id && saved.expiresAt > Date.now()) return saved;
      localStorage.removeItem(KEY);
    } catch { /* storage blocked or unreadable */ }
    return null;
  },
  set(value) {
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* storage blocked */ }
  },
  clear() {
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  },
};
