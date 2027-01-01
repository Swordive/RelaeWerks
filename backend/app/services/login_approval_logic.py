"""Pure helpers for the e-mail login approval (no database, no Redis)."""
import html

from app.utils.result_pages import page, return_link


def approval_email(app_name: str, link: str, ttl_minutes: int, ip: str | None, device: str | None) -> tuple[str, str]:
    subject = f"Approve your {app_name} login"
    body = (
        f"Someone just entered your {app_name} password.\n\n"
        f"To finish logging in, open this link and press Approve:\n{link}\n\n"
        f"Request came from: IP {ip or 'unknown'}, device {device or 'unknown'}.\n"
        f"The link works once and expires in {ttl_minutes} minutes.\n\n"
        "If this was not you, do not open the link, and change your password.\n"
    )
    return subject, body




def confirm_page(action_url: str, token: str, app_url: str | None = None) -> str:
    """Show an explicit approval form; GET must never approve a login by itself."""
    safe_action = html.escape(action_url, quote=True)
    safe_token = html.escape(token, quote=True)
    content = (
        '<p>Only continue if you just entered your password in RelaeWerks.</p>'
        f'<form method="post" action="{safe_action}">'
        f'<input type="hidden" name="token" value="{safe_token}">'
        '<button type="submit">Approve sign-in</button>'
        '</form>'
        f'{return_link(app_url, "/login")}'
        '<p style="margin:16px 0 0;font-size:13px">If this was not you, do not approve it. This link works once.</p>'
    )
    return page("Approve sign-in", "Approve this sign-in?", content)


def result_page(ok: bool, message: str, app_url: str | None = None) -> str:
    title = "Login approved" if ok else "Could not approve"
    content = f'<p{"" if ok else " class=\'error\'"}>{html.escape(message)}</p>{return_link(app_url, "/login")}'
    return page(title, title, content)
