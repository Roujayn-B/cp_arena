from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import ClubProfile, User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ["email", "username", "role", "is_staff"]
    ordering = ["email"]
    # add "role" to the edit page and to the "add user" page
    fieldsets = UserAdmin.fieldsets + (("Role", {"fields": ("role",)}),)
    add_fieldsets = UserAdmin.add_fieldsets + ((None, {"fields": ("email", "role")}),)


@admin.register(ClubProfile)
class ClubProfileAdmin(admin.ModelAdmin):
    list_display = ["name", "university", "is_verified"]
    list_editable = ["is_verified"]   # tick the checkbox to verify a club from the list