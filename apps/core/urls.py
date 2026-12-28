from django.urls import path

from . import views

app_name = "core"

urlpatterns = [
    path("", views.dashboard, name="dashboard"),
    path("lessons/<slug:slug>/", views.lesson_detail, name="lesson_detail"),
]
