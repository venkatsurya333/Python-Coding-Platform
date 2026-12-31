"""8-Level Python Curriculum Aggregator (56 Topics, 168 Questions, 504 Test Cases)."""

from .curriculum_types import Level, PracticeQuestion, TestCase, Topic
from .levels.level1 import LEVEL_1
from .levels.level2 import LEVEL_2
from .levels.level3 import LEVEL_3
from .levels.level4 import LEVEL_4
from .levels.level5 import LEVEL_5
from .levels.level6 import LEVEL_6
from .levels.level7 import LEVEL_7
from .levels.level8 import LEVEL_8

LESSONS: tuple[Level, ...] = (
    LEVEL_1,
    LEVEL_2,
    LEVEL_3,
    LEVEL_4,
    LEVEL_5,
    LEVEL_6,
    LEVEL_7,
    LEVEL_8,
)

LESSONS_BY_SLUG: dict[str, Level] = {lvl.slug: lvl for lvl in LESSONS}

TOPICS_BY_SLUG: dict[str, tuple[Level, Topic]] = {}
QUESTIONS_BY_ID: dict[str, tuple[Level, Topic, int, PracticeQuestion]] = {}

for _lvl in LESSONS:
    for _topic in _lvl.topics:
        TOPICS_BY_SLUG[_topic.slug] = (_lvl, _topic)
        for _q_idx, _q in enumerate(_topic.questions):
            QUESTIONS_BY_ID[_q.id] = (_lvl, _topic, _q_idx, _q)

PLAYGROUND_PRESETS: tuple[dict, ...] = (
    {
        "slug": "growth-plot",
        "title": "Square & Cube Explorer",
        "category": "Loops & Graphs",
        "description": "Generate values in a loop and inspect them immediately in the Output Graph tab.",
        "stdin": "",
        "code": (
            "# Try editing the range or formula, then click Run!\n"
            "for x in range(1, 9):\n"
            "    squared = x ** 2\n"
            '    print(f"x={x}: {squared}")\n'
        ),
    },
    {
        "slug": "tip-splitter",
        "title": "Bill & Tip Splitter",
        "category": "Input & Math",
        "description": "Practice input(), float conversion, and clean f-string currency formatting.",
        "stdin": "48.50\n15\n3",
        "code": (
            'bill = float(input("Total bill ($): "))\n'
            'tip_pct = float(input("Tip %: "))\n'
            'friends = int(input("Number of people: "))\n'
            "\n"
            "total = bill * (1 + tip_pct / 100)\n"
            "each = total / friends\n"
            'print(f"Total with tip: ${total:.2f}")\n'
            'print(f"Each person pays: ${each:.2f}")\n'
        ),
    },
    {
        "slug": "grade-summary",
        "title": "Class Score Analyzer",
        "category": "Functions & Lists",
        "description": "Bundle reusable logic in a function and plot each student's score.",
        "stdin": "",
        "code": (
            "def average(nums):\n"
            "    return sum(nums) / len(nums)\n"
            "\n"
            "scores = {\n"
            '    "Maya": 92,\n'
            '    "Aarav": 85,\n'
            '    "Riya": 89,\n'
            '    "Leo": 78,\n'
            "}\n"
            "\n"
            "for name, pts in scores.items():\n"
            '    print(f"{name}: {pts}")\n'
            "\n"
            'print(f"Class Avg: {average(list(scores.values())):.1f}")\n'
        ),
    },
    {
        "slug": "dsa-binary-search",
        "title": "Binary Search Step Counter",
        "category": "DSA & Complexity",
        "description": "Compare how quickly binary search locates values in sorted data.",
        "stdin": "",
        "code": (
            "def binary_search(nums, target):\n"
            "    lo, hi, steps = 0, len(nums) - 1, 0\n"
            "    while lo <= hi:\n"
            "        steps += 1\n"
            "        mid = (lo + hi) // 2\n"
            '        print(f"Step {steps}: mid={nums[mid]}")\n'
            "        if nums[mid] == target:\n"
            "            return mid\n"
            "        lo, hi = (mid + 1, hi) if nums[mid] < target else (lo, mid - 1)\n"
            "    return -1\n"
            "\n"
            "data = list(range(10, 170, 10))\n"
            'print("Index found:", binary_search(data, 130))\n'
        ),
    },
    {
        "slug": "blank-canvas",
        "title": "Blank Canvas",
        "category": "Free Code",
        "description": "Start from a clean slate and experiment with any Python syntax.",
        "stdin": "",
        "code": (
            '# Blank Python Sandbox\n'
            'name = "Student"\n'
            'print(f"Hello, {name}! Ready to code.")\n'
        ),
    },
)


def _track_key(level_num: int) -> tuple[str, str]:
    if level_num <= 2:
        return "foundations", "Beginner Track"
    if level_num <= 5:
        return "core", "Core Python"
    return "mastery", "Intermediate to DSA"


def build_curriculum_meta() -> list[dict]:
    """Return serializable metadata for all 8 levels, their topics, and question IDs."""
    items = []
    for lvl in LESSONS:
        track, track_label = _track_key(lvl.number)
        topics_meta = [
            {
                "slug": t.slug,
                "title": t.title,
                "summary": t.summary,
                "question_ids": [q.id for q in t.questions],
                "question_count": len(t.questions),
            }
            for t in lvl.topics
        ]
        all_q_ids = [q.id for t in lvl.topics for q in t.questions]
        items.append(
            {
                "number": lvl.number,
                "slug": lvl.slug,
                "title": lvl.title,
                "short_title": lvl.short_title,
                "level_label": lvl.level_label,
                "badge_name": lvl.badge_name,
                "badge_tagline": lvl.badge_tagline,
                "summary": lvl.summary,
                "minutes": lvl.minutes,
                "track": track,
                "track_label": track_label,
                "topics": topics_meta,
                "topic_count": len(lvl.topics),
                "question_count": len(all_q_ids),
                "question_ids": all_q_ids,
            }
        )
    return items


def serialize_question(q: PracticeQuestion) -> dict:
    return {
        "id": q.id,
        "title": q.title,
        "difficulty": q.difficulty,
        "prompt": q.prompt,
        "starter_code": q.starter_code,
        "sample_stdin": q.sample_stdin,
        "required_output": q.required_output,
        "run_check_code": q.run_check_code,
        "hint": q.hint,
        "solution_code": q.solution_code,
        "test_cases": [
            {
                "label": tc.label,
                "stdin": tc.stdin,
                "expected_output": tc.expected_output,
                "check_code": tc.check_code,
            }
            for tc in q.test_cases
        ],
    }


def get_topic_context(topic_slug: str | None = None, level_slug: str | None = None) -> dict:
    """Return context for the Learn Level-Dropdown -> Topic -> Question List view."""
    if topic_slug and topic_slug in TOPICS_BY_SLUG:
        level, topic = TOPICS_BY_SLUG[topic_slug]
    elif level_slug and level_slug in LESSONS_BY_SLUG:
        level = LESSONS_BY_SLUG[level_slug]
        topic = level.topics[0]
    else:
        level = LESSONS[0]
        topic = level.topics[0]

    total_topics = sum(len(l.topics) for l in LESSONS)
    total_questions = sum(len(t.questions) for l in LESSONS for t in l.topics)

    return {
        "active_page": "learn",
        "levels": LESSONS,
        "active_level": level,
        "active_topic": topic,
        "total_lessons": len(LESSONS),
        "total_topics": total_topics,
        "total_questions": total_questions,
        "curriculum_meta": build_curriculum_meta(),
    }


def get_question_context(question_id: str) -> dict:
    """Return full 3-pane coding workspace context for an individual question."""
    entry = QUESTIONS_BY_ID.get(question_id)
    if not entry:
        return {}

    level, topic, q_index, question = entry
    prev_q = topic.questions[q_index - 1] if q_index > 0 else None
    next_q = topic.questions[q_index + 1] if q_index < len(topic.questions) - 1 else None
    total_topics = sum(len(l.topics) for l in LESSONS)
    total_questions = sum(len(t.questions) for l in LESSONS for t in l.topics)

    return {
        "active_page": "learn",
        "level": level,
        "topic": topic,
        "question": question,
        "question_index": q_index + 1,
        "topic_question_count": len(topic.questions),
        "prev_question": prev_q,
        "next_question": next_q,
        "total_lessons": len(LESSONS),
        "total_topics": total_topics,
        "total_questions": total_questions,
        "curriculum_meta": build_curriculum_meta(),
        "question_payload": {
            "level_slug": level.slug,
            "level_number": level.number,
            "level_title": level.short_title,
            "topic_slug": topic.slug,
            "topic_title": topic.title,
            "topic_question_ids": [q.id for q in topic.questions],
            "question": serialize_question(question),
        },
    }


def get_shared_page_context(active_page: str) -> dict:
    """Return shared navigation, 8-level curriculum metadata, and presets."""
    total_topics = sum(len(l.topics) for l in LESSONS)
    total_questions = sum(len(t.questions) for l in LESSONS for t in l.topics)
    return {
        "active_page": active_page,
        "lessons": LESSONS,
        "levels": LESSONS,
        "total_lessons": len(LESSONS),
        "total_topics": total_topics,
        "total_questions": total_questions,
        "curriculum_meta": build_curriculum_meta(),
        "playground_presets": PLAYGROUND_PRESETS,
    }
