from django.urls import path
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView
from .views import LoginView, MeView, RegisterView

urlpatterns = [
    path("register/", RegisterView.as_view()),
    path("token/", LoginView.as_view()),
    path("token/refresh/", TokenRefreshView.as_view()),
    # revokes the refresh token sent in the body: {"refresh": "..."}
    path("logout/", TokenBlacklistView.as_view()),
    path("me/", MeView.as_view()),
]