from django.utils import timezone
from rest_framework import generics, permissions, serializers

from .models import ExternalContest


class ExternalContestSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExternalContest
        fields = ["id", "platform", "name", "url", "start_at", "duration_seconds"]


class ExternalContestList(generics.ListAPIView):
    serializer_class = ExternalContestSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
    filterset_fields = ["platform"]

    def get_queryset(self):
        return ExternalContest.objects.filter(start_at__gte=timezone.now())