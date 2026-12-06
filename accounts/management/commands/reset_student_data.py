from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from accounts.models import (
    AccessLog,
    Attachment,
    Feedback,
    LoginAttempt,
    Notification,
    Payment,
    RefundPayout,
    Request,
    Result,
    StateAuditLog,
    StudentRegistry,
    User,
)


def _parse_emails(raw_items):
    emails = []
    seen = set()
    for item in raw_items or []:
        for part in str(item).split(','):
            email = part.strip().lower()
            if email and email not in seen:
                seen.add(email)
                emails.append(email)
    return emails


def _delete_storage_files(paths):
    deleted = 0
    for path in paths:
        if not path:
            continue
        try:
            if default_storage.exists(path):
                default_storage.delete(path)
                deleted += 1
        except Exception:
            # Bỏ qua nếu file đã không còn trên ổ đĩa (ví dụ ephemeral disk của Render)
            pass
    return deleted


class Command(BaseCommand):
    help = (
        'Lam sach toan bo du lieu giao dich (don, thanh toan, thong bao, tep dinh kem, ket qua) '
        'cua cac tai khoan sinh vien chi dinh ma van giu lai tai khoan dang nhap.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--emails',
            nargs='+',
            required=True,
            help='Danh sach email sinh vien can lam sach (cach nhau bang dau cach hoac dau phay).',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Chi kiem tra va in so luong ban ghi se bi xoa, khong thay doi database.',
        )
        parser.add_argument(
            '--keep-notifications',
            action='store_true',
            help='Giu lai thong bao (Notification) cua sinh vien.',
        )
        parser.add_argument(
            '--no-reset-status',
            action='store_true',
            help='Khong dat lai account_status va academic_status ve active.',
        )

    def handle(self, *args, **options):
        emails = _parse_emails(options['emails'])
        if not emails:
            raise CommandError('Vui long truyen it nhat 1 email hop le qua --emails.')

        dry_run = options['dry_run']
        keep_notifications = options['keep_notifications']
        reset_status = not options['no_reset_status']

        users_by_email = {
            u.email.lower(): u
            for u in User.objects.select_related('student_registry').filter(email__in=emails)
        }
        registries_by_email = {
            r.email.lower(): r
            for r in StudentRegistry.objects.filter(email__in=emails)
        }

        target_students = []
        for email in emails:
            user = users_by_email.get(email)
            if user and user.role != 'student':
                self.stdout.write(
                    self.style.WARNING(f'Bo qua {email}: khong phai tai khoan sinh vien (role={user.role}).')
                )
                continue
            if not user and email not in registries_by_email:
                self.stdout.write(self.style.WARNING(f'Khong tim thay tai khoan/ho so cho {email}.'))
                continue
            if user:
                target_students.append(user)

        if not target_students and not any(e in registries_by_email for e in emails):
            self.stdout.write('Khong co du lieu sinh vien nao phu hop de lam sach.')
            return

        student_ids = [u.user_id for u in target_students]
        student_emails = [u.email.lower() for u in target_students]
        req_qs = Request.objects.filter(user_id__in=student_ids)

        counts = {
            'requests': req_qs.count(),
            'payments': Payment.objects.filter(request__in=req_qs).count(),
            'refund_payouts': RefundPayout.objects.filter(request__in=req_qs).count(),
            'attachments': Attachment.objects.filter(request__in=req_qs).count(),
            'results': Result.objects.filter(request__in=req_qs).count(),
            'feedbacks': Feedback.objects.filter(request__in=req_qs).count(),
            'audit_logs': StateAuditLog.objects.filter(request__in=req_qs).count(),
            'access_logs': AccessLog.objects.filter(Q(request__in=req_qs) | Q(user_id__in=student_ids)).count(),
            'notifications': (
                0
                if keep_notifications
                else Notification.objects.filter(Q(user_id__in=student_ids) | Q(request__in=req_qs)).count()
            ),
            'login_attempts': LoginAttempt.objects.filter(email__in=student_emails).count(),
        }

        mode_label = '[DRY-RUN] ' if dry_run else ''
        self.stdout.write(f'{mode_label}Tai khoan sinh vien muc tieu: {", ".join(student_emails) or "(chi co registry)"}')
        for key, val in counts.items():
            self.stdout.write(f'  - {key}: {val}')

        if dry_run:
            self.stdout.write(self.style.WARNING('[DRY-RUN] Khong co du lieu nao bi xoa.'))
            return

        file_paths = []
        with transaction.atomic():
            file_paths.extend(
                Attachment.objects.filter(request__in=req_qs).values_list('file_path', flat=True)
            )
            file_paths.extend(
                Result.objects.filter(request__in=req_qs).values_list('pdf_file_path', flat=True)
            )

            # Xoa Notification truoc vi Notification.request dung on_delete=SET_NULL
            if not keep_notifications:
                Notification.objects.filter(Q(user_id__in=student_ids) | Q(request__in=req_qs)).delete()

            AccessLog.objects.filter(user_id__in=student_ids).delete()

            # Xoa Request se CASCADE sang Payment, RefundPayout, Attachment, StateAuditLog, AccessLog, Result, Feedback
            req_qs.delete()

            LoginAttempt.objects.filter(email__in=student_emails).delete()

            if reset_status:
                User.objects.filter(user_id__in=student_ids).update(account_status='active')
                StudentRegistry.objects.filter(email__in=emails).update(academic_status='active')

            paths_to_clean = [p for p in file_paths if p]
            if paths_to_clean:
                transaction.on_commit(lambda: _delete_storage_files(paths_to_clean))

        self.stdout.write(
            self.style.SUCCESS(
                f'Da lam sach du lieu cho {len(target_students)} sinh vien '
                f'(xoa {counts["requests"]} don, {counts["notifications"]} thong bao, '
                f'reset trang thai={"co" if reset_status else "khong"}).'
            )
        )
