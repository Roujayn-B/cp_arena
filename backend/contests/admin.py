from django.contrib import admin
from .models import ExternalContest


@admin.register(ExternalContest)
class ExternalContestAdmin(admin.ModelAdmin):
    list_display = ["name", "platform", "start_at", "duration_seconds", "updated_at"]
    list_filter = ["platform"]
    search_fields = ["name"]