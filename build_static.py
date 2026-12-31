"""Export the PyPath Django site into a pure static bundle for Cloudflare Pages.

Usage:
    .venv\\Scripts\\python.exe build_static.py

Outputs:
    dist/                Ready to drag-and-drop into Cloudflare Pages (or Wrangler).
    pypath-static.zip    Same files zipped at archive root for direct zip upload.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import zipfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DIST_DIR = BASE_DIR / "dist"
ZIP_PATH = BASE_DIR / "pypath-static.zip"

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from django.template.loader import render_to_string  # noqa: E402

from apps.core.curriculum import (  # noqa: E402
    LESSONS,
    QUESTIONS_BY_ID,
    TOPICS_BY_SLUG,
    get_question_context,
    get_shared_page_context,
    get_topic_context,
)

STATIC_REWRITES = (
    # Serve HTMX topic question list partials from static HTML files
    (
        re.compile(r'hx-get="/partials/topics/([a-z0-9-]+)/"'),
        r'hx-get="/partials/topics/\1.html"',
    ),
    # Rewrite legacy ?lesson=<slug> links if any appear
    (
        re.compile(r'(href|hx-push-url)="/\?lesson=([a-z0-9-]+)"'),
        r'\1="/lessons/\2/"',
    ),
)

QUERY_REDIRECT_SCRIPT = """
<script>
    (function () {
        const params = new URLSearchParams(window.location.search);
        const slug = params.get("lesson");
        const validSlugs = %SLUGS%;
        if (slug && validSlugs.includes(slug)) {
            window.location.replace("/lessons/" + slug + "/");
        }
    })();
</script>
"""

CLOUDFLARE_HEADERS = """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/static/*
  Cache-Control: public, max-age=3600

/partials/*
  Cache-Control: public, max-age=300
"""


def rewrite_links(html: str) -> str:
    for pattern, replacement in STATIC_REWRITES:
        html = pattern.sub(replacement, html)
    return html


def build() -> None:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Copy static assets (css, js, worker, etc.)
    shutil.copytree(BASE_DIR / "static", DIST_DIR / "static")

    # 2. Render Home page (index.html) with legacy ?lesson=<slug> redirect
    valid_slugs_json = json.dumps([lvl.slug for lvl in LESSONS])
    redirect_snippet = QUERY_REDIRECT_SCRIPT.replace("%SLUGS%", valid_slugs_json)

    home_html = rewrite_links(
        render_to_string("core/home.html", get_shared_page_context("home"))
    )
    home_html = home_html.replace("</body>", f"{redirect_snippet}\n</body>", 1)
    (DIST_DIR / "index.html").write_text(home_html, encoding="utf-8")

    # 3. Render Learn Hub (/learn/)
    learn_html = rewrite_links(render_to_string("core/learn.html", get_topic_context()))
    learn_dir = DIST_DIR / "learn"
    learn_dir.mkdir(parents=True, exist_ok=True)
    (learn_dir / "index.html").write_text(learn_html, encoding="utf-8")

    generated_pages = [home_html, learn_html]

    # 4. Render Level landing pages (/lessons/<level_slug>/)
    for lvl in LESSONS:
        lvl_html = rewrite_links(
            render_to_string("core/learn.html", get_topic_context(level_slug=lvl.slug))
        )
        lvl_dir = DIST_DIR / "lessons" / lvl.slug
        lvl_dir.mkdir(parents=True, exist_ok=True)
        (lvl_dir / "index.html").write_text(lvl_html, encoding="utf-8")
        generated_pages.append(lvl_html)

    # 5. Render all 56 Topic pages (/learn/topic/<topic_slug>/) + HTMX partials (/partials/topics/<topic_slug>.html)
    partials_dir = DIST_DIR / "partials" / "topics"
    partials_dir.mkdir(parents=True, exist_ok=True)

    for topic_slug in TOPICS_BY_SLUG:
        ctx = get_topic_context(topic_slug=topic_slug)
        full_topic_html = rewrite_links(render_to_string("core/learn.html", ctx))
        t_dir = DIST_DIR / "learn" / "topic" / topic_slug
        t_dir.mkdir(parents=True, exist_ok=True)
        (t_dir / "index.html").write_text(full_topic_html, encoding="utf-8")

        partial_html = rewrite_links(
            render_to_string("core/partials/topic_questions.html", ctx)
        )
        (partials_dir / f"{topic_slug}.html").write_text(partial_html, encoding="utf-8")

    # 6. Render all 168 Question Workspaces (/questions/<question_id>/)
    sample_q_html = ""
    for q_id in QUESTIONS_BY_ID:
        q_html = rewrite_links(
            render_to_string("core/question_workspace.html", get_question_context(q_id))
        )
        q_dir = DIST_DIR / "questions" / q_id
        q_dir.mkdir(parents=True, exist_ok=True)
        (q_dir / "index.html").write_text(q_html, encoding="utf-8")
        if not sample_q_html:
            sample_q_html = q_html

    # 7. Render secondary multi-page routes (Topics overview, Playground, Progress)
    for route_name, template_name in (
        ("topics", "core/topics.html"),
        ("playground", "core/playground.html"),
        ("progress", "core/progress.html"),
    ):
        page_html = rewrite_links(
            render_to_string(template_name, get_shared_page_context(route_name))
        )
        page_dir = DIST_DIR / route_name
        page_dir.mkdir(parents=True, exist_ok=True)
        (page_dir / "index.html").write_text(page_html, encoding="utf-8")
        generated_pages.append(page_html)

    # 8. Add Cloudflare Pages headers file
    (DIST_DIR / "_headers").write_text(CLOUDFLARE_HEADERS, encoding="utf-8")

    # 9. Sanity-check generated links and required assets
    assert "/static/js/pyodide-worker.js" in sample_q_html, "Missing worker URL"
    assert "/static/js/compiler.js" in sample_q_html, "Missing compiler URL"
    for html_doc in generated_pages + [sample_q_html]:
        assert not re.search(r'hx-get="/partials/topics/[a-z0-9-]+/"', html_doc), "Unrewritten hx-get topic link found"
        assert '="/?lesson=' not in html_doc, "Unrewritten ?lesson= link found"

    # 10. Create zip archive with dist/ contents at the root for direct upload
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in sorted(DIST_DIR.rglob("*")):
            if file_path.is_file():
                arcname = file_path.relative_to(DIST_DIR).as_posix()
                zf.write(file_path, arcname)

    total_files = sum(1 for p in DIST_DIR.rglob("*") if p.is_file())
    zip_kb = ZIP_PATH.stat().st_size / 1024
    print(f"Built {total_files} static files in {DIST_DIR}")
    print(f"Created {ZIP_PATH} ({zip_kb:.1f} KB)")


if __name__ == "__main__":
    build()
