from rest_framework import generics, permissions
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.views import TokenObtainPairView

from config.throttling import FailedLogins, request_field
from .serializers import RegisterSerializer, UserSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = "signup"          # rate in settings.py: DEFAULT_THROTTLE_RATES


class LoginView(TokenObtainPairView):
    throttle_scope = "login"           # every attempt, per address: slows down password guessing

    def post(self, request, *args, **kwargs):
        # failed attempts per account, from all addresses together (a botnet or an IPv6 range
        # can't guess one password) and from this address (settings: login_account*)
        failures = FailedLogins(request, request_field(request, "email"), "login_account")
        refusing = failures.refusing()
        if refusing:
            self.throttled(request, refusing.wait())
        try:
            return super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            failures.record()
            raise


class MeView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user