from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import ClubProfile, User


class ClubProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClubProfile
        fields = ["id", "name", "university", "description", "logo",
                  "facebook_url", "instagram_url", "is_verified"]
        read_only_fields = ["is_verified"]


class UserSerializer(serializers.ModelSerializer):
    club_profile = ClubProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "role", "club_profile"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    club_name = serializers.CharField(write_only=True, required=False)
    university = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password", "role", "club_name", "university"]

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["role"] == User.Role.CLUB and not attrs.get("club_name"):
            raise serializers.ValidationError({"club_name": "Required for club accounts."})
        return attrs

    def create(self, data):
        club_name = data.pop("club_name", None)
        university = data.pop("university", "")
        user = User.objects.create_user(**data)
        if user.role == User.Role.CLUB:
            ClubProfile.objects.create(user=user, name=club_name, university=university)
        return user