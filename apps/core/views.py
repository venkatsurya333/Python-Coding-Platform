from django.http import Http404
from django.shortcuts import redirect, render

from .curriculum import (
    LESSONS,
    LESSONS_BY_SLUG,
    TOPICS_BY_SLUG,
    get_question_context,
    get_shared_page_context,
    get_topic_context,
)


def home(request):
    """Render the student Home introduction page."""
    lesson_slug = request.GET.get("lesson")
    if lesson_slug and lesson_slug in LESSONS_BY_SLUG:
        return redirect("core:lesson_detail", level_slug=lesson_slug)

    context = get_shared_page_context("home")
    return render(request, "core/home.html", context)


def learn_hub(request, level_slug=None, topic_slug=None):
    """Render the sketch-aligned Level Accordions -> Topics -> Dynamic Question List hub."""
    q_topic = request.GET.get("topic") or topic_slug
    q_level = request.GET.get("level") or level_slug

    if q_topic and q_topic not in TOPICS_BY_SLUG:
        raise Http404("Topic not found")
    if q_level and q_level not in LESSONS_BY_SLUG:
        raise Http404("Level not found")

    context = get_topic_context(topic_slug=q_topic, level_slug=q_level)
    return render(request, "core/learn.html", context)


def topic_questions_partial(request, topic_slug):
    """HTMX partial endpoint: refreshes the right panel with questions for the chosen topic."""
    if topic_slug not in TOPICS_BY_SLUG:
        raise Http404("Topic not found")
    context = get_topic_context(topic_slug=topic_slug)
    return render(request, "core/partials/topic_questions.html", context)


def question_workspace(request, question_id):
    """Render the 3-pane coding workspace (Question Context + Code + Slide-up Terminal)."""
    context = get_question_context(question_id)
    if not context:
        raise Http404("Question not found")
    return render(request, "core/question_workspace.html", context)


def topics_page(request):
    """Render the searchable/filterable 8-Level & 56-Topic directory."""
    context = get_shared_page_context("topics")
    return render(request, "core/topics.html", context)


def playground_page(request):
    """Render the full-width Python Playground with starter presets and output graphs."""
    context = get_shared_page_context("playground")
    return render(request, "core/playground.html", context)


def progress_page(request):
    """Render Student Progress, 8 Level Batches, Course Completion, and Analytics Graphs."""
    context = get_shared_page_context("progress")
    return render(request, "core/progress.html", context)
