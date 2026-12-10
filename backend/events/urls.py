from rest_framework.routers import DefaultRouter
from .views import EventViewSet, MyTeamsViewSet

router = DefaultRouter()
router.register("events", EventViewSet, basename="event")
router.register("my-registrations", MyTeamsViewSet, basename="my-registrations")
urlpatterns = router.urls