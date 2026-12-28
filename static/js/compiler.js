/* PyPath single-interface compiler & lesson progress controller */

(function () {
    const STORAGE_KEY = "pypath_completed_lessons_v1";

    const ERROR_TIPS = [
        ["IndentationError", "Check spacing: code inside if, elif, else, for, while, and def blocks must align cleanly (use 4 spaces)."],
        ["TabError", "Avoid mixing tabs and spaces for indentation. Use Tab in this editor to insert 4 spaces automatically."],
        ["SyntaxError", "Check for a missing colon (:), an unclosed quote (' or \"), or an unmatched parenthesis ( )."],
        ["NameError", "That variable or function name isn't defined yet — check spelling and uppercase/lowercase letters."],
        ["TypeError", "You combined incompatible types (e.g. adding str + int). Try int(...), str(...), or an f-string."],
        ["ValueError", "A function received the right type but an invalid value (e.g. int('abc'))."],
        ["ZeroDivisionError", "You tried to divide by zero. Check the divisor before using / or // or %."],
        ["IndexError", "Your list or string index is out of range. Remember indexing starts at 0."],
        ["KeyError", "That key does not exist in the dictionary. Try dict.get('key', default) to avoid crashes."],
        ["EOFError", "Your code called input() without enough lines in 'Program Input (stdin)'."],
    ];

    let editor = null;
    let worker = null;
    let workerUrl = "";
    let engineState = "loading"; // loading | ready | running | error
    let pythonVersion = "";
    let activeRunId = 0;
    let pendingRun = false;

    function getCompletedSlugs() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveCompletedSlugs(slugs) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
        } catch {
            // Ignore storage quota / private mode failures
        }
    }

    function readLessonPayload() {
        const el = document.getElementById("lesson-payload-data");
        if (!el) return null;
        try {
            return JSON.parse(el.textContent);
        } catch {
            return null;
        }
    }

    function syncProgressUI() {
        const completed = new Set(getCompletedSlugs());
        const totalEl = document.getElementById("nav-progress-total");
        const totalLessons = totalEl ? parseInt(totalEl.dataset.total || "8", 10) : 8;

        const completedCount = Array.from(completed).length;
        const countEl = document.getElementById("nav-progress-count");
        const barEl = document.getElementById("nav-progress-bar");
        if (countEl) countEl.textContent = String(completedCount);
        if (barEl) {
            barEl.max = totalLessons;
            barEl.value = Math.min(completedCount, totalLessons);
        }

        // Update lesson selector pills
        document.querySelectorAll("[data-lesson-pill]").forEach((pill) => {
            const slug = pill.getAttribute("data-lesson-pill");
            const checkIcon = pill.querySelector("[data-pill-check]");
            const isDone = completed.has(slug);
            if (checkIcon) {
                checkIcon.classList.toggle("hidden", !isDone);
            }
            pill.classList.toggle("border-success/60", isDone && !pill.dataset.active);
        });

        // Update active lesson complete button
        const completeBtn = document.getElementById("lesson-complete-btn");
        if (completeBtn) {
            const slug = completeBtn.getAttribute("data-lesson-slug");
            const isDone = completed.has(slug);
            const label = completeBtn.querySelector("[data-complete-label]");
            completeBtn.classList.toggle("btn-success", isDone);
            completeBtn.classList.toggle("btn-outline", !isDone);
            if (label) {
                label.textContent = isDone ? "Completed" : "Mark Complete";
            }
        }
    }

    function toggleLessonComplete(slug) {
        if (!slug) return;
        const list = getCompletedSlugs();
        const index = list.indexOf(slug);
        if (index >= 0) {
            list.splice(index, 1);
        } else {
            list.push(slug);
        }
        saveCompletedSlugs(list);
        syncProgressUI();
    }

    function getErrorTip(stderrText) {
        if (!stderrText) return "";
        for (const [name, tip] of ERROR_TIPS) {
            if (stderrText.includes(name + ":") || stderrText.includes(name + "\n") || stderrText.includes(name)) {
                return tip;
            }
        }
        return "";
    }

    function updateEngineUI() {
        const badge = document.getElementById("pyodide-status-badge");
        const dot = document.getElementById("pyodide-status-dot");
        const text = document.getElementById("pyodide-status-text");
        const runBtn = document.getElementById("btn-run-code");
        const stopBtn = document.getElementById("btn-stop-code");

        if (badge && dot && text) {
            badge.classList.remove("badge-warning", "badge-success", "badge-info", "badge-error");
            dot.classList.remove("bg-warning", "bg-success", "bg-info", "bg-error", "animate-pulse");

            if (engineState === "loading") {
                badge.classList.add("badge-warning");
                dot.classList.add("bg-warning", "animate-pulse");
                text.textContent = pendingRun ? "Loading Python (queued)..." : "Loading Python...";
            } else if (engineState === "running") {
                badge.classList.add("badge-info");
                dot.classList.add("bg-info", "animate-pulse");
                text.textContent = "Running...";
            } else if (engineState === "error") {
                badge.classList.add("badge-error");
                dot.classList.add("bg-error");
                text.textContent = "Engine Error";
            } else {
                badge.classList.add("badge-success");
                dot.classList.add("bg-success");
                text.textContent = pythonVersion ? `Python ${pythonVersion} Ready` : "Python Ready";
            }
        }

        if (runBtn) {
            runBtn.disabled = engineState === "running";
        }
        if (stopBtn) {
            stopBtn.disabled = engineState !== "running";
        }
    }

    function renderOutput({ stdout = "", stderr = "", durationMs = null, infoMessage = "" }) {
        const outEl = document.getElementById("compiler-stdout");
        const errEl = document.getElementById("compiler-stderr");
        const emptyEl = document.getElementById("compiler-empty");
        const timeEl = document.getElementById("compiler-runtime");
        const tipBox = document.getElementById("compiler-error-tip");
        const tipText = document.getElementById("compiler-error-tip-text");

        const hasStdout = Boolean(stdout);
        const hasStderr = Boolean(stderr);
        const hasInfo = Boolean(infoMessage);

        if (outEl) {
            outEl.textContent = stdout || (infoMessage ? infoMessage : "");
            outEl.classList.toggle("hidden", !hasStdout && !hasInfo);
        }
        if (errEl) {
            errEl.textContent = stderr;
            errEl.classList.toggle("hidden", !hasStderr);
        }
        if (emptyEl) {
            emptyEl.classList.toggle("hidden", hasStdout || hasStderr || hasInfo);
        }
        if (timeEl) {
            if (durationMs !== null) {
                timeEl.textContent = `${durationMs} ms`;
                timeEl.classList.remove("hidden");
            } else {
                timeEl.classList.add("hidden");
            }
        }

        const tip = getErrorTip(stderr);
        if (tipBox && tipText) {
            tipText.textContent = tip;
            tipBox.classList.toggle("hidden", !tip);
        }
    }

    function clearOutput() {
        renderOutput({ stdout: "", stderr: "", durationMs: null, infoMessage: "" });
    }

    function spawnWorker() {
        if (!workerUrl) return;
        if (worker) {
            worker.terminate();
        }
        engineState = "loading";
        updateEngineUI();

        worker = new Worker(workerUrl);
        worker.onmessage = (event) => {
            const msg = event.data;
            if (!msg) return;

            if (msg.type === "ready") {
                pythonVersion = msg.version || "";
                engineState = "ready";
                updateEngineUI();
                if (pendingRun) {
                    pendingRun = false;
                    runCode();
                }
            } else if (msg.type === "init_error") {
                engineState = "error";
                pendingRun = false;
                updateEngineUI();
                renderOutput({
                    stderr:
                        "Could not load Pyodide in the browser. Make sure you are connected to the internet.\n\nDetails: " +
                        msg.message,
                });
            } else if (msg.type === "result") {
                if (msg.id !== activeRunId) return;
                engineState = "ready";
                updateEngineUI();
                const noOutput = !msg.stdout && !msg.stderr;
                renderOutput({
                    stdout: msg.stdout,
                    stderr: msg.stderr,
                    durationMs: msg.durationMs,
                    infoMessage: noOutput ? "(Program finished with no printed output.)" : "",
                });
            }
        };

        worker.onerror = (err) => {
            engineState = "error";
            pendingRun = false;
            updateEngineUI();
            renderOutput({
                stderr: "Python worker crashed: " + (err.message || "Unknown error"),
            });
        };
    }

    function runCode() {
        if (!editor) return;
        if (engineState === "loading") {
            pendingRun = true;
            updateEngineUI();
            renderOutput({ infoMessage: "Starting Python runtime in your browser — your code will run automatically in a moment..." });
            return;
        }
        if (engineState === "error") {
            spawnWorker();
            pendingRun = true;
            return;
        }
        if (engineState === "running") return;

        const code = editor.getValue();
        const stdinEl = document.getElementById("compiler-stdin");
        const stdin = stdinEl ? stdinEl.value : "";

        activeRunId += 1;
        engineState = "running";
        updateEngineUI();
        renderOutput({ infoMessage: "Running..." });

        worker.postMessage({
            type: "run",
            id: activeRunId,
            code,
            stdin,
        });
    }

    function stopCode() {
        if (engineState !== "running") return;
        activeRunId += 1;
        pendingRun = false;
        spawnWorker();
        renderOutput({
            stderr: "[Execution stopped by user. Python runtime is restarting...]",
        });
    }

    function setEditorContent(code, sampleStdin = "") {
        if (editor) {
            editor.setValue(code || "");
            editor.focus();
        }
        const stdinEl = document.getElementById("compiler-stdin");
        const stdinToggle = document.getElementById("stdin-collapse-toggle");
        if (stdinEl) {
            stdinEl.value = sampleStdin || "";
        }
        if (stdinToggle) {
            stdinToggle.checked = Boolean(sampleStdin || (code && code.includes("input(")));
        }
    }

    function loadActiveLessonIntoCompiler({ autoRun = false } = {}) {
        const payload = readLessonPayload();
        if (!payload) return;

        setEditorContent(payload.code, payload.sample_stdin || "");
        clearOutput();

        window.dispatchEvent(new CustomEvent("pypath:show-compiler"));

        if (autoRun) {
            runCode();
        }
    }

    function loadBlankScratchpad() {
        setEditorContent('# Scratchpad — write any Python code below\nprint("Hello!")\n', "");
        clearOutput();
    }

    function initEditor() {
        const textarea = document.getElementById("code-editor");
        if (!textarea || typeof CodeMirror === "undefined") return;

        const currentTheme = document.documentElement.getAttribute("data-theme") || "light";

        editor = CodeMirror.fromTextArea(textarea, {
            mode: "python",
            theme: currentTheme === "dark" ? "dracula" : "eclipse",
            lineNumbers: true,
            indentUnit: 4,
            tabSize: 4,
            indentWithTabs: false,
            autoCloseBrackets: true,
            matchBrackets: true,
            lineWrapping: true,
            extraKeys: {
                Tab: function (cm) {
                    if (cm.somethingSelected()) {
                        cm.indentSelection("add");
                    } else {
                        cm.replaceSelection("    ", "end");
                    }
                },
                "Shift-Tab": function (cm) {
                    cm.indentSelection("subtract");
                },
                "Ctrl-Enter": function () {
                    runCode();
                },
                "Cmd-Enter": function () {
                    runCode();
                },
            },
        });

        const initialPayload = readLessonPayload();
        if (initialPayload) {
            setEditorContent(initialPayload.code, initialPayload.sample_stdin || "");
        }

        // Refresh after Tailwind CDN and font metrics finish applying so line-number gutter aligns cleanly
        requestAnimationFrame(() => editor && editor.refresh());
        setTimeout(() => editor && editor.refresh(), 120);
        window.addEventListener("load", () => editor && editor.refresh());
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => editor && editor.refresh());
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const root = document.getElementById("pypath-workspace");
        workerUrl = root ? root.getAttribute("data-worker-url") || "" : "";

        initEditor();
        syncProgressUI();
        spawnWorker();

        // Sync CodeMirror theme when Light/Dark mode toggles
        window.addEventListener("pypath:theme-changed", (event) => {
            if (!editor) return;
            const theme = event.detail && event.detail.theme === "dark" ? "dracula" : "eclipse";
            editor.setOption("theme", theme);
        });

        window.addEventListener("pypath:show-compiler", () => {
            if (!editor) return;
            setTimeout(() => editor.refresh(), 30);
        });

        // Re-sync progress indicators whenever HTMX swaps #lesson-panel
        document.body.addEventListener("htmx:afterSwap", (event) => {
            if (event.target && event.target.id === "lesson-panel") {
                syncProgressUI();
            }
        });
    });

    window.PyPathCompiler = {
        runCode,
        stopCode,
        clearOutput,
        loadActiveLessonIntoCompiler,
        loadBlankScratchpad,
        toggleLessonComplete,
        refreshEditor: () => editor && setTimeout(() => editor.refresh(), 30),
    };
})();
