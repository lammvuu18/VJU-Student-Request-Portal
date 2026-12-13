from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from .email_service import dispatch_notification_email
from .models import Notification


@receiver(post_save, sender=Notification)
def send_email_on_request_notification(sender, instance: Notification, created: bool, **kwargs):
    """
    Mỗi khi tạo mới Notification gắn với một Request (nộp đơn, phân công, bổ sung, duyệt, từ chối...),
    tự động gửi email song song tới địa chỉ email của người nhận sau khi transaction commit thành công.
    """
    if not created or not instance.request_id:
        return

    # Tránh gửi email giả khi chạy lệnh seed dữ liệu mẫu
    if instance.request and (instance.request.request_code or "").startswith("DEMO-"):
        return

    transaction.on_commit(lambda: dispatch_notification_email(instance))
