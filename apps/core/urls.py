from django.urls import path

from . import views

app_name = "core"

urlpatterns = [
    path("", views.home, name="home"),
    path("learn/", views.learn_hub, name="learn"),
    path("learn/topic/<slug:topic_slug>/", views.learn_hub, name="topic_detail"),
    path("lessons/<slug:level_slug>/", views.learn_hub, name="lesson_detail"),
    path("partials/topics/<slug:topic_slug>/", views.topic_questions_partial, name="topic_questions_partial"),
    path("questions/<str:question_id>/", views.question_workspace, name="question_workspace"),
    path("topics/", views.topics_page, name="topics"),
    path("playground/", views.playground_page, name="playground"),
    path("progress/", views.progress_page, name="progress"),
]
