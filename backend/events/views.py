import csv
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsEventOwner, IsParticipant, IsVerifiedClub
from .models import Event, Team
from .serializers import EventSerializer, TeamSerializer


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    search_fields = ["title", "location", "club__name"]
    ordering_fields = ["start_at", "fee"]
    filterset_fields = ["club"]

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
        # update / partial_update / destroy / registrations / export
        return [IsVerifiedClub(), IsEventOwner()]

    def perform_create(self, serializer):
        serializer.save(club=self.request.user.club_profile)

    @action(detail=True, methods=["post"])
    def register(self, request, pk=None):
        with transaction.atomic():
            # lock the event row so two teams can't take the last spot simultaneously
            event = Event.objects.select_for_update().get(pk=self.get_object().pk)
            s = TeamSerializer(data=request.data, context={"event": event, "request": request})
            s.is_valid(raise_exception=True)
            s.save(event=event, registered_by=request.user)
        return Response(s.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def registrations(self, request, pk=None):
        teams = self.get_object().teams.prefetch_related("members").order_by("created_at")
        return Response(TeamSerializer(teams, many=True).data)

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
                w.writerow([team.name, team.status, m.first_name, m.last_name,
                            m.codeforces_handle, m.university, m.email, m.phone,
                            "Yes" if m.is_club_member else "No"])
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