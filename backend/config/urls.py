from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    # path("api/", include("events.urls")),     # uncomment in Phase 3
    # path("api/", include("contests.urls")),   # uncomment in Phase 4
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)