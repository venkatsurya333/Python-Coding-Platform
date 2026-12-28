from django.test import TestCase
from django.urls import reverse
from django.utils.html import escape

from .curriculum import LESSONS


class PrototypeViewsTests(TestCase):
    def test_dashboard_loads_first_lesson_by_default(self):
        response = self.client.get(reverse("core:dashboard"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, escape(LESSONS[0].title))
        self.assertContains(response, "Online Python Compiler")
        self.assertContains(response, 'id="topics-menu-toggle"')
        self.assertNotContains(response, "Free Basics")
        self.assertNotContains(response, "Learn Python Basics &amp; Run Code in Your Browser")

    def test_dashboard_accepts_lesson_query_param(self):
        target = LESSONS[5]  # loops
        response = self.client.get(reverse("core:dashboard"), {"lesson": target.slug})
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, escape(target.title))

    def test_dashboard_falls_back_for_unknown_lesson_query_param(self):
        response = self.client.get(reverse("core:dashboard"), {"lesson": "non-existent"})
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, escape(LESSONS[0].title))

    def test_lesson_detail_htmx_returns_partial_only(self):
        target = LESSONS[2]
        response = self.client.get(
            reverse("core:lesson_detail", args=[target.slug]),
            HTTP_HX_REQUEST="true",
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, escape(target.title))
        self.assertNotContains(response, "<!DOCTYPE html>")

    def test_lesson_detail_unknown_slug_returns_404(self):
        response = self.client.get(reverse("core:lesson_detail", args=["missing-slug"]))
        self.assertEqual(response.status_code, 404)
