from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        CLUB = "CLUB", "Club"
        PARTICIPANT = "PARTICIPANT", "Participant"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices)

    USERNAME_FIELD = "email"          # log in with email
    REQUIRED_FIELDS = ["username"]

    @property
    def is_club(self):
        return self.role == self.Role.CLUB


class ClubProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="club_profile")
    name = models.CharField(max_length=150)
    university = models.CharField(max_length=150, blank=True)
    description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="club_logos/", blank=True, null=True)
    facebook_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    is_verified = models.BooleanField(default=False)   # admin approves real clubs

    def __str__(self):
        return self.name
