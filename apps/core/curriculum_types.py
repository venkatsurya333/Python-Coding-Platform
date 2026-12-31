"""Core curriculum dataclasses for Levels, Topics, Questions, and Test Cases."""

from dataclasses import dataclass


@dataclass(frozen=True)
class TestCase:
    label: str
    stdin: str
    expected_output: str
    check_code: str


@dataclass(frozen=True)
class PracticeQuestion:
    id: str
    title: str
    difficulty: str  # Warm-up | Practice | Challenge
    prompt: str
    starter_code: str
    sample_stdin: str
    required_output: str
    run_check_code: str
    hint: str
    solution_code: str
    test_cases: tuple[TestCase, ...]


@dataclass(frozen=True)
class Topic:
    slug: str
    title: str
    summary: str
    concepts: tuple[str, ...]
    example_code: str
    questions: tuple[PracticeQuestion, ...]


@dataclass(frozen=True)
class Level:
    number: int
    slug: str
    title: str
    short_title: str
    level_label: str
    badge_name: str
    badge_tagline: str
    summary: str
    minutes: int
    tip: str
    topics: tuple[Topic, ...]
