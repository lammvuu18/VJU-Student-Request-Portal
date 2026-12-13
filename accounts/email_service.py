import json
import logging
import threading
from urllib.error import URLError
from urllib.request import Request as UrlRequest, urlopen

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def _portal_base_url() -> str:
    explicit = (getattr(settings, "PORTAL_BASE_URL", "") or "").strip().rstrip("/")
    if explicit:
        return explicit
    verify_url = (getattr(settings, "VERIFY_BASE_URL", "") or "").strip()
    if "/verify" in verify_url:
        return verify_url.split("/verify", 1)[0].rstrip("/")
    origins = getattr(settings, "CORS_ALLOWED_ORIGINS", []) or []
    if origins and origins[0]:
        return str(origins[0]).strip().rstrip("/")
    return "http://localhost:3000"


def _build_request_url(user, req) -> str:
    base = _portal_base_url()
    role = getattr(user, "role", "student")
    req_id = getattr(req, "request_id", None)
    if not req_id:
        return base
    if role == "student":
        return f"{base}/student/request/{req_id}"
    if role == "dept_head":
        return f"{base}/dept-head/request/{req_id}"
    if role == "staff":
        return f"{base}/staff/request/{req_id}"
    if role == "principal":
        return f"{base}/principal/decision/{req_id}"
    return base


def build_notification_email(notification):
    """
    Tạo (subject, text_body, html_body) cho email thông báo thay đổi trạng thái yêu cầu.
    """
    user = notification.user
    req = notification.request
    req_code = getattr(req, "request_code", "") if req else ""
    proc_name = getattr(getattr(req, "procedure_type", None), "name", "") if req else ""
    status_display = getattr(req, "status", "") if req else ""
    detail_url = _build_request_url(user, req)

    subject = (
        f"[VJU Portal] {notification.title} ({req_code})"
        if req_code
        else f"[VJU Portal] {notification.title}"
    )

    lines = [
        f"Xin chào {user.full_name or user.email},",
        "",
        f"Hệ thống Cổng tiếp nhận và xử lý giấy tờ VJU thông báo cập nhật mới cho yêu cầu của bạn:",
        "",
    ]
    if req_code:
        lines.append(f"- Mã yêu cầu: {req_code}")
    if proc_name:
        lines.append(f"- Thủ tục: {proc_name}")
    if status_display:
        lines.append(f"- Trạng thái hiện tại: {status_display}")
    lines.extend([
        f"- Nội dung: {notification.message}",
        "",
        f"Xem chi tiết & kết quả tại: {detail_url}",
        "",
        "Trân trọng,",
        "Cổng dịch vụ một cửa — Trường Đại học Việt Nhật (VJU)",
    ])
    text_body = "\n".join(lines)

    html_body = (
        f"<p>Xin chào <strong>{user.full_name or user.email}</strong>,</p>"
        f"<p>Hệ thống Cổng tiếp nhận và xử lý giấy tờ VJU thông báo cập nhật mới:</p>"
        f"<ul>"
        + (f"<li><strong>Mã yêu cầu:</strong> {req_code}</li>" if req_code else "")
        + (f"<li><strong>Thủ tục:</strong> {proc_name}</li>" if proc_name else "")
        + (f"<li><strong>Trạng thái hiện tại:</strong> {status_display}</li>" if status_display else "")
        + f"<li><strong>Nội dung:</strong> {notification.message}</li>"
        f"</ul>"
        f'<p><a href="{detail_url}" style="display:inline-block;padding:10px 16px;background:#AA2327;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Xem chi tiết yêu cầu</a></p>'
        f"<p style='color:#6B7280;font-size:12px;'>Trường Đại học Việt Nhật (VJU) — Email tự động, vui lòng không trả lời trực tiếp.</p>"
    )
    return subject, text_body, html_body


def _send_via_resend(to_email: str, subject: str, text_body: str, html_body: str) -> bool:
    api_key = (getattr(settings, "RESEND_API_KEY", "") or "").strip()
    if not api_key:
        return False
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "VJU Portal <onboarding@resend.dev>")
    payload = json.dumps({
        "from": from_email,
        "to": [to_email],
        "subject": subject,
        "text": text_body,
        "html": html_body,
    }).encode("utf-8")
    req = UrlRequest(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "VJU-Portal/1.0",
        },
        method="POST",
    )
    with urlopen(req, timeout=10) as resp:
        return 200 <= resp.status < 300


def _send_via_brevo(to_email: str, to_name: str, subject: str, text_body: str, html_body: str) -> bool:
    api_key = (getattr(settings, "BREVO_API_KEY", "") or "").strip()
    if not api_key:
        return False
    sender_email = (getattr(settings, "BREVO_SENDER_EMAIL", "") or getattr(settings, "EMAIL_HOST_USER", "") or "no-reply@vju.ac.vn").strip()
    sender_name = getattr(settings, "BREVO_SENDER_NAME", "VJU Portal")
    payload = json.dumps({
        "sender": {"name": sender_name, "email": sender_email},
        "to": [{"email": to_email, "name": to_name or to_email}],
        "subject": subject,
        "textContent": text_body,
        "htmlContent": html_body,
    }).encode("utf-8")
    req = UrlRequest(
        "https://api.brevo.com/v3/smtp/email",
        data=payload,
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    with urlopen(req, timeout=10) as resp:
        return 200 <= resp.status < 300


def _deliver_email(to_email: str, to_name: str, subject: str, text_body: str, html_body: str):
    try:
        # Trong môi trường unit test (locmem), luôn gửi qua Django mail.outbox để test xác nhận được
        backend = getattr(settings, "EMAIL_BACKEND", "")
        if "locmem" in backend:
            send_mail(
                subject=subject,
                message=text_body,
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "no-reply@vju.ac.vn"),
                recipient_list=[to_email],
                html_message=html_body,
                fail_silently=True,
            )
            return

        if getattr(settings, "RESEND_API_KEY", ""):
            _send_via_resend(to_email, subject, text_body, html_body)
            return

        if getattr(settings, "BREVO_API_KEY", ""):
            _send_via_brevo(to_email, to_name, subject, text_body, html_body)
            return

        send_mail(
            subject=subject,
            message=text_body,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "no-reply@vju.ac.vn"),
            recipient_list=[to_email],
            html_message=html_body,
            fail_silently=False,
        )
    except (URLError, Exception) as exc:
        logger.warning("Không gửi được email thông báo tới %s: %s", to_email, exc)


def dispatch_notification_email(notification):
    """
    Gửi email đồng thời khi tạo thông báo in-app gắn với yêu cầu (Request).
    Gửi bất đồng bộ ở production để không làm chậm request HTTP; gửi đồng bộ trong unit test.
    """
    if not notification or not notification.user_id or not notification.request_id:
        return
    to_email = (notification.user.email or "").strip()
    if not to_email or "@" not in to_email:
        return

    subject, text_body, html_body = build_notification_email(notification)
    to_name = notification.user.full_name or to_email

    backend = getattr(settings, "EMAIL_BACKEND", "")
    if "locmem" in backend or "console" in backend:
        _deliver_email(to_email, to_name, subject, text_body, html_body)
        return

    worker = threading.Thread(
        target=_deliver_email,
        args=(to_email, to_name, subject, text_body, html_body),
        daemon=True,
    )
    worker.start()
