import csv
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from accounts.permissions import IsEventOwner, IsParticipant, IsVerifiedClub
from config.throttling import RecordedAttempts
from .emails import send_registration_emails, send_status_email
from .models import Event, Team
from .serializers import EventSerializer, TeamSerializer, TeamStatusSerializer


def csv_cell(value):
    """Spreadsheet apps run cells starting with = + - @ as formulas (e.g. a team named
    =HYPERLINK(...) could leak other teams' data). A leading ' makes them plain text."""
    text = str(value)
    return "'" + text if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    search_fields = ["title", "location", "club__name"]
    ordering_fields = ["start_at", "fee"]
    filterset_fields = ["club"]
    throttle_scope = None      # no rate limit, except on actions that set one (register)

    def get_queryset(self):
        user = self.request.user
        qs = Event.objects.select_related("club").annotate(
            teams_count=Count("teams", filter=~Q(teams__status=Team.Status.CANCELLED))
        ).order_by("start_at")
        visible = Q(is_published=True)
        if user.is_authenticated and user.role == "CLUB":
            visible |= Q(club__user=user)          # owners see their drafts
        qs = qs.filter(visible)

        params = self.request.query_params
        if params.get("mine") == "1" and user.is_authenticated:
            qs = qs.filter(club__user=user)
        if params.get("upcoming") == "1":
            qs = qs.filter(start_at__gte=timezone.now())
        elif params.get("past") == "1":
            qs = qs.filter(start_at__lt=timezone.now()).order_by("-start_at")   # most recent first
        return qs

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action == "create":
            return [IsVerifiedClub()]
        if self.action == "register":
            return [IsParticipant()]
        # update / partial_update / destroy / registrations / export / team_status
        return [IsVerifiedClub(), IsEventOwner()]

    def perform_create(self, serializer):
        serializer.save(club=self.request.user.club_profile)

    # Rate limits (settings.py): "team_register_attempts" counts every attempt (throttle_scope),
    # "team_register" only successful registrations, so fixing typos doesn't use up the day.
    @action(detail=True, methods=["post"], throttle_scope="team_register_attempts")
    def register(self, request, pk=None):
        quota = RecordedAttempts("team_register", str(request.user.pk))
        if not quota.allow_request():
            self.throttled(request, quota.wait())
        event = self.get_object()
        # 1) Every check, including the Codeforces lookup (online, can take seconds), BEFORE
        #    the transaction: holding the database lock during it froze the whole site.
        TeamSerializer(data=request.data, context={"event": event, "request": request}).is_valid(
            raise_exception=True)
        try:
            with transaction.atomic():
                # 2) Lock the event, then redo the quick database checks (full, name or handle
                #    taken, one team per account): something may have changed in the meantime.
                event = Event.objects.select_for_update().get(pk=event.pk)
                s = TeamSerializer(data=request.data, context={"event": event, "request": request,
                                                               "handles_verified": True})
                s.is_valid(raise_exception=True)
                team = s.save(event=event, registered_by=request.user)
                # only once the team is really saved
                transaction.on_commit(lambda: send_registration_emails(team))
        except IntegrityError:
            # another team took the same name at the same moment (database constraint)
            raise ValidationError({"name": ["Team name already taken."]}) from None
        quota.record()
        return Response(s.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def registrations(self, request, pk=None):
        teams = self.get_object().teams.prefetch_related("members").order_by("created_at")
        return Response(TeamSerializer(teams, many=True).data)

    @action(detail=True, methods=["post"], url_path=r"registrations/(?P<team_id>[0-9]+)/status")
    def team_status(self, request, pk=None, team_id=None):
        """The owning club confirms a team, puts it back to pending or cancels it."""
        team = get_object_or_404(self.get_object().teams, pk=team_id)
        s = TeamStatusSerializer(data=request.data, context={"team": team})
        s.is_valid(raise_exception=True)
        if s.validated_data["status"] != team.status:
            team.status = s.validated_data["status"]
            team.save(update_fields=["status"])
            transaction.on_commit(lambda: send_status_email(team))
        team = Team.objects.prefetch_related("members").select_related("event").get(pk=team.pk)
        return Response(TeamSerializer(team).data)

    @action(detail=True, methods=["get"], url_path="registrations/export")
    def export(self, request, pk=None):
        event = self.get_object()
        resp = HttpResponse(content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="event-{event.pk}-teams.csv"'
        resp.write("\ufeff")   # BOM so Excel shows accented names correctly
        w = csv.writer(resp)
        w.writerow(["Team", "Status", "First name", "Last name", "CF handle",
                    "University", "Email", "Phone", "Club member"])
        for team in event.teams.prefetch_related("members"):
            for m in team.members.all():
                w.writerow([csv_cell(v) for v in (
                    team.name, team.status, m.first_name, m.last_name,
                    m.codeforces_handle, m.university, m.email, m.phone,
                    "Yes" if m.is_club_member else "No")])
        return resp


class MyTeamsViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                     viewsets.GenericViewSet):
    serializer_class = TeamSerializer
    permission_classes = [IsParticipant]

    def get_queryset(self):
        return (Team.objects.filter(registered_by=self.request.user)
                .select_related("event").prefetch_related("members").order_by("-created_at"))

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        team = self.get_object()
        team.status = Team.Status.CANCELLED
        team.save(update_fields=["status"])
        return Response({"status": team.status})