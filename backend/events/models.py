from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone
from accounts.models import ClubProfile


class Event(models.Model):
    club = models.ForeignKey(ClubProfile, on_delete=models.CASCADE, related_name="events")
    title = models.CharField(max_length=200)
    description = models.TextField()
    rules = models.TextField(blank=True)
    start_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField(default=180)
    registration_deadline = models.DateTimeField()
    location = models.CharField(max_length=255)
    fee = models.DecimalField(max_digits=8, decimal_places=2, default=0,
                              validators=[MinValueValidator(0)])
    fee_details = models.CharField(max_length=255, blank=True,
                                   help_text="e.g. 'per team, free for club members'")
    max_teams = models.PositiveIntegerField(null=True, blank=True,
                                            validators=[MinValueValidator(1)])
    poster = models.ImageField(upload_to="posters/", blank=True, null=True)
    social_post_url = models.URLField(blank=True, help_text="Link to the FB/IG post")
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_at"]

    @property
    def is_registration_open(self):
        return self.is_published and timezone.now() < self.registration_deadline

    def __str__(self):
        return self.title


class Team(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"     # e.g. after fee paid
        CANCELLED = "CANCELLED", "Cancelled"

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="teams")
    registered_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                      related_name="teams")
    name = models.CharField(max_length=100)
    size = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(3)])
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    # when the person registering confirmed that every member agreed to share their
    # details with the organising club (empty for teams registered before Phase 8)
    consent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            # team names are unique per event (ignoring case), cancelled teams excepted
            models.UniqueConstraint(Lower("name"), "event",
                                    condition=~models.Q(status="CANCELLED"),
                                    name="unique_active_team_name_per_event"),
        ]

    def __str__(self):
        return f"{self.name} @ {self.event}"


phone_validator = RegexValidator(r"^\+?[0-9 ]{8,15}$", "Enter a valid phone number.")


class TeamMember(models.Model):
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="members")
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    codeforces_handle = models.CharField(max_length=24)
    university = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=20, validators=[phone_validator])
    is_club_member = models.BooleanField(default=False)