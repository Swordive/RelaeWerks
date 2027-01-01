"""One look for every page the API serves straight to a browser (approval, OAuth results).

Light or dark follows the device, because the API cannot read the app's own theme setting.
"""
import base64
import html
from pathlib import Path

from app.utils.branding import RELAEWERKS_FAVICON_LINK

_FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"


def _font_face(family: str, file: str) -> str:
    """Embed the font in the page, so opening it contacts no third party."""
    data = base64.b64encode((_FONT_DIR / file).read_bytes()).decode()
    return f"@font-face {{ font-family:'{family}'; font-weight:200 800; font-display:swap; src:url(data:font/woff2;base64,{data}) format('woff2'); }}"


_FONTS = _font_face("Bricolage Grotesque", "bricolage-grotesque.woff2") + _font_face("Instrument Sans", "instrument-sans.woff2")

_STYLE = """
:root { color-scheme: light dark; --text:#10141c; --muted:#363f52; --line:rgba(16,20,28,.18); --card:rgba(255,255,255,.45); --on:#fff; --danger:#b3261e;
  --bg: radial-gradient(60% 45% at 8% 8%, rgba(110,160,235,.38), transparent 70%), radial-gradient(60% 45% at 80% 92%, rgba(255,150,115,.34), transparent 70%), linear-gradient(115deg,#e8e2f4,#e3e9fa 45%,#dae6fa); }
@media (prefers-color-scheme: dark) { :root { --text:#eef1fb; --muted:#a7b1c9; --line:rgba(220,228,255,.18); --card:rgba(255,255,255,.04); --on:#0b1020; --danger:#ff8a80;
  --bg: radial-gradient(60% 45% at 8% 8%, rgba(60,100,255,.24), transparent 72%), radial-gradient(60% 45% at 80% 100%, rgba(255,110,60,.17), transparent 72%), linear-gradient(115deg,#0d0b22,#090e21 45%,#070c1b); } }
* { box-sizing: border-box; }
body { margin:0; min-height:100vh; min-height:100dvh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:28px; padding:24px 20px;
  background: var(--bg); color: var(--text); font-family:"Instrument Sans",system-ui,sans-serif; line-height:1.55; text-align:center; }
.brand { margin:0; font:800 clamp(40px,12vw,68px)/1 "Bricolage Grotesque",system-ui,sans-serif; letter-spacing:-.035em; }
main { width:100%; max-width:440px; padding:28px 22px; border:1px solid var(--line); border-radius:24px; background:var(--card); overflow-wrap:anywhere; }
h1 { margin:0 0 10px; font:700 26px/1.2 "Bricolage Grotesque",system-ui,sans-serif; }
p { margin:0 0 12px; color:var(--muted); font-size:15px; }
p.error { color: var(--danger); }
form { margin:0; }
button, .link { display:flex; align-items:center; justify-content:center; width:100%; min-height:52px; margin-top:14px; padding:0 20px; border:1px solid var(--text);
  border-radius:30px; font:600 15px "Instrument Sans",system-ui,sans-serif; text-decoration:none; cursor:pointer; }
button { background:var(--text); color:var(--on); }
.link { border-color:var(--line); color:var(--text); }
button:focus-visible, .link:focus-visible { outline:2px solid #4f86d9; outline-offset:2px; }
"""


def return_link(app_url: str | None, path: str) -> str:
    if not app_url:
        return ""
    url = html.escape(app_url.rstrip("/") + path, quote=True)
    return f'<a class="link" href="{url}">Return to RelaeWerks</a>'


def page(title: str, heading: str, content: str) -> str:
    """title and heading are escaped here; content is trusted HTML that the caller has already escaped."""
    return (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width, initial-scale=1'>"
        "<meta name='color-scheme' content='light dark'>"
        f"<title>{html.escape(title)} · RelaeWerks</title>{RELAEWERKS_FAVICON_LINK}"
        f"<style>{_FONTS}{_STYLE}</style></head><body><div class='brand'>RelæWerks</div>"
        f"<main><h1>{html.escape(heading)}</h1>{content}</main></body></html>"
    )
