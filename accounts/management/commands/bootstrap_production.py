import os

from django.core.management.base import BaseCommand, CommandError
from django.core.management.color import no_style
from django.db import connection, transaction

from accounts.management.commands.seed_module0 import (
    ATTACHMENT_CONFIGS, FORM_FIELDS, FORMATS, PROCEDURES,
)
from accounts.models import AttachmentConfig, Department, FormField, ProcedureType, RejectionReason, User

# Tai khoan mau cua seed_data: mat khau da cong khai trong repo
SAMPLE_CREDENTIALS = {
    'admin@vju.ac.vn': 'admin123',
    'vanbinh@vju.ac.vn': 'principal123',
    'thuha@vju.ac.vn': 'head123',
    'tp.ctsv@vju.ac.vn': 'head123',
    'tranthi.b@vju.ac.vn': 'staff123',
    'hoangnam@vju.ac.vn': 'staff123',
}
ADMIN_PASSWORD_MIN_LENGTH = 12
LIVE_TYPE_IDS = {1, 2, 3, 4, 5, 6}  # type_id 7, 8 chi dung de test
TUITION_TYPE_IDS = {5, 6}  # Mien giam / Hoan tra hoc phi: dong bo form khi thu tuc da ton tai
REJECTION_REASONS = [
    'Hồ sơ không đầy đủ theo yêu cầu',
    'Giấy tờ minh chứng không hợp lệ hoặc đã hết hiệu lực',
    'Không thuộc đối tượng theo quy định',
    'Quá thời hạn quy định',
    'Thông tin kê khai không chính xác',
    'Sinh viên đã bị buộc thôi học',
    'Sinh viên không đang theo học',
    'Học phần không có trong chương trình đào tạo',
    'Không đạt điều kiện học tập theo quy định',
    'Trùng với yêu cầu đã được xử lý',
]


class Command(BaseCommand):
    help = 'Chuan bi du lieu production: vo hieu mat khau mau, tao admin, nap danh muc thu tuc'

    def _reset_pg_sequences(self):
        """Đồng bộ PostgreSQL AutoField sequences với MAX(pk) để tránh lỗi duplicate key khi seed sau khi có bản ghi chèn ID tường minh."""
        if connection.vendor != 'postgresql':
            return
        models = [User, ProcedureType, FormField, AttachmentConfig, RejectionReason]
        sql_list = connection.ops.sequence_reset_sql(no_style(), models)
        if not sql_list:
            return
        with connection.cursor() as cursor:
            for sql in sql_list:
                cursor.execute(sql)

    def handle(self, *args, **options):
        with transaction.atomic():
            self._reset_pg_sequences()
            disabled = self._disable_sample_passwords()
            admin_created = self._ensure_admin()
            created = self._seed_catalog()
            for reason_text in REJECTION_REASONS:
                if not RejectionReason.objects.filter(reason_text=reason_text).exists():
                    RejectionReason.objects.create(reason_text=reason_text)
        self.stdout.write(self.style.SUCCESS(
            f'Da vo hieu {disabled} mat khau mau, '
            f'{"tao" if admin_created else "giu nguyen"} tai khoan admin, '
            f'them {created} thu tuc.'
        ))

    def _disable_sample_passwords(self):
        disabled = 0
        for user in User.objects.filter(email__in=SAMPLE_CREDENTIALS):
            if user.check_password(SAMPLE_CREDENTIALS[user.email]):
                user.password = ''
                user.save(update_fields=['password'])
                disabled += 1
        return disabled

    def _ensure_admin(self):
        email = os.getenv('BOOTSTRAP_ADMIN_EMAIL', '').strip().lower()
        password = os.getenv('BOOTSTRAP_ADMIN_PASSWORD', '')
        if not email or not password:
            return False
        if len(password) < ADMIN_PASSWORD_MIN_LENGTH or password in SAMPLE_CREDENTIALS.values():
            raise CommandError(f'BOOTSTRAP_ADMIN_PASSWORD phai co it nhat {ADMIN_PASSWORD_MIN_LENGTH} ky tu.')

        user, created = User.objects.get_or_create(
            email=email,
            defaults={'full_name': 'Quản trị viên', 'role': 'admin', 'account_status': 'active'},
        )
        # Chi dat mat khau lan dau, khong ghi de mat khau admin da doi o cac lan deploy sau
        if not user.password:
            user.set_password(password)
            user.save(update_fields=['password'])
        return created

    def _seed_catalog(self):
        created_count = 0
        for type_id, dept_code, name, desc, sla, levels, fee_required, fee, active in PROCEDURES:
            if type_id not in LIVE_TYPE_IDS:
                continue
            # Thu tuc da co thi giu nguyen de khong ghi de cau hinh da chinh tren he thong
            procedure, created = ProcedureType.objects.get_or_create(
                name=name,
                defaults={
                    'description': desc,
                    'department': Department.objects.get(code=dept_code),
                    'sla_total_days': sla,
                    'approval_levels': levels,
                    'result_type': 'PDF',
                    'is_fee_required': fee_required,
                    'fee_amount': fee if fee_required else 0,
                    'is_active': active,
                },
            )
            if type_id == 3 and not created:
                updated_fields = []
                if procedure.approval_levels != 2:
                    procedure.approval_levels = 2
                    updated_fields.append('approval_levels')
                if not procedure.is_fee_required:
                    procedure.is_fee_required = True
                    updated_fields.append('is_fee_required')
                if not procedure.fee_amount:
                    procedure.fee_amount = fee
                    updated_fields.append('fee_amount')
                if updated_fields:
                    procedure.save(update_fields=updated_fields)
                for _, field_type, field_name, key, data_type, required, placeholder, auto_fill, opts, order in FORM_FIELDS:
                    if field_type == 3:
                        FormField.objects.get_or_create(
                            procedure_type=procedure,
                            field_key=key,
                            defaults={
                                'field_name': field_name,
                                'data_type': data_type,
                                'is_required': required,
                                'placeholder': placeholder,
                                'auto_fill_field': auto_fill,
                                'dropdown_options': opts,
                                'display_order': order,
                            },
                        )
            if type_id == 4:
                FormField.objects.get_or_create(
                    procedure_type=procedure,
                    field_key='gpa',
                    defaults={
                        'field_name': 'Điểm GPA tích lũy',
                        'data_type': 'number',
                        'is_required': False,
                        'placeholder': None,
                        'auto_fill_field': 'academic_ms.gpa',
                        'dropdown_options': None,
                        'display_order': 4,
                    },
                )
                AttachmentConfig.objects.get_or_create(
                    procedure_type=procedure,
                    item_name='Minh chứng lý do bảo lưu',
                    defaults={
                        'is_required': False,
                        'allowed_formats': FORMATS,
                        'max_size_mb': 5,
                        'display_order': 1,
                    },
                )
            if type_id in TUITION_TYPE_IDS and not created:
                self._sync_tuition_procedure(procedure, type_id, dept_code, levels)
            if not created:
                continue
            created_count += 1
            for _, field_type, field_name, key, data_type, required, placeholder, auto_fill, opts, order in FORM_FIELDS:
                if field_type == type_id:
                    FormField.objects.create(
                        procedure_type=procedure, field_name=field_name, field_key=key, data_type=data_type,
                        is_required=required, placeholder=placeholder, auto_fill_field=auto_fill,
                        dropdown_options=opts, display_order=order,
                        required_if={'purpose': 'Tạm hoãn NVQS'} if (field_type == 1 and key in ('ho_khau', 'noi_dk_nvqs')) else None,
                    )
            for _, config_type, item_name, required, order in ATTACHMENT_CONFIGS:
                if config_type == type_id:
                    AttachmentConfig.objects.create(
                        procedure_type=procedure, item_name=item_name, is_required=required,
                        allowed_formats=FORMATS, max_size_mb=5, display_order=order,
                    )
        created_count += self._seed_alumni_catalog()
        return created_count

    def _seed_alumni_catalog(self):
        """
        Nạp danh mục các thủ tục dành cho Cựu sinh viên (academic_status = graduated):
        - Cấp giấy chứng nhận tốt nghiệp
        - Cấp lại bảng điểm
        - Cấp bản sao văn bằng
        """
        pdt = Department.objects.get(code='PDT')
        base_fields = [
            ('Họ tên', 'full_name', 'text', True, None, 'student.full_name', None, 1),
            ('MSSV', 'mssv', 'text', True, None, 'student.mssv', None, 2),
            ('Khóa', 'cohort', 'text', True, None, 'student.cohort', None, 3),
            ('Ngành', 'major', 'text', True, None, 'student.major', None, 4),
            ('Email', 'email', 'text', True, None, 'student.email', None, 5),
        ]
        alumni_specs = [
            (
                'Cấp giấy chứng nhận tốt nghiệp',
                'Cấp giấy chứng nhận đã tốt nghiệp cho cựu sinh viên VJU (phục vụ xin việc, du học, học lên cao học).',
                3,
                base_fields + [
                    ('Mục đích xin cấp', 'purpose', 'dropdown', True, 'Chọn mục đích', None,
                     ['Xin việc', 'Du học', 'Học lên cao học', 'Lưu trữ cá nhân', 'Khác'], 6),
                    ('Hình thức nhận kết quả', 'result_preference', 'radio', True, None, None,
                     ['Bản điện tử', 'Bản cứng', 'Cả hai'], 7),
                    ('Số lượng bản', 'quantity', 'number', True, 'Nhập số bản cần cấp (VD: 1)', None, None, 8),
                ],
                [('Bản sao CCCD / Hộ chiếu', False, 1)],
            ),
            (
                'Cấp lại bảng điểm',
                'Cấp lại bảng điểm toàn khóa cho cựu sinh viên (bản tiếng Việt, tiếng Anh hoặc song ngữ).',
                3,
                base_fields + [
                    ('Ngôn ngữ bảng điểm', 'language', 'dropdown', True, 'Chọn ngôn ngữ', None,
                     ['Tiếng Việt', 'Tiếng Anh', 'Song ngữ'], 6),
                    ('Mục đích xin cấp', 'purpose', 'dropdown', True, 'Chọn mục đích', None,
                     ['Xin việc', 'Du học', 'Học lên cao học', 'Lưu trữ cá nhân', 'Khác'], 7),
                    ('Hình thức nhận kết quả', 'result_preference', 'radio', True, None, None,
                     ['Bản điện tử', 'Bản cứng', 'Cả hai'], 8),
                    ('Số lượng bản', 'quantity', 'number', True, 'Nhập số bản cần cấp (VD: 2)', None, None, 9),
                ],
                [('Bản sao CCCD / Hộ chiếu', False, 1)],
            ),
            (
                'Cấp bản sao văn bằng',
                'Cấp bản sao văn bằng tốt nghiệp từ sổ gốc cho cựu sinh viên VJU.',
                5,
                base_fields + [
                    ('Loại văn bằng', 'diploma_type', 'dropdown', True, 'Chọn loại văn bằng', None,
                     ['Bằng Cử nhân', 'Bằng Kỹ sư', 'Bằng Thạc sĩ'], 6),
                    ('Năm tốt nghiệp', 'graduation_year', 'text', True, 'VD: 2025', None, None, 7),
                    ('Mục đích xin cấp', 'purpose', 'dropdown', True, 'Chọn mục đích', None,
                     ['Xin việc', 'Du học', 'Bổ sung hồ sơ', 'Lưu trữ cá nhân', 'Khác'], 8),
                    ('Hình thức nhận kết quả', 'result_preference', 'radio', True, None, None,
                     ['Bản cứng', 'Cả hai'], 9),
                    ('Số lượng bản sao', 'quantity', 'number', True, 'Nhập số bản sao (VD: 2)', None, None, 10),
                ],
                [('Bản sao CCCD / Hộ chiếu', False, 1)],
            ),
        ]

        created_count = 0
        for name, desc, sla, fields, attachments in alumni_specs:
            procedure = ProcedureType.objects.filter(name=name).order_by('type_id').first()
            created = procedure is None
            if created:
                procedure = ProcedureType.objects.create(
                    name=name,
                    description=desc,
                    department=pdt,
                    sla_total_days=sla,
                    approval_levels=1,
                    result_type='PDF',
                    is_fee_required=False,
                    fee_amount=0,
                    allow_active=False,
                    allow_graduated=True,
                    is_active=True,
                )
                created_count += 1
            else:
                updated_fields = []
                if not procedure.allow_graduated:
                    procedure.allow_graduated = True
                    updated_fields.append('allow_graduated')
                if procedure.allow_active:
                    procedure.allow_active = False
                    updated_fields.append('allow_active')
                if updated_fields:
                    procedure.save(update_fields=updated_fields)

            for field_name, key, data_type, required, placeholder, auto_fill, opts, order in fields:
                if not FormField.objects.filter(procedure_type=procedure, field_key=key).exists():
                    FormField.objects.create(
                        procedure_type=procedure,
                        field_key=key,
                        field_name=field_name,
                        data_type=data_type,
                        is_required=required,
                        placeholder=placeholder,
                        auto_fill_field=auto_fill,
                        dropdown_options=opts,
                        display_order=order,
                    )
            for item_name, required, order in attachments:
                if not AttachmentConfig.objects.filter(procedure_type=procedure, item_name=item_name).exists():
                    AttachmentConfig.objects.create(
                        procedure_type=procedure,
                        item_name=item_name,
                        is_required=required,
                        allowed_formats=FORMATS,
                        max_size_mb=5,
                        display_order=order,
                    )
        return created_count

    def _sync_tuition_procedure(self, procedure, type_id, dept_code, levels):
        """
        Miễn giảm / Hoàn trả học phí đã có trên các môi trường cũ với form chưa đầy đủ:
        cập nhật phòng phụ trách, số cấp duyệt, trường form và mục đính kèm theo cấu hình hiện tại.
        """
        department = Department.objects.get(code=dept_code)
        updated_fields = []
        if procedure.department_id != department.dept_id:
            procedure.department = department
            updated_fields.append('department')
        if procedure.approval_levels != levels:
            procedure.approval_levels = levels
            updated_fields.append('approval_levels')
        if updated_fields:
            procedure.save(update_fields=updated_fields)

        for _, field_type, field_name, key, data_type, required, placeholder, auto_fill, opts, order in FORM_FIELDS:
            if field_type != type_id:
                continue
            FormField.objects.update_or_create(
                procedure_type=procedure,
                field_key=key,
                defaults={
                    'field_name': field_name, 'data_type': data_type, 'is_required': required,
                    'placeholder': placeholder, 'auto_fill_field': auto_fill,
                    'dropdown_options': opts, 'display_order': order,
                },
            )
        for _, config_type, item_name, required, order in ATTACHMENT_CONFIGS:
            if config_type != type_id:
                continue
            AttachmentConfig.objects.get_or_create(
                procedure_type=procedure,
                item_name=item_name,
                defaults={
                    'is_required': required, 'allowed_formats': FORMATS,
                    'max_size_mb': 5, 'display_order': order,
                },
            )
