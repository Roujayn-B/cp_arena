from django.urls import path
from .views import ExternalContestList

urlpatterns = [
    path("contests/", ExternalContestList.as_view()),
]