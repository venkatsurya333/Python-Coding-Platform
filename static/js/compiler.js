/* PyPath multi-page compiler, Run/Submit Test Case engine & progression rollup */

(function () {
    const STORAGE_KEY = "pypath_completed_lessons_v1";
    const SOLVED_KEY = "pypath_solved_questions_v1";
    const FONT_SIZE_KEY = "pypath_editor_font_size_v1";

    const ERROR_TIPS = [
        ["IndentationError", "Check spacing: code inside if, elif, else, for, while, class, and def blocks must align cleanly (use 4 spaces)."],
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
    let pendingAction = null; // { type: "run" } | { type: "submit" }
    let activeRunSlug = "";
    let activeRunShortTitle = "";
    let analyzeTimer = null;
    let activeErrorLineHandle = null;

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
            // Ignore storage errors
        }
    }

    function getSolvedQuestions() {
        try {
            const raw = localStorage.getItem(SOLVED_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveSolvedQuestions(ids) {
        try {
            localStorage.setItem(SOLVED_KEY, JSON.stringify(ids));
        } catch {
            // Ignore storage errors
        }
    }

    function readCurriculumMeta() {
        const el = document.getElementById("curriculum-meta-data");
        if (!el) return [];
        try {
            return JSON.parse(el.textContent) || [];
        } catch {
            return [];
        }
    }

    function readQuestionPayload() {
        const el = document.getElementById("question-payload-data");
        if (!el) return null;
        try {
            return JSON.parse(el.textContent);
        } catch {
            return null;
        }
    }

    function readPlaygroundPresets() {
        const el = document.getElementById("playground-presets-data");
        if (!el) return [];
        try {
            const parsed = JSON.parse(el.textContent);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function syncProgressUI() {
        const meta = readCurriculumMeta();
        const solvedSet = new Set(getSolvedQuestions());

        // Automatically compute Level completion from solved questions across all topics
        const computedCompletedLevels = [];
        const topicProgress = {};

        for (const lvl of meta) {
            let levelTopicsDone = 0;
            const topics = Array.isArray(lvl.topics) ? lvl.topics : [];
            for (const t of topics) {
                const qIds = Array.isArray(t.question_ids) ? t.question_ids : [];
                const solvedInTopic = qIds.filter((id) => solvedSet.has(id)).length;
                const isTopicDone = qIds.length > 0 && solvedInTopic === qIds.length;
                topicProgress[t.slug] = { solved: solvedInTopic, total: qIds.length, done: isTopicDone };
                if (isTopicDone) levelTopicsDone += 1;
            }
            if (topics.length > 0 && levelTopicsDone === topics.length) {
                computedCompletedLevels.push(lvl.slug);
            }
        }

        if (meta.length) {
            saveCompletedSlugs(computedCompletedLevels);
        }

        const completedSet = new Set(meta.length ? computedCompletedLevels : getCompletedSlugs());
        const totalEl = document.getElementById("nav-progress-total");
        const totalLevels = totalEl ? Math.max(1, parseInt(totalEl.dataset.total || "8", 10)) : 8;
        const completedCount = completedSet.size;

        const countEl = document.getElementById("nav-progress-count");
        const barEl = document.getElementById("nav-progress-bar");
        const ringEl = document.getElementById("nav-progress-ring");

        if (countEl) countEl.textContent = String(completedCount);
        if (barEl) {
            barEl.max = totalLevels;
            barEl.value = Math.min(completedCount, totalLevels);
        }
        if (ringEl) {
            const circumference = 2 * Math.PI * 10.5;
            const ratio = Math.min(1, completedCount / totalLevels);
            ringEl.style.strokeDasharray = circumference.toFixed(2);
            ringEl.style.strokeDashoffset = (circumference * (1 - ratio)).toFixed(2);
        }

        // Update Level Accordion badges on /learn/
        for (const lvl of meta) {
            const badge = document.querySelector(`[data-level-batch-status="${lvl.slug}"]`);
            if (badge) {
                const topics = Array.isArray(lvl.topics) ? lvl.topics : [];
                const doneTopics = topics.filter((t) => topicProgress[t.slug] && topicProgress[t.slug].done).length;
                const levelDone = completedSet.has(lvl.slug);
                badge.textContent = levelDone ? "Batch Earned ✓" : `${doneTopics}/${topics.length} topics`;
                badge.classList.toggle("badge-success", levelDone);
                badge.classList.toggle("badge-ghost", !levelDone);
            }
        }

        // Update Topic selector badges & Topic header pills on /learn/
        Object.entries(topicProgress).forEach(([tSlug, info]) => {
            const topicBadge = document.querySelector(`[data-topic-progress-badge="${tSlug}"]`);
            if (topicBadge) {
                topicBadge.textContent = info.done ? "✓" : `${info.solved}/${info.total}`;
                topicBadge.classList.toggle("badge-success", info.done);
            }
            const statusPill = document.querySelector(`[data-topic-status-pill="${tSlug}"]`);
            if (statusPill) {
                statusPill.textContent = info.done ? `Completed (${info.total}/${info.total}) ✓` : `${info.solved} / ${info.total} Solved`;
                statusPill.classList.toggle("badge-success", info.done);
                statusPill.classList.toggle("badge-ghost", !info.done);
            }
        });

        // Update individual Question cards, status badges, checkmarks & CTAs
        document.querySelectorAll("[data-question-status]").forEach((el) => {
            const qid = el.getAttribute("data-question-status");
            const isSolved = solvedSet.has(qid);
            el.textContent = isSolved ? "Solved ✓" : "Unsolved";
            el.classList.toggle("badge-success", isSolved);
            el.classList.toggle("badge-ghost", !isSolved);
        });

        document.querySelectorAll("[data-question-check]").forEach((el) => {
            const qid = el.getAttribute("data-question-check");
            el.classList.toggle("hidden", !solvedSet.has(qid));
        });

        document.querySelectorAll("[data-question-cta]").forEach((el) => {
            const qid = el.getAttribute("data-question-cta");
            el.textContent = solvedSet.has(qid) ? "Review" : "Solve";
        });
    }

    function markQuestionSolved(questionId, levelSlug, topicSlug) {
        const prevLevels = new Set(getCompletedSlugs());
        const list = getSolvedQuestions();
        let newlySolved = false;
        if (!list.includes(questionId)) {
            list.push(questionId);
            saveSolvedQuestions(list);
            newlySolved = true;
        }
        syncProgressUI();

        const nextLevels = new Set(getCompletedSlugs());
        const newlyEarnedLevel = levelSlug && !prevLevels.has(levelSlug) && nextLevels.has(levelSlug);

        window.dispatchEvent(new CustomEvent("pypath:questions-updated", {
            detail: { solvedQuestions: list, questionId, newlySolved, topicSlug },
        }));

        if (newlySolved || newlyEarnedLevel) {
            window.dispatchEvent(new CustomEvent("pypath:progress-updated", {
                detail: {
                    completedSlugs: Array.from(nextLevels),
                    toggledSlug: levelSlug,
                    newlyCompleted: newlySolved || newlyEarnedLevel,
                    anchorEl: document.getElementById("btn-submit-code"),
                },
            }));
        }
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

    function extractErrorLineNumber(stderrText) {
        if (!stderrText) return null;
        const matches = Array.from(stderrText.matchAll(/File\s+"<main\.py>",\s+line\s+(\d+)/g));
        if (matches.length) {
            return parseInt(matches[matches.length - 1][1], 10);
        }
        const fallback = stderrText.match(/\bline\s+(\d+)/i);
        return fallback ? parseInt(fallback[1], 10) : null;
    }

    function clearErrorLineHighlight() {
        if (editor && activeErrorLineHandle) {
            editor.removeLineClass(activeErrorLineHandle, "background", "py-error-line");
            activeErrorLineHandle = null;
        }
    }

    function highlightErrorLine(lineNumber) {
        clearErrorLineHighlight();
        if (!editor || !lineNumber || lineNumber < 1) return;
        const lineIdx = Math.min(editor.lineCount() - 1, lineNumber - 1);
        activeErrorLineHandle = editor.addLineClass(lineIdx, "background", "py-error-line");
    }

    function jumpToLine(lineNumber) {
        if (!editor || !lineNumber || lineNumber < 1) return;
        const lineIdx = Math.min(editor.lineCount() - 1, lineNumber - 1);
        editor.focus();
        editor.setCursor({ line: lineIdx, ch: 0 });
        editor.scrollIntoView({ line: lineIdx, ch: 0 }, 60);
    }

    function updateEngineUI() {
        const badge = document.getElementById("pyodide-status-badge");
        const dot = document.getElementById("pyodide-status-dot");
        const text = document.getElementById("pyodide-status-text");
        const runBtn = document.getElementById("btn-run-code");
        const submitBtn = document.getElementById("btn-submit-code");
        const stopBtn = document.getElementById("btn-stop-code");
        const card = document.getElementById("compiler-card");

        if (card) {
            card.classList.toggle("is-running", engineState === "running");
        }

        if (badge && dot && text) {
            badge.classList.remove("badge-warning", "badge-success", "badge-info", "badge-error");
            dot.classList.remove("bg-warning", "bg-success", "bg-info", "bg-error", "animate-pulse");

            if (engineState === "loading") {
                badge.classList.add("badge-warning");
                dot.classList.add("bg-warning", "animate-pulse");
                text.textContent = pendingAction ? "Loading Python (queued)..." : "Loading Python...";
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

        if (runBtn) runBtn.disabled = engineState === "running";
        if (submitBtn) submitBtn.disabled = engineState === "running";
        if (stopBtn) stopBtn.disabled = engineState !== "running";
    }

    function renderOutput({ stdout = "", stderr = "", durationMs = null, infoMessage = "", isFinalResult = false, badgeOverride = null }) {
        const outEl = document.getElementById("compiler-stdout");
        const errEl = document.getElementById("compiler-stderr");
        const emptyEl = document.getElementById("compiler-empty");
        const timeEl = document.getElementById("compiler-runtime");
        const feedbackEl = document.getElementById("terminal-run-feedback");
        const tipBox = document.getElementById("compiler-error-tip");
        const tipText = document.getElementById("compiler-error-tip-text");
        const jumpBtn = document.getElementById("compiler-jump-line-btn");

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

        const errorLine = hasStderr ? extractErrorLineNumber(stderr) : null;
        if (hasStderr && errorLine) {
            highlightErrorLine(errorLine);
        } else {
            clearErrorLineHighlight();
        }

        if (feedbackEl) {
            feedbackEl.classList.remove("badge-success", "badge-error", "badge-warning", "hidden");
            if (badgeOverride) {
                feedbackEl.classList.add(badgeOverride.cls);
                feedbackEl.textContent = badgeOverride.text;
            } else if (isFinalResult) {
                if (hasStderr) {
                    feedbackEl.classList.add("badge-error");
                    feedbackEl.textContent = errorLine ? `Check line ${errorLine}` : "Error";
                } else {
                    feedbackEl.classList.add("badge-success");
                    feedbackEl.textContent = "Ran cleanly";
                }
            } else {
                feedbackEl.classList.add("hidden");
            }
        }

        const tip = getErrorTip(stderr);
        if (tipBox && tipText) {
            const fallbackTip = hasStderr && errorLine ? `Python paused near line ${errorLine}. Check your syntax and spelling on that line.` : "";
            const shownTip = tip || fallbackTip;
            tipText.textContent = shownTip;
            tipBox.classList.toggle("hidden", !shownTip);

            if (jumpBtn) {
                if (errorLine && shownTip) {
                    jumpBtn.textContent = `Jump to line ${errorLine}`;
                    jumpBtn.classList.remove("hidden");
                    jumpBtn.onclick = () => jumpToLine(errorLine);
                } else {
                    jumpBtn.classList.add("hidden");
                    jumpBtn.onclick = null;
                }
            }
        }
    }

    function renderSubmitResults(msg) {
        const results = Array.isArray(msg.results) ? msg.results : [];
        const passedCount = results.filter((r) => r.passed).length;
        const total = results.length;

        // Update individual Test Case cards on Question Context tab
        results.forEach((res, idx) => {
            const card = document.getElementById(`test-case-card-${idx}`);
            const badge = document.getElementById(`test-case-badge-${idx}`);
            const msgEl = document.getElementById(`test-case-msg-${idx}`);

            if (card) {
                card.classList.remove("border-base-300", "border-success/60", "bg-success/10", "border-error/60", "bg-error/10");
                card.classList.add(res.passed ? "border-success/60" : "border-error/60");
                card.classList.add(res.passed ? "bg-success/10" : "bg-error/10");
            }
            if (badge) {
                badge.classList.remove("badge-ghost", "badge-success", "badge-error");
                badge.classList.add(res.passed ? "badge-success" : "badge-error");
                badge.textContent = res.passed ? "Passed ✓" : "Failed ✗";
            }
            if (msgEl) {
                msgEl.classList.remove("hidden", "text-success", "text-error");
                msgEl.classList.add(res.passed ? "text-success" : "text-error");
                msgEl.textContent = res.passed ? "All assertions passed." : (res.message || "Output mismatch.");
            }
        });

        // Update Test Cases tab badge & Question banner
        const casesBadge = document.getElementById("submit-cases-badge");
        if (casesBadge) {
            casesBadge.textContent = `${passedCount}/${total}`;
        }

        const qBanner = document.getElementById("question-submit-banner");
        if (qBanner) {
            qBanner.classList.remove("hidden", "bg-success/15", "border", "border-success/40", "text-success", "bg-warning/15", "border-warning/40", "text-warning");
            qBanner.classList.add("border");
            if (msg.allPassed) {
                qBanner.classList.add("bg-success/15", "border-success/40", "text-success");
                qBanner.textContent = `Submitted! All ${total}/${total} test cases passed — question solved.`;
            } else {
                qBanner.classList.add("bg-warning/15", "border-warning/40", "text-warning");
                qBanner.textContent = `${passedCount}/${total} test cases passed. Open the Test Cases tab to inspect failing cases.`;
            }
        }

        // Update Terminal Submit Summary box
        const termSummary = document.getElementById("terminal-submit-summary");
        if (termSummary) {
            termSummary.classList.remove("hidden", "bg-emerald-500/15", "border-emerald-400/40", "text-emerald-200", "bg-amber-500/15", "border-amber-400/40", "text-amber-200");
            if (msg.allPassed) {
                termSummary.classList.add("bg-emerald-500/15", "border-emerald-400/40", "text-emerald-200");
            } else {
                termSummary.classList.add("bg-amber-500/15", "border-amber-400/40", "text-amber-200");
            }
            const linesHtml = results.map((r, i) => {
                const icon = r.passed ? "✓" : "✗";
                return `<div class="flex items-center justify-between gap-2"><span>${icon} Case ${i + 1}: ${String(r.label).replace(/</g, "&lt;")}</span><span class="font-mono">${r.passed ? "PASS" : "FAIL"}</span></div>`;
            }).join("");
            termSummary.innerHTML = `<div class="font-bold">${msg.allPassed ? `All ${total} Test Cases Passed!` : `${passedCount} / ${total} Test Cases Passed`}</div>${linesHtml}`;
        }

        if (!msg.allPassed) {
            window.dispatchEvent(new CustomEvent("pypath:switch-context-tab", { detail: { tab: "cases" } }));
        }
    }

    function clearOutput() {
        clearErrorLineHighlight();
        const termSummary = document.getElementById("terminal-submit-summary");
        if (termSummary) termSummary.classList.add("hidden");
        renderOutput({ stdout: "", stderr: "", durationMs: null, infoMessage: "" });
        window.dispatchEvent(new CustomEvent("pypath:output-cleared"));
    }

    function spawnWorker() {
        if (!workerUrl) return;
        if (worker) worker.terminate();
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
                if (pendingAction) {
                    const act = pendingAction;
                    pendingAction = null;
                    if (act.type === "submit") {
                        submitQuestion();
                    } else {
                        runCode();
                    }
                }
            } else if (msg.type === "init_error") {
                engineState = "error";
                pendingAction = null;
                updateEngineUI();
                renderOutput({
                    stderr: "Could not load Pyodide in the browser.\n\nDetails: " + msg.message,
                    isFinalResult: true,
                });
            } else if (msg.type === "result") {
                if (msg.id !== activeRunId) return;
                engineState = "ready";
                updateEngineUI();

                const noOutput = !msg.stdout && !msg.stderr;
                let badgeOverride = null;
                if (msg.hasRunCheck && !msg.stderr) {
                    badgeOverride = msg.runCheckPassed
                        ? { cls: "badge-success", text: "Output Matched ✓" }
                        : { cls: "badge-warning", text: "Output Check Failed" };
                }

                const termSummary = document.getElementById("terminal-submit-summary");
                if (termSummary) {
                    if (msg.hasRunCheck && !msg.stderr) {
                        termSummary.classList.remove("hidden", "bg-emerald-500/15", "border-emerald-400/40", "text-emerald-200", "bg-amber-500/15", "border-amber-400/40", "text-amber-200");
                        if (msg.runCheckPassed) {
                            termSummary.classList.add("bg-emerald-500/15", "border-emerald-400/40", "text-emerald-200");
                            termSummary.textContent = "Run Check: Sample output matches required output! Now press Submit to run all test cases.";
                        } else {
                            termSummary.classList.add("bg-amber-500/15", "border-amber-400/40", "text-amber-200");
                            termSummary.textContent = `Run Check: ${msg.runCheckMessage}`;
                        }
                    } else {
                        termSummary.classList.add("hidden");
                    }
                }

                renderOutput({
                    stdout: msg.stdout,
                    stderr: msg.stderr,
                    durationMs: msg.durationMs,
                    infoMessage: noOutput ? "(Program finished with no printed output.)" : "",
                    isFinalResult: true,
                    badgeOverride,
                });

                window.dispatchEvent(new CustomEvent("pypath:run-complete", {
                    detail: {
                        slug: activeRunSlug || "playground",
                        shortTitle: activeRunShortTitle || "Playground",
                        stdout: msg.stdout || "",
                        stderr: msg.stderr || "",
                        durationMs: msg.durationMs || 1,
                        hasError: Boolean(msg.stderr),
                        timestamp: Date.now(),
                    },
                }));
            } else if (msg.type === "submit_result") {
                if (msg.id !== activeRunId) return;
                engineState = "ready";
                updateEngineUI();

                const firstFailure = (msg.results || []).find((r) => !r.passed);
                const firstOut = (msg.results && msg.results[0] && msg.results[0].stdout) || "";
                const firstErr = (firstFailure && firstFailure.stderr) || "";

                renderOutput({
                    stdout: firstFailure ? (firstFailure.stdout || "") : firstOut,
                    stderr: firstErr,
                    durationMs: msg.durationMs,
                    isFinalResult: true,
                    badgeOverride: msg.allPassed
                        ? { cls: "badge-success", text: "All Cases Passed ✓" }
                        : { cls: "badge-warning", text: "Test Cases Failed" },
                });

                renderSubmitResults(msg);

                if (msg.allPassed) {
                    markQuestionSolved(msg.questionId, msg.levelSlug, msg.topicSlug);
                }

                window.dispatchEvent(new CustomEvent("pypath:run-complete", {
                    detail: {
                        slug: msg.levelSlug || activeRunSlug || "practice",
                        shortTitle: activeRunShortTitle || "Practice",
                        stdout: firstOut,
                        stderr: firstErr,
                        durationMs: msg.durationMs || 1,
                        hasError: !msg.allPassed,
                        timestamp: Date.now(),
                    },
                }));
            }
        };

        worker.onerror = (err) => {
            engineState = "error";
            pendingAction = null;
            updateEngineUI();
            renderOutput({
                stderr: "Python worker crashed: " + (err.message || "Unknown error"),
                isFinalResult: true,
            });
        };
    }

    function runCode() {
        if (!editor) return;

        // Slide terminal smoothly up to half (50%) whenever Run is pressed
        window.dispatchEvent(new CustomEvent("pypath:show-compiler"));
        window.dispatchEvent(new CustomEvent("pypath:terminal-open"));

        if (engineState === "loading") {
            pendingAction = { type: "run" };
            updateEngineUI();
            renderOutput({ infoMessage: "Starting Python runtime in your browser — running momentarily..." });
            return;
        }
        if (engineState === "error") {
            spawnWorker();
            pendingAction = { type: "run" };
            return;
        }
        if (engineState === "running") return;

        const qPayload = readQuestionPayload();
        activeRunSlug = qPayload ? qPayload.level_slug : "playground";
        activeRunShortTitle = qPayload ? qPayload.level_title : "Playground";

        clearErrorLineHighlight();
        const code = editor.getValue();
        const stdinEl = document.getElementById("compiler-stdin");
        const stdin = stdinEl ? stdinEl.value : "";

        // On Question Workspace, Run checks required sample output cleanly
        const runCheckCode = (qPayload && qPayload.question) ? (qPayload.question.run_check_code || "") : "";

        activeRunId += 1;
        engineState = "running";
        updateEngineUI();
        renderOutput({ infoMessage: "Running..." });

        worker.postMessage({
            type: "run",
            id: activeRunId,
            code,
            stdin,
            runCheckCode,
        });
    }

    function submitQuestion() {
        if (!editor) return;
        const qPayload = readQuestionPayload();
        if (!qPayload || !qPayload.question) {
            runCode();
            return;
        }

        // Slide terminal smoothly up to half (50%) whenever Submit is pressed
        window.dispatchEvent(new CustomEvent("pypath:show-compiler"));
        window.dispatchEvent(new CustomEvent("pypath:terminal-open"));

        if (engineState === "loading") {
            pendingAction = { type: "submit" };
            updateEngineUI();
            renderOutput({ infoMessage: "Starting Python runtime — running all test cases momentarily..." });
            return;
        }
        if (engineState === "error") {
            spawnWorker();
            pendingAction = { type: "submit" };
            return;
        }
        if (engineState === "running") return;

        activeRunSlug = qPayload.level_slug;
        activeRunShortTitle = qPayload.level_title;

        clearErrorLineHighlight();
        const code = editor.getValue();
        const q = qPayload.question;

        activeRunId += 1;
        engineState = "running";
        updateEngineUI();
        renderOutput({ infoMessage: `Running ${q.test_cases.length} test cases...` });

        worker.postMessage({
            type: "submit_cases",
            id: activeRunId,
            questionId: q.id,
            levelSlug: qPayload.level_slug,
            topicSlug: qPayload.topic_slug,
            code,
            cases: q.test_cases || [],
        });
    }

    function stopCode() {
        if (engineState !== "running") return;
        activeRunId += 1;
        pendingAction = null;
        spawnWorker();
        renderOutput({
            stderr: "[Execution stopped by user. Python runtime is restarting...]",
            isFinalResult: true,
        });
    }

    function analyzeEditorCode(code) {
        const text = typeof code === "string" ? code : (editor ? editor.getValue() : "");
        const lines = text ? text.split("\n") : [];
        const nonEmptyLines = lines.filter((line) => line.trim() && !line.trim().startsWith("#")).length;
        const prints = (text.match(/\bprint\s*\(/g) || []).length;
        const loops = (text.match(/^\s*(for|while)\b/gm) || []).length;
        const conditions = (text.match(/^\s*(if|elif|else)\b/gm) || []).length;
        const functions = (text.match(/^\s*def\b/gm) || []).length;
        const hasInput = /\binput\s*\(/.test(text);

        const metricsEl = document.getElementById("editor-live-metrics");
        const constructsEl = document.getElementById("editor-live-constructs");
        const stdinBadge = document.getElementById("stdin-needed-badge");
        const stdinBox = document.getElementById("stdin-collapse-box");

        if (metricsEl) metricsEl.textContent = `${lines.length} lines (${nonEmptyLines} active) • ${text.length} chars`;
        if (constructsEl) {
            const parts = [];
            if (prints) parts.push(`${prints} print`);
            if (loops) parts.push(`${loops} loop${loops > 1 ? "s" : ""}`);
            if (conditions) parts.push(`${conditions} branch${conditions > 1 ? "es" : ""}`);
            if (functions) parts.push(`${functions} def`);
            constructsEl.textContent = parts.length ? parts.join(" • ") : "Simple script";
        }
        if (stdinBadge) stdinBadge.classList.toggle("hidden", !hasInput);
        if (stdinBox) stdinBox.classList.toggle("py-stdin-needed", hasInput);

        const detail = { lines: lines.length, nonEmptyLines, chars: text.length, prints, loops, conditions, functions, hasInput };
        try {
            localStorage.setItem("pypath_last_code_stats_v1", JSON.stringify(detail));
        } catch {
            // Ignore storage errors
        }
        window.dispatchEvent(new CustomEvent("pypath:editor-changed", { detail }));
    }

    function setEditorContent(code, sampleStdin = "") {
        clearErrorLineHighlight();
        if (editor) {
            editor.setValue(code || "");
            editor.focus();
        }
        const stdinEl = document.getElementById("compiler-stdin");
        const stdinToggle = document.getElementById("stdin-collapse-toggle");
        if (stdinEl) stdinEl.value = sampleStdin || "";
        if (stdinToggle) {
            stdinToggle.checked = Boolean(sampleStdin || (code && code.includes("input(")));
        }
        analyzeEditorCode(code || "");
    }

    function resetQuestionStarter() {
        const qPayload = readQuestionPayload();
        if (!qPayload || !qPayload.question) return;
        setEditorContent(qPayload.question.starter_code || "", qPayload.question.sample_stdin || "");
        clearOutput();
    }

    function loadCurrentQuestionSolution() {
        const qPayload = readQuestionPayload();
        if (!qPayload || !qPayload.question) return;
        setEditorContent(qPayload.question.solution_code || "", qPayload.question.sample_stdin || "");
        clearOutput();
        window.dispatchEvent(new CustomEvent("pypath:show-compiler"));
    }

    function loadPlaygroundPreset(slug, autoRun = false) {
        const presets = readPlaygroundPresets();
        const found = presets.find((p) => p.slug === slug);
        if (!found) return;
        setEditorContent(found.code || "", found.stdin || "");
        clearOutput();
        if (autoRun) runCode();
    }

    function loadBlankScratchpad() {
        setEditorContent('# Scratchpad — write any Python code below\nfor i in range(1, 6):\n    print(f"Step {i}: {i * i}")\n', "");
        clearOutput();
    }

    function loadCustomSnippet(code, sampleStdin = "", autoRun = true) {
        setEditorContent(code, sampleStdin);
        clearOutput();
        window.dispatchEvent(new CustomEvent("pypath:show-compiler"));
        if (autoRun) runCode();
    }

    function copyTextWithFeedback(text, buttonEl, defaultLabel) {
        if (!text) return;
        const applyFeedback = () => {
            if (!buttonEl) return;
            const prev = defaultLabel || buttonEl.textContent;
            buttonEl.textContent = "Copied!";
            buttonEl.classList.add("text-success");
            setTimeout(() => {
                buttonEl.textContent = prev;
                buttonEl.classList.remove("text-success");
            }, 1300);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(applyFeedback).catch(() => {});
        } else {
            const temp = document.createElement("textarea");
            temp.value = text;
            temp.style.position = "fixed";
            temp.style.opacity = "0";
            document.body.appendChild(temp);
            temp.select();
            try {
                document.execCommand("copy");
                applyFeedback();
            } catch {
                // Ignore copy errors
            }
            document.body.removeChild(temp);
        }
    }

    function copyEditorCode(buttonEl) {
        if (!editor) return;
        copyTextWithFeedback(editor.getValue(), buttonEl, "Copy");
    }

    function copyOutput(buttonEl) {
        const outEl = document.getElementById("compiler-stdout");
        const errEl = document.getElementById("compiler-stderr");
        const combined = [
            outEl && !outEl.classList.contains("hidden") ? outEl.textContent : "",
            errEl && !errEl.classList.contains("hidden") ? errEl.textContent : "",
        ].filter(Boolean).join("\n");
        if (!combined) return;
        copyTextWithFeedback(combined, buttonEl, "Copy");
    }

    function applySavedFontSize() {
        try {
            const saved = parseInt(localStorage.getItem(FONT_SIZE_KEY) || "14", 10);
            const clamped = Math.min(20, Math.max(11, isNaN(saved) ? 14 : saved));
            document.documentElement.style.setProperty("--py-editor-font-size", `${clamped}px`);
            return clamped;
        } catch {
            return 14;
        }
    }

    function adjustFontSize(delta) {
        const current = applySavedFontSize();
        const next = Math.min(20, Math.max(11, current + delta));
        try {
            localStorage.setItem(FONT_SIZE_KEY, String(next));
        } catch {
            // Ignore storage errors
        }
        document.documentElement.style.setProperty("--py-editor-font-size", `${next}px`);
        if (editor) editor.refresh();
    }

    function initEditor() {
        const textarea = document.getElementById("code-editor");
        if (!textarea || typeof CodeMirror === "undefined") return;

        applySavedFontSize();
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

        editor.on("change", () => {
            clearErrorLineHighlight();
            clearTimeout(analyzeTimer);
            analyzeTimer = setTimeout(() => analyzeEditorCode(), 120);
        });

        const qPayload = readQuestionPayload();
        const playgroundPresets = readPlaygroundPresets();
        if (qPayload && qPayload.question) {
            setEditorContent(qPayload.question.starter_code || "", qPayload.question.sample_stdin || "");
        } else if (playgroundPresets.length) {
            setEditorContent(playgroundPresets[0].code || "", playgroundPresets[0].stdin || "");
        } else {
            analyzeEditorCode("");
        }

        const drawer = document.getElementById("compiler-terminal-drawer");
        if (drawer) {
            drawer.addEventListener("transitionend", (event) => {
                if (event.propertyName === "height" && editor) {
                    editor.refresh();
                }
            });
        }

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

        syncProgressUI();

        if (root && document.getElementById("code-editor")) {
            initEditor();
            spawnWorker();
        }

        window.addEventListener("pypath:theme-changed", (event) => {
            if (!editor) return;
            const theme = event.detail && event.detail.theme === "dark" ? "dracula" : "eclipse";
            editor.setOption("theme", theme);
        });

        window.addEventListener("pypath:show-compiler", () => {
            if (!editor) return;
            setTimeout(() => editor.refresh(), 30);
        });

        // Re-sync progress & re-render topic visual whenever HTMX swaps #topic-questions-panel
        document.body.addEventListener("htmx:afterSwap", (event) => {
            if (event.target && event.target.id === "topic-questions-panel") {
                syncProgressUI();
                window.dispatchEvent(new CustomEvent("pypath:lesson-swapped"));
            }
        });
    });

    window.PyPathCompiler = {
        runCode,
        submitQuestion,
        stopCode,
        clearOutput,
        resetQuestionStarter,
        loadCurrentQuestionSolution,
        loadPlaygroundPreset,
        loadBlankScratchpad,
        loadCustomSnippet,
        copyEditorCode,
        copyOutput,
        adjustFontSize,
        getCompletedSlugs,
        getSolvedQuestions,
        refreshEditor: () => editor && setTimeout(() => editor.refresh(), 30),
    };
})();
