from django.contrib import admin
from .models import Event, Team, TeamMember

class TeamMemberInline(admin.TabularInline):
    model = TeamMember
    extra = 0

@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ["name", "event", "size", "status"]
    list_filter = ["event", "status"]
    inlines = [TeamMemberInline]

admin.site.register(Event)