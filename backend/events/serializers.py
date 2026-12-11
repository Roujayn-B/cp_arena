from django.db import transaction
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from rest_framework import serializers
from .codeforces import verify_cf_handles
from .models import Event, Team, TeamMember
from .validators import codeforces_handle, no_control_characters, plain_name, poster_image


class EventSerializer(serializers.ModelSerializer):
    club_name = serializers.CharField(source="club.name", read_only=True)
    teams_count = serializers.IntegerField(read_only=True)
    is_registration_open = serializers.BooleanField(read_only=True)
    share_url = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = ["id", "club", "club_name", "title", "description", "rules",
                  "start_at", "duration_minutes", "registration_deadline", "location",
                  "fee", "fee_details", "max_teams", "poster", "social_post_url",
                  "is_published", "teams_count", "is_registration_open", "share_url",
                  "created_at"]
        read_only_fields = ["club", "created_at"]

    def validate_title(self, value):
        return no_control_characters(value)       # the title goes into email subjects

    def validate_poster(self, value):
        return poster_image(value) if value else value

    def get_share_url(self, obj):
        """Link with a preview (title, date, poster) to put in social media posts."""
        path = reverse("event-share", args=[obj.pk])
        request = self.context.get("request")
        return request.build_absolute_uri(path) if request else path

    def validate(self, attrs):
        start = attrs.get("start_at", getattr(self.instance, "start_at", None))
        deadline = attrs.get("registration_deadline",
                             getattr(self.instance, "registration_deadline", None))
        if "start_at" in attrs and attrs["start_at"] <= timezone.now():
            raise serializers.ValidationError({"start_at": "Must be in the future."})
        if start and deadline and deadline > start:
            raise serializers.ValidationError(
                {"registration_deadline": "Must be before the contest starts."})
        return attrs


class TeamMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamMember
        fields = ["id", "first_name", "last_name", "codeforces_handle",
                  "university", "email", "phone", "is_club_member"]

    # names are copied into emails sent to every member: no links, no line breaks
    def validate_first_name(self, value):
        return plain_name(value)

    def validate_last_name(self, value):
        return plain_name(value)

    def validate_university(self, value):
        return plain_name(value)

    def validate_codeforces_handle(self, value):
        return codeforces_handle(value)


class TeamSerializer(serializers.ModelSerializer):
    members = TeamMemberSerializer(many=True)
    event_title = serializers.CharField(source="event.title", read_only=True)
    # "every member agreed to share these details with the organising club"
    consent = serializers.BooleanField(write_only=True)

    class Meta:
        model = Team
        fields = ["id", "event", "event_title", "name", "size", "status",
                  "members", "consent", "consent_at", "created_at"]
        read_only_fields = ["event", "status", "consent_at", "created_at"]

    def validate_name(self, value):
        return plain_name(value)

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError(
                "Every member must agree to share these details with the organising club.")
        return value

    def validate(self, attrs):
        event = self.context["event"]
        members = attrs["members"]

        if len(members) != attrs["size"]:
            raise serializers.ValidationError("Number of members must equal team size.")
        if not event.is_registration_open:
            raise serializers.ValidationError("Registration is closed for this event.")

        active = event.teams.exclude(status=Team.Status.CANCELLED)
        # one active team per account and event: nobody can fill an event with fake teams
        if active.filter(registered_by=self.context["request"].user).exists():
            raise serializers.ValidationError(
                "You already registered a team for this event. Cancel it on My registrations "
                "to register a different one.")
        if event.max_teams and active.count() >= event.max_teams:
            raise serializers.ValidationError("This event is full.")
        if active.filter(name__iexact=attrs["name"]).exists():
            raise serializers.ValidationError({"name": "Team name already taken."})

        handles = [m["codeforces_handle"].strip() for m in members]
        if len({h.lower() for h in handles}) != len(handles):
            raise serializers.ValidationError("Duplicate Codeforces handle inside the team.")

        q = Q()
        for h in handles:
            q |= Q(codeforces_handle__iexact=h)
        taken = TeamMember.objects.filter(team__event=event).exclude(
            team__status=Team.Status.CANCELLED).filter(q)
        if taken.exists():
            raise serializers.ValidationError(
                f"Already registered in this event: {taken.first().codeforces_handle}")

        if not self.context.get("handles_verified"):      # checked online once, before the lock
            ok, msg = verify_cf_handles(handles)
            if not ok:
                raise serializers.ValidationError({"members": msg})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        members = validated_data.pop("members")
        validated_data.pop("consent")
        team = Team.objects.create(**validated_data, consent_at=timezone.now())
        TeamMember.objects.bulk_create([TeamMember(team=team, **m) for m in members])
        return team


class TeamStatusSerializer(serializers.Serializer):
    """A club changes the status of a team registered for its event."""
    status = serializers.ChoiceField(choices=Team.Status.choices)

    def validate_status(self, value):
        team = self.context["team"]
        if team.status == Team.Status.CANCELLED and value != Team.Status.CANCELLED:
            # its name or a member's handle may have been taken since
            raise serializers.ValidationError(
                "A cancelled team can't be restored. The team can register again.")
        return value
