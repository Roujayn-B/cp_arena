from rest_framework.permissions import BasePermission


class IsVerifiedClub(BasePermission):
    message = "Only verified club accounts can do this."

    def has_permission(self, request, view):
        u = request.user
        return (u.is_authenticated and u.role == "CLUB"
                and hasattr(u, "club_profile") and u.club_profile.is_verified)


class IsParticipant(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == "PARTICIPANT"


class IsEventOwner(BasePermission):
    def has_object_permission(self, request, view, obj):
        return obj.club.user_id == request.user.id