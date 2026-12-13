from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from accounts.models import Result
from accounts.services import expire_overdue_supplements


class Command(BaseCommand):
    help = "Xu ly tu dong cac don qua han bo sung (5 ngay) va chuyen ket qua qua 30 ngay sang cold storage"

    def handle(self, *args, **options):
        now = timezone.now()
        expired_count = expire_overdue_supplements(now=now)
        cold_count = self._process_cold_storage(now)
        self.stdout.write(
            self.style.SUCCESS(
                f"Da xu ly {expired_count} don qua han bo sung va {cold_count} ket qua chuyen cold storage."
            )
        )

    def _process_cold_storage(self, now):
        cutoff = now - timedelta(days=30)
        results = Result.objects.filter(
            cold_storage_at__isnull=True,
        ).filter(
            Q(signed_at__lte=cutoff) | Q(signed_at__isnull=True, created_at__lte=cutoff)
        )
        return results.update(cold_storage_at=now)
