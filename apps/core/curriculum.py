"""Free Python basic concepts curriculum for the PyPath prototype."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Lesson:
    number: int
    slug: str
    title: str
    short_title: str
    summary: str
    minutes: int
    concepts: tuple[str, ...]
    tip: str
    code: str
    sample_stdin: str
    exercise: str
    hint: str


LESSONS: tuple[Lesson, ...] = (
    Lesson(
        number=1,
        slug="hello-python",
        title="Hello, Python & print()",
        short_title="Hello & print",
        summary="Run your very first Python program, display text on screen, and write helpful comments.",
        minutes=4,
        concepts=(
            "Use print() to show text, numbers, or calculation results in the output terminal.",
            "Text inside quotes ('...' or \"...\") is called a string.",
            "Lines starting with # are comments — Python ignores them, but humans read them.",
        ),
        tip="You can pass multiple items separated by commas into print(), and Python automatically adds a space between them.",
        code=(
            '# Welcome to Python!\n'
            'print("Hello, Python!")\n'
            'print("2 + 3 =", 2 + 3)\n'
            '\n'
            '# Print multiple lines cleanly\n'
            'print("Step 1: Write code")\n'
            'print("Step 2: Click Run")\n'
        ),
        sample_stdin="",
        exercise="Change the message to print your own name and your favorite number.",
        hint='Try: print("My name is", "Alex", "and my favorite number is", 7)',
    ),
    Lesson(
        number=2,
        slug="variables-types",
        title="Variables & Data Types",
        short_title="Variables & Types",
        summary="Store information in named boxes (variables) and inspect Python's core data types.",
        minutes=5,
        concepts=(
            "Create a variable with =, like age = 19 or course = \"CS101\".",
            "The four essential beginner types are int (whole numbers), float (decimals), str (text), and bool (True/False).",
            "Use type(value) anytime to check what kind of data a variable holds.",
        ),
        tip="Variable names are case-sensitive (score and Score are different) and use snake_case by convention in Python.",
        code=(
            'student_name = "Maya"\n'
            'age = 19\n'
            'gpa = 3.85\n'
            'is_enrolled = True\n'
            '\n'
            'print(student_name, "->", type(student_name))\n'
            'print(age, "->", type(age))\n'
            'print(gpa, "->", type(gpa))\n'
            'print(is_enrolled, "->", type(is_enrolled))\n'
        ),
        sample_stdin="",
        exercise="Add a variable called credits = 4 and print total_points = gpa * credits.",
        hint="Multiply two variables with * and print the result: total_points = gpa * credits",
    ),
    Lesson(
        number=3,
        slug="input-fstrings",
        title="User Input & f-Strings",
        short_title="Input & f-Strings",
        summary="Read user input, convert text to numbers, and format clean messages with f-strings.",
        minutes=5,
        concepts=(
            "input(\"Prompt: \") pauses the program and returns whatever the user typed as a string (str).",
            "To do math with input, convert it first using int(...) or float(...).",
            "f-strings (f\"Hello, {name}!\") let you embed variables and expressions directly inside text.",
        ),
        tip="In this browser compiler, put one line per input() call in the 'Program Input (stdin)' box below the editor.",
        code=(
            'name = input("Enter your name: ")\n'
            'birth_year = int(input("Enter your birth year: "))\n'
            '\n'
            'approx_age = 2026 - birth_year\n'
            'print(f"Hi {name}! Around 2026 you are {approx_age} years old.")\n'
        ),
        sample_stdin="Aarav\n2006",
        exercise="Edit the Program Input box with your own name and birth year, then click Run.",
        hint="Each input() reads one line from the Program Input (stdin) box in top-to-bottom order.",
    ),
    Lesson(
        number=4,
        slug="operators",
        title="Operators & Expressions",
        short_title="Operators",
        summary="Perform calculations, compare values, and combine conditions using Python operators.",
        minutes=5,
        concepts=(
            "Arithmetic: + - * / give normal math, while // gives floor division, % gives remainder, and ** is power.",
            "Comparison operators (==, !=, <, <=, >, >=) always return a bool: True or False.",
            "Logical operators (and, or, not) combine multiple True/False checks.",
        ),
        tip="Remember: single = assigns a variable, while double == checks whether two values are equal.",
        code=(
            'a = 17\n'
            'b = 5\n'
            '\n'
            'print("Division (17 / 5):", a / b)\n'
            'print("Floor div (17 // 5):", a // b)\n'
            'print("Remainder (17 % 5):", a % b)\n'
            'print("Power (2 ** 4):", 2 ** 4)\n'
            '\n'
            'has_pass = True\n'
            'attendance = 82\n'
            'eligible = has_pass and attendance >= 75\n'
            'print("Exam eligible:", eligible)\n'
        ),
        sample_stdin="",
        exercise="Use % (modulo) to check whether a number n = 42 is even (n % 2 == 0).",
        hint="An even number has remainder 0 when divided by 2: print(n % 2 == 0)",
    ),
    Lesson(
        number=5,
        slug="conditionals",
        title="Conditionals (if / elif / else)",
        short_title="Conditionals",
        summary="Teach your program to make decisions and take different paths based on conditions.",
        minutes=6,
        concepts=(
            "if runs an indented block only when its condition is True.",
            "Use elif ('else if') to check extra conditions in order, and else as the fallback.",
            "Python uses 4 spaces of indentation (not curly braces) to group code inside a block.",
        ),
        tip="Don't forget the colon (:) at the end of if, elif, and else lines — missing colons cause a SyntaxError.",
        code=(
            'score = 84\n'
            '\n'
            'if score >= 90:\n'
            '    grade = "A"\n'
            'elif score >= 80:\n'
            '    grade = "B"\n'
            'elif score >= 70:\n'
            '    grade = "C"\n'
            'else:\n'
            '    grade = "Needs Practice"\n'
            '\n'
            'print(f"Score {score} -> Grade: {grade}")\n'
        ),
        sample_stdin="",
        exercise="Change score to test each branch, or add an elif score >= 60 for grade 'D'.",
        hint="Make sure your elif lines align vertically with the first if, and the body is indented 4 spaces.",
    ),
    Lesson(
        number=6,
        slug="loops",
        title="Loops (for & while)",
        short_title="Loops",
        summary="Repeat actions cleanly without copying code using for loops, range(), and while loops.",
        minutes=6,
        concepts=(
            "for item in collection loops once for each element (like a list, string, or range()).",
            "range(1, 6) generates numbers 1, 2, 3, 4, 5 (the stop number is excluded).",
            "while repeats as long as a condition stays True — always update the loop variable so it ends!",
        ),
        tip="If you ever create an infinite while loop by accident, just click the Stop button in the compiler toolbar.",
        code=(
            '# for loop with range()\n'
            'total = 0\n'
            'for n in range(1, 6):\n'
            '    total += n\n'
            '    print(f"Added {n}, running total = {total}")\n'
            '\n'
            '# while loop countdown\n'
            'count = 3\n'
            'while count > 0:\n'
            '    print("Countdown:", count)\n'
            '    count -= 1\n'
            'print("Liftoff!")\n'
        ),
        sample_stdin="",
        exercise="Print the 5-times multiplication table from 1 to 10 using a for loop.",
        hint="Try: for i in range(1, 11): print(f'5 x {i} = {5 * i}')",
    ),
    Lesson(
        number=7,
        slug="lists-dicts",
        title="Lists & Dictionaries",
        short_title="Lists & Dicts",
        summary="Organize sequences of items in lists and look up labeled data fast using dictionaries.",
        minutes=7,
        concepts=(
            "Lists use square brackets [ ] and are zero-indexed: items[0] is first, items[-1] is last.",
            "Use .append(x) to add to a list and len(items) to count how many items it holds.",
            "Dictionaries use curly braces {key: value} to store labeled fields like student['name'].",
        ),
        tip="Use .get('key', default) on a dictionary when a key might be missing — it avoids a KeyError crash.",
        code=(
            '# List of subjects\n'
            'skills = ["Variables", "Loops", "Lists"]\n'
            'skills.append("Functions")\n'
            'print("First skill:", skills[0])\n'
            'print("All skills:", skills, "| Count:", len(skills))\n'
            '\n'
            '# Dictionary for a student record\n'
            'student = {"name": "Riya", "semester": 2, "cgpa": 8.9}\n'
            'print(f"{student[\'name\']} is in semester {student[\'semester\']}")\n'
            'print("Club:", student.get("club", "Coding Club"))\n'
        ),
        sample_stdin="",
        exercise="Loop over skills using 'for skill in skills:' and print each one numbered.",
        hint="Try: for i, skill in enumerate(skills, start=1): print(i, skill)",
    ),
    Lesson(
        number=8,
        slug="functions",
        title="Functions (def)",
        short_title="Functions",
        summary="Bundle reusable logic into named functions with parameters and return values.",
        minutes=6,
        concepts=(
            "Define a function with def name(params): and call it later by writing name(values).",
            "return sends a result back to the caller (printing shows text, returning gives back a value you can reuse).",
            "Default parameter values like greet(name='Student') make arguments optional.",
        ),
        tip="Writing small, single-purpose functions keeps your code clean, testable, and easy to reuse across programs.",
        code=(
            'def calculate_average(scores):\n'
            '    """Return the average of a non-empty list of numbers."""\n'
            '    return sum(scores) / len(scores)\n'
            '\n'
            'def status_label(avg, passing=50):\n'
            '    return "Passed" if avg >= passing else "Try Again"\n'
            '\n'
            'marks = [78, 85, 92, 81]\n'
            'avg = calculate_average(marks)\n'
            'print(f"Average: {avg:.2f} -> {status_label(avg)}")\n'
        ),
        sample_stdin="",
        exercise="Write a function is_even(n) that returns True if n is even and False otherwise.",
        hint="def is_even(n): return n % 2 == 0",
    ),
)

LESSONS_BY_SLUG: dict[str, Lesson] = {lesson.slug: lesson for lesson in LESSONS}


def get_lesson_context(slug: str | None = None) -> dict:
    """Return the requested lesson (or first lesson), neighbors, and full list."""
    if slug is None:
        lesson = LESSONS[0]
    else:
        lesson = LESSONS_BY_SLUG.get(slug)
        if lesson is None:
            return {}

    index = lesson.number - 1
    prev_lesson = LESSONS[index - 1] if index > 0 else None
    next_lesson = LESSONS[index + 1] if index < len(LESSONS) - 1 else None

    return {
        "lessons": LESSONS,
        "lesson": lesson,
        "prev_lesson": prev_lesson,
        "next_lesson": next_lesson,
        "total_lessons": len(LESSONS),
        "lesson_payload": {
            "slug": lesson.slug,
            "title": lesson.title,
            "code": lesson.code,
            "sample_stdin": lesson.sample_stdin,
        },
    }
