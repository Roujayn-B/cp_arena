from django.utils import timezone
from rest_framework import generics, permissions, serializers

from .models import ExternalContest
from .sync import refresh_if_stale


class ExternalContestSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExternalContest
        fields = ["id", "platform", "name", "url", "start_at", "duration_seconds"]


class ExternalContestList(generics.ListAPIView):
    serializer_class = ExternalContestSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
    filterset_fields = ["platform"]

    def list(self, request, *args, **kwargs):
        refresh_if_stale()
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        return ExternalContest.objects.filter(start_at__gte=timezone.now())