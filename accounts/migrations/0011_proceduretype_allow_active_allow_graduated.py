from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0010_refundpayout"),
    ]

    operations = [
        migrations.AddField(
            model_name="proceduretype",
            name="allow_active",
            field=models.BooleanField(default=True, verbose_name="Hiển thị cho SV đang học"),
        ),
        migrations.AddField(
            model_name="proceduretype",
            name="allow_graduated",
            field=models.BooleanField(default=False, verbose_name="Hiển thị cho Cựu sinh viên"),
        ),
    ]
