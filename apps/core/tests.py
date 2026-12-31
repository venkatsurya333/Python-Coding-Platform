import builtins
import io
import os
import sys
import tempfile

from django.test import TestCase
from django.urls import reverse
from django.utils.html import escape

from .curriculum import LESSONS, QUESTIONS_BY_ID, TOPICS_BY_SLUG


class SketchCurriculumAndViewsTests(TestCase):
    def test_home_intro_page_renders_course_overview_and_8_levels(self):
        response = self.client.get(reverse("core:home"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Basics You Need to Know")
        self.assertContains(response, "What You Will Learn")
        self.assertContains(response, "Earn All 8 Level Batches")
        self.assertEqual(len(LESSONS), 8)
        self.assertEqual(len(TOPICS_BY_SLUG), 56)
        self.assertEqual(len(QUESTIONS_BY_ID), 168)
        for lvl in LESSONS:
            self.assertContains(response, escape(lvl.short_title))
        self.assertNotContains(response, "Free Basics")
        self.assertNotContains(response, "Learn Python Basics &amp; Run Code in Your Browser")

    def test_home_legacy_lesson_query_redirects_to_level(self):
        target = LESSONS[2]  # Level 3: Strings
        response = self.client.get(reverse("core:home"), {"lesson": target.slug})
        self.assertRedirects(response, reverse("core:lesson_detail", args=[target.slug]))

    def test_learn_hub_renders_level_dropdowns_and_topic_question_list(self):
        response = self.client.get(reverse("core:learn"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Select a Level &amp; Topic to Practice")
        self.assertContains(response, 'id="topic-questions-panel"')
        self.assertContains(response, "List of Questions in This Topic")
        for lvl in LESSONS:
            self.assertContains(response, f'data-level-accordion="{lvl.slug}"')

    def test_all_56_topic_htmx_partials_refresh_question_list(self):
        for slug, (lvl, topic) in TOPICS_BY_SLUG.items():
            response = self.client.get(
                reverse("core:topic_questions_partial", args=[slug]),
                HTTP_HX_REQUEST="true",
            )
            self.assertEqual(response.status_code, 200)
            self.assertContains(response, escape(topic.title))
            self.assertContains(response, f'data-slug="{lvl.slug}"')
            self.assertNotContains(response, "<!DOCTYPE html>")
            for q in topic.questions:
                self.assertContains(response, f'data-topic-question-card="{q.id}"')

    def test_question_workspace_renders_context_run_submit_and_slide_terminal(self):
        sample_q_id = "l1-t6-q2"  # Age Calculator
        response = self.client.get(reverse("core:question_workspace", args=[sample_q_id]))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Age Calculator")
        self.assertContains(response, 'id="btn-run-code"')
        self.assertContains(response, 'id="btn-submit-code"')
        self.assertContains(response, 'id="compiler-terminal-drawer"')
        self.assertContains(response, 'id="test-cases-list"')
        self.assertContains(response, 'id="question-payload-data"')

    def test_unknown_topic_or_question_returns_404(self):
        self.assertEqual(self.client.get(reverse("core:topic_detail", args=["missing"])).status_code, 404)
        self.assertEqual(self.client.get(reverse("core:topic_questions_partial", args=["missing"])).status_code, 404)
        self.assertEqual(self.client.get(reverse("core:question_workspace", args=["missing"])).status_code, 404)

    def test_topics_playground_and_progress_pages_render(self):
        topics_resp = self.client.get(reverse("core:topics"))
        self.assertEqual(topics_resp.status_code, 200)
        self.assertContains(topics_resp, "Choose Your Python Level &amp; Topics")

        playground_resp = self.client.get(reverse("core:playground"))
        self.assertEqual(playground_resp.status_code, 200)
        self.assertContains(playground_resp, "Online Python Compiler")
        self.assertContains(playground_resp, 'id="compiler-terminal-drawer"')

        progress_resp = self.client.get(reverse("core:progress"))
        self.assertEqual(progress_resp.status_code, 200)
        self.assertContains(progress_resp, 'id="level-badges-grid"')
        self.assertContains(progress_resp, 'id="analytics-curriculum-chart"')
        self.assertContains(progress_resp, 'id="progress-badges-grid"')

    def test_all_56_topic_examples_and_all_168_solutions_pass_504_test_cases(self):
        orig_cwd = os.getcwd()
        with tempfile.TemporaryDirectory() as tmpdir:
            os.chdir(tmpdir)
            try:
                for lvl in LESSONS:
                    for topic in lvl.topics:
                        # Run topic example code (provide safe default input if example uses input())
                        ex_buf = io.StringIO()
                        old_out, old_in = sys.stdout, builtins.input
                        sys.stdout = ex_buf
                        builtins.input = lambda _prompt="": "Student"
                        try:
                            exec(compile(topic.example_code, f"<ex-{topic.slug}>", "exec"), {"__name__": "__main__"})
                        finally:
                            sys.stdout = old_out
                            builtins.input = old_in

                        # Run and verify every question's Run check + all 3 Test Cases
                        for q in topic.questions:
                            self.assertGreaterEqual(len(q.test_cases), 3)

                            def exec_solution(stdin_text):
                                lines = stdin_text.splitlines() if stdin_text else []
                                idx = 0
                                pure_buf = io.StringIO()

                                def fake_input(_prompt="", _lines=lines):
                                    nonlocal idx
                                    val = _lines[idx]
                                    idx += 1
                                    return val

                                o_out, o_in = sys.stdout, builtins.input
                                sys.stdout = pure_buf
                                builtins.input = fake_input
                                ns = {"__name__": "__main__"}
                                try:
                                    exec(compile(q.solution_code, f"<{q.id}>", "exec"), ns)
                                    return pure_buf.getvalue(), ns
                                finally:
                                    sys.stdout = o_out
                                    builtins.input = o_in

                            out, ns = exec_solution(q.sample_stdin)
                            ns["_stdout"] = out
                            ns["_source"] = q.solution_code
                            exec(compile(q.run_check_code, f"<run-{q.id}>", "exec"), ns)

                            for tc_i, tc in enumerate(q.test_cases):
                                tc_out, tc_ns = exec_solution(tc.stdin)
                                tc_ns["_stdout"] = tc_out
                                tc_ns["_source"] = q.solution_code
                                exec(compile(tc.check_code, f"<{q.id}-tc{tc_i}>", "exec"), tc_ns)
            finally:
                os.chdir(orig_cwd)
