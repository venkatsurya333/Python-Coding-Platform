from django.http import Http404
from django.shortcuts import render

from .curriculum import LESSONS, get_lesson_context


def dashboard(request):
    """Render the single-interface Python basics + browser compiler workspace."""
    slug = request.GET.get("lesson") or LESSONS[0].slug
    context = get_lesson_context(slug)
    if not context:
        context = get_lesson_context(LESSONS[0].slug)
    return render(request, "core/dashboard.html", context)


def lesson_detail(request, slug):
    """Render a lesson partial for HTMX swaps (or full workspace on direct visit)."""
    context = get_lesson_context(slug)
    if not context:
        raise Http404("Lesson not found")

    if request.headers.get("HX-Request") == "true":
        return render(request, "core/partials/lesson_panel.html", context)
    return render(request, "core/dashboard.html", context)
