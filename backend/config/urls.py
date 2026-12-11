from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from config.security import admin_login
from events.share import share_event

urlpatterns = [
    # admin login with a rate limit (must come before admin.site.urls)
    path("admin/login/", admin_login, name="admin-login"),
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("events.urls")),
    path("api/", include("contests.urls")),
    # link-preview page to paste into Facebook / Instagram posts (Phase 7)
    path("share/events/<int:pk>/", share_event, name="event-share"),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
