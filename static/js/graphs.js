/* PyPath Original Interactive Graphs, 8-Level Concept Visuals & Batch Badges */

(function () {
    const TELEMETRY_KEY = "pypath_run_telemetry_v1";
    const COMPLETED_KEY = "pypath_completed_lessons_v1";
    const SOLVED_KEY = "pypath_solved_questions_v1";
    const MAX_RUNS = 24;

    let outputChartType = "bar";
    let lastStdout = "";
    let lastCodeStats = readSavedCodeStats();
    let loopAnimationTimer = null;

    function readSavedCodeStats() {
        try {
            const raw = localStorage.getItem("pypath_last_code_stats_v1");
            const parsed = raw ? JSON.parse(raw) : null;
            return parsed || { lines: 0, nonEmptyLines: 0, prints: 0, loops: 0, conditions: 0, functions: 0 };
        } catch {
            return { lines: 0, nonEmptyLines: 0, prints: 0, loops: 0, conditions: 0, functions: 0 };
        }
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }

    function isDarkTheme() {
        return document.documentElement.getAttribute("data-theme") === "dark";
    }

    function palette() {
        const dark = isDarkTheme();
        return {
            accent: dark ? "#818cf8" : "#4f46e5",
            accentSoft: dark ? "rgba(129, 140, 248, 0.22)" : "rgba(79, 70, 229, 0.16)",
            secondary: dark ? "#22d3ee" : "#0891b2",
            secondarySoft: dark ? "rgba(34, 211, 238, 0.20)" : "rgba(8, 145, 178, 0.14)",
            success: dark ? "#34d399" : "#10b981",
            warning: dark ? "#fbbf24" : "#d97706",
            error: dark ? "#fb7185" : "#e11d48",
            surface: dark ? "#1e293b" : "#ffffff",
            surfaceAlt: dark ? "#0f172a" : "#f1f5f9",
            border: dark ? "rgba(148, 163, 184, 0.25)" : "rgba(100, 116, 139, 0.24)",
            grid: dark ? "rgba(148, 163, 184, 0.15)" : "rgba(100, 116, 139, 0.16)",
            text: dark ? "#e2e8f0" : "#1e293b",
            muted: dark ? "#94a3b8" : "#64748b",
        };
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

    function readActiveLevelSlug() {
        const qEl = document.getElementById("question-payload-data");
        if (qEl) {
            try {
                const parsed = JSON.parse(qEl.textContent);
                if (parsed && parsed.level_slug) return parsed.level_slug;
            } catch { /* ignore */ }
        }
        const graphEl = document.getElementById("lesson-concept-graph-body");
        if (graphEl && graphEl.getAttribute("data-slug")) {
            return graphEl.getAttribute("data-slug");
        }
        return null;
    }

    function getCompletedSet() {
        try {
            const raw = localStorage.getItem(COMPLETED_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return new Set(Array.isArray(parsed) ? parsed : []);
        } catch {
            return new Set();
        }
    }

    function getSolvedSet() {
        try {
            const raw = localStorage.getItem(SOLVED_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return new Set(Array.isArray(parsed) ? parsed : []);
        } catch {
            return new Set();
        }
    }

    function getTelemetry() {
        try {
            const raw = localStorage.getItem(TELEMETRY_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveTelemetry(runs) {
        try {
            localStorage.setItem(TELEMETRY_KEY, JSON.stringify(runs.slice(-MAX_RUNS)));
        } catch {
            // Ignore storage errors
        }
    }

    function clearTelemetry() {
        saveTelemetry([]);
        renderAnalyticsSection();
        renderTelemetryMini();
    }

    /* =====================================================================
       Floating Interactive Tooltip & Confetti Burst
       ===================================================================== */
    function showTooltip(event, htmlContent) {
        const tip = document.getElementById("py-chart-tooltip");
        if (!tip) return;
        tip.innerHTML = htmlContent;
        const rect = event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
        const x = event.clientX || (rect ? rect.left + rect.width / 2 : 0);
        const y = event.clientY || (rect ? rect.top : 0);

        tip.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, x))}px`;
        tip.style.top = `${Math.max(60, y)}px`;
        tip.classList.add("is-visible");
    }

    function hideTooltip() {
        const tip = document.getElementById("py-chart-tooltip");
        if (tip) tip.classList.remove("is-visible");
    }

    function attachTooltips(container) {
        if (!container) return;
        container.querySelectorAll("[data-tip]").forEach((node) => {
            node.addEventListener("mouseenter", (e) => showTooltip(e, node.getAttribute("data-tip")));
            node.addEventListener("mousemove", (e) => showTooltip(e, node.getAttribute("data-tip")));
            node.addEventListener("mouseleave", hideTooltip);
            node.addEventListener("focus", (e) => showTooltip(e, node.getAttribute("data-tip")));
            node.addEventListener("blur", hideTooltip);
        });
    }

    function launchConfettiBurst(anchorEl) {
        if (prefersReducedMotion()) return;
        const canvas = document.getElementById("pypath-confetti-canvas");
        if (!canvas || !canvas.getContext) return;

        const ctx = canvas.getContext("2d");
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        let originX = canvas.width * 0.5;
        let originY = canvas.height * 0.3;
        if (anchorEl && anchorEl.getBoundingClientRect) {
            const r = anchorEl.getBoundingClientRect();
            originX = r.left + r.width / 2;
            originY = r.top + r.height / 2;
        }

        const colors = ["#4f46e5", "#06b6d4", "#10b981", "#f59e0b", "#ec4899"];
        const particles = Array.from({ length: 34 }, () => {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
            const speed = 3.5 + Math.random() * 6.5;
            return {
                x: originX,
                y: originY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.5,
                size: 4 + Math.random() * 4.5,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1,
                rotation: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 0.25,
                shape: Math.random() > 0.45 ? "rect" : "circle",
            };
        });

        let frame = 0;
        function tick() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            let alive = 0;
            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.22;
                p.vx *= 0.985;
                p.rotation += p.vr;
                p.alpha -= 0.018;
                if (p.alpha <= 0) continue;
                alive += 1;
                ctx.save();
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.fillStyle = p.color;
                if (p.shape === "rect") {
                    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
            frame += 1;
            if (alive > 0 && frame < 110) {
                requestAnimationFrame(tick);
            } else {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
        requestAnimationFrame(tick);
    }

    function navigateToLesson(slug) {
        if (!slug) return;
        const htmxTarget =
            document.querySelector(`[data-lesson-step="${slug}"]`) ||
            document.querySelector(`[data-lesson-pill="${slug}"]`);
        if (htmxTarget) {
            htmxTarget.click();
            window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
            return;
        }
        const pageLink = document.querySelector(`[data-lesson-link="${slug}"]`);
        if (pageLink && pageLink.getAttribute("href")) {
            window.location.href = pageLink.getAttribute("href");
        }
    }

    /* =====================================================================
       1. PER-LEVEL INTERACTIVE CONCEPT GRAPHS (Levels 1 through 8)
       ===================================================================== */
    function renderConceptGraph() {
        clearInterval(loopAnimationTimer);
        loopAnimationTimer = null;

        const container = document.getElementById("lesson-concept-graph-body");
        const modeBadge = document.getElementById("concept-graph-mode-badge");
        if (!container) return;

        const slug = container.getAttribute("data-slug") || "python-fundamentals";
        const c = palette();

        if (slug === "python-fundamentals") {
            if (modeBadge) modeBadge.textContent = "Types & Expressions";
            renderFundamentalsGraph(container, c);
        } else if (slug === "conditionals-loops") {
            if (modeBadge) modeBadge.textContent = "Decision & Loop Plot";
            renderLoopsGraph(container, c);
        } else if (slug === "strings") {
            if (modeBadge) modeBadge.textContent = "Interactive Slicing";
            renderStringsSliceGraph(container, c);
        } else if (slug === "data-structures") {
            if (modeBadge) modeBadge.textContent = "Collections Map";
            renderDataStructuresGraph(container, c);
        } else if (slug === "functions") {
            if (modeBadge) modeBadge.textContent = "Call & Return Flow";
            renderFunctionsGraph(container, c);
        } else if (slug === "intermediate-python") {
            if (modeBadge) modeBadge.textContent = "Filter-Map Pipeline";
            renderIntermediatePipelineGraph(container, c);
        } else if (slug === "advanced-python") {
            if (modeBadge) modeBadge.textContent = "OOP Hierarchy";
            renderOopGraph(container, c);
        } else if (slug === "problem-solving-dsa") {
            if (modeBadge) modeBadge.textContent = "Binary Search O(log n)";
            renderDsaGraph(container, c);
        }
    }

    function renderFundamentalsGraph(container, c) {
        const items = [
            { name: "student", val: '"Maya"', type: "str", color: "#6366f1" },
            { name: "age", val: "19", type: "int", color: "#06b6d4" },
            { name: "gpa", val: "3.85", type: "float", color: "#10b981" },
            { name: "is_active", val: "True", type: "bool", color: "#f59e0b" },
        ];
        let selected = 0;

        function draw() {
            const active = items[selected];
            container.innerHTML = `
                <div class="space-y-2.5">
                    <svg viewBox="0 0 460 126" class="w-full h-auto" role="img" aria-label="Variable bindings and type conversion map">
                        ${items.map((it, idx) => {
                            const y = 6 + idx * 29;
                            const isSel = idx === selected;
                            return `
                                <g class="py-chart-node" data-var-idx="${idx}">
                                    <rect x="10" y="${y}" width="132" height="23" rx="6" fill="${isSel ? c.accentSoft : c.surface}" stroke="${isSel ? it.color : c.border}" stroke-width="${isSel ? 1.8 : 1}"/>
                                    <text x="20" y="${y + 15}" font-size="11" font-family="ui-monospace, monospace" font-weight="600" fill="${c.text}">${escapeHtml(it.name)}</text>
                                    <path d="M 142 ${y + 11.5} C 180 ${y + 11.5}, 190 ${y + 11.5}, 228 ${y + 11.5}" fill="none" stroke="${isSel ? it.color : c.border}" stroke-width="${isSel ? 2.2 : 1.3}" class="${isSel ? "py-flow-dash" : ""}"/>
                                    <circle cx="228" cy="${y + 11.5}" r="3.2" fill="${it.color}" />
                                    <rect x="238" y="${y}" width="134" height="23" rx="6" fill="${c.surface}" stroke="${isSel ? it.color : c.border}" stroke-width="${isSel ? 1.8 : 1}"/>
                                    <text x="250" y="${y + 15}" font-size="11" font-family="ui-monospace, monospace" fill="${c.text}">${escapeHtml(it.val)}</text>
                                    <rect x="382" y="${y + 1}" width="66" height="21" rx="10" fill="${it.color}" fill-opacity="0.16" stroke="${it.color}" stroke-width="1"/>
                                    <text x="415" y="${y + 15}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="${it.color}">${escapeHtml(it.type)}</text>
                                </g>
                            `;
                        }).join("")}
                    </svg>
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-mono">type(${escapeHtml(active.name)}) == &lt;class '${escapeHtml(active.type)}'&gt;</span>
                        <span class="text-base-content/65">Click any row to inspect binding</span>
                    </div>
                </div>
            `;
            container.querySelectorAll("[data-var-idx]").forEach((el) => {
                el.addEventListener("click", () => {
                    selected = parseInt(el.getAttribute("data-var-idx"), 10);
                    draw();
                });
            });
        }
        draw();
    }

    function renderLoopsGraph(container, c) {
        const points = [
            { n: 1, total: 1 },
            { n: 2, total: 3 },
            { n: 3, total: 6 },
            { n: 4, total: 6, skipped: true },
            { n: 5, total: 11 },
            { n: 6, total: 17 },
        ];
        let step = 6;
        let playing = false;

        function draw() {
            const chartW = 430;
            const chartH = 114;
            const padL = 36;
            const padT = 22;
            const padB = 22;
            const usableW = chartW - padL - 18;
            const usableH = chartH - padT - padB;

            const visible = points.slice(0, step);
            const coords = visible.map((pt, idx) => {
                const x = padL + ((idx + 0.5) / points.length) * usableW;
                const y = padT + usableH - (pt.total / 17) * usableH;
                return { x, y, ...pt };
            });

            const polyPoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
            const current = visible[visible.length - 1] || points[0];

            container.innerHTML = `
                <div class="space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-mono">
                            n = <strong class="text-primary">${current.n}</strong> ${current.skipped ? '<span class="text-warning">(continue skipped!)</span>' : ''} &rarr; total = <strong class="text-success">${current.total}</strong>
                        </span>
                        <div class="flex items-center gap-1">
                            <button type="button" data-loop-play class="btn btn-xs btn-primary">${playing ? "Pause" : "Animate Loop"}</button>
                            <button type="button" data-loop-step class="btn btn-xs btn-ghost border border-base-300">Step +1</button>
                        </div>
                    </div>
                    <svg viewBox="0 0 460 128" class="w-full h-auto" role="img" aria-label="Loop with continue cumulative growth graph">
                        ${[0, 6, 12, 17].map((tick) => {
                            const y = padT + usableH - (tick / 17) * usableH;
                            return `
                                <line x1="${padL}" y1="${y}" x2="${chartW}" y2="${y}" stroke="${c.grid}" stroke-dasharray="3 3"/>
                                <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.muted}">${tick}</text>
                            `;
                        }).join("")}
                        ${points.map((pt, idx) => {
                            const x = padL + ((idx + 0.5) / points.length) * usableW;
                            const isShown = idx < step;
                            const h = (pt.total / 17) * usableH;
                            const y = padT + usableH - h;
                            const barFill = isShown ? (pt.skipped ? c.warning : c.accentSoft) : c.grid;
                            return `
                                <rect x="${x - 14}" y="${y}" width="28" height="${h}" rx="5" fill="${barFill}" fill-opacity="${pt.skipped ? "0.28" : "1"}" stroke="${isShown ? (pt.skipped ? c.warning : c.accent) : "transparent"}" stroke-width="1.2"/>
                                <text x="${x}" y="${chartH - 3}" text-anchor="middle" font-size="9.5" font-family="ui-monospace, monospace" fill="${isShown ? c.text : c.muted}">n=${pt.n}</text>
                            `;
                        }).join("")}
                        ${coords.length > 1 ? `<polyline points="${polyPoints}" fill="none" stroke="${c.secondary}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
                        ${coords.map((p, idx) => {
                            const isLast = idx === coords.length - 1;
                            return `
                                <circle cx="${p.x}" cy="${p.y}" r="${isLast ? 5 : 3.8}" fill="${p.skipped ? c.warning : (isLast ? c.success : c.secondary)}" stroke="${c.surface}" stroke-width="1.5"/>
                                <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="${c.text}">${p.total}</text>
                            `;
                        }).join("")}
                    </svg>
                </div>
            `;

            container.querySelector("[data-loop-play]").addEventListener("click", () => {
                if (playing) {
                    playing = false;
                    clearInterval(loopAnimationTimer);
                    loopAnimationTimer = null;
                    draw();
                    return;
                }
                playing = true;
                step = 1;
                draw();
                loopAnimationTimer = setInterval(() => {
                    step = step >= points.length ? 1 : step + 1;
                    draw();
                }, 650);
            });
            container.querySelector("[data-loop-step]").addEventListener("click", () => {
                playing = false;
                clearInterval(loopAnimationTimer);
                loopAnimationTimer = null;
                step = step >= points.length ? 1 : step + 1;
                draw();
            });
        }
        draw();
    }

    function renderStringsSliceGraph(container, c) {
        const word = "PYTHON";
        let start = 1;
        let stop = 5;

        function draw() {
            const safeStop = Math.max(start + 1, stop);
            const sliced = word.slice(start, safeStop);

            container.innerHTML = `
                <div class="space-y-2.5">
                    <div class="grid grid-cols-2 gap-3 text-xs">
                        <label class="flex flex-col gap-1">
                            <span class="flex justify-between"><span>start</span><strong class="font-mono text-primary">${start}</strong></span>
                            <input type="range" min="0" max="5" value="${start}" data-slice-start class="range range-xs range-primary"/>
                        </label>
                        <label class="flex flex-col gap-1">
                            <span class="flex justify-between"><span>stop</span><strong class="font-mono text-secondary">${safeStop}</strong></span>
                            <input type="range" min="1" max="6" value="${safeStop}" data-slice-stop class="range range-xs range-secondary"/>
                        </label>
                    </div>
                    <svg viewBox="0 0 460 98" class="w-full h-auto" role="img" aria-label="Interactive string slicing index visualizer">
                        ${word.split("").map((ch, idx) => {
                            const x = 16 + idx * 72;
                            const inSlice = idx >= start && idx < safeStop;
                            return `
                                <g>
                                    <text x="${x + 28}" y="18" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${inSlice ? c.accent : c.muted}">${idx}</text>
                                    <rect x="${x}" y="26" width="56" height="36" rx="8" fill="${inSlice ? c.accentSoft : c.surface}" stroke="${inSlice ? c.accent : c.border}" stroke-width="${inSlice ? 2 : 1}"/>
                                    <text x="${x + 28}" y="49" text-anchor="middle" font-size="15" font-weight="700" font-family="ui-monospace, monospace" fill="${inSlice ? c.accent : c.text}">${ch}</text>
                                    <text x="${x + 28}" y="80" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${c.muted}">${idx - word.length}</text>
                                </g>
                            `;
                        }).join("")}
                    </svg>
                    <div class="text-xs font-mono flex justify-between items-center">
                        <span>"PYTHON"[${start}:${safeStop}] == <strong class="text-primary">"${sliced}"</strong></span>
                        <span class="text-base-content/65 font-sans">Reversed: <code class="font-mono">${word.split("").reverse().join("")}</code></span>
                    </div>
                </div>
            `;
            container.querySelector("[data-slice-start]").addEventListener("input", (e) => {
                start = parseInt(e.target.value, 10);
                if (stop <= start) stop = Math.min(6, start + 1);
                draw();
            });
            container.querySelector("[data-slice-stop]").addEventListener("input", (e) => {
                stop = parseInt(e.target.value, 10);
                if (start >= stop) start = Math.max(0, stop - 1);
                draw();
            });
        }
        draw();
    }

    function renderDataStructuresGraph(container, c) {
        const scores = [82, 95, 78, 91];
        const dictPairs = [
            { k: '"name"', v: '"Riya"' },
            { k: '"marks"', v: "[88, 92]" },
            { k: '"grade"', v: '"A"' },
        ];
        let activeIdx = 1;

        function draw() {
            container.innerHTML = `
                <div class="space-y-2">
                    <svg viewBox="0 0 460 124" class="w-full h-auto" role="img" aria-label="List indexing and dictionary key value map">
                        <text x="10" y="16" font-size="10.5" font-weight="700" fill="${c.accent}">List Indexing (scores) &amp; Set Deduplication</text>
                        ${scores.map((item, i) => {
                            const x = 10 + i * 111;
                            const isSel = i === activeIdx;
                            return `
                                <g class="py-chart-node" data-list-idx="${i}">
                                    <text x="${x + 51}" y="31" text-anchor="middle" font-size="9.5" font-family="ui-monospace, monospace" fill="${isSel ? c.accent : c.muted}">[${i}] / [${i - 4}]</text>
                                    <rect x="${x}" y="36" width="102" height="28" rx="7" fill="${isSel ? c.accentSoft : c.surface}" stroke="${isSel ? c.accent : c.border}" stroke-width="${isSel ? 2 : 1}"/>
                                    <text x="${x + 51}" y="54" text-anchor="middle" font-size="12" font-family="ui-monospace, monospace" font-weight="700" fill="${c.text}">${item}</text>
                                </g>
                            `;
                        }).join("")}
                        <text x="10" y="84" font-size="10.5" font-weight="700" fill="${c.secondary}">Nested Dictionary (student)</text>
                        ${dictPairs.map((pair, i) => {
                            const x = 10 + i * 150;
                            return `
                                <rect x="${x}" y="91" width="142" height="26" rx="7" fill="${c.surface}" stroke="${c.secondary}" stroke-opacity="0.65"/>
                                <text x="${x + 71}" y="108" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="${c.text}">
                                    <tspan fill="${c.secondary}" font-weight="700">${escapeHtml(pair.k)}</tspan>: ${escapeHtml(pair.v)}
                                </text>
                            `;
                        }).join("")}
                    </svg>
                    <div class="text-xs font-mono text-base-content/80 flex justify-between">
                        <span>scores[${activeIdx}] == ${scores[activeIdx]}</span>
                        <span class="font-sans text-base-content/60">Click list cells to inspect index</span>
                    </div>
                </div>
            `;
            container.querySelectorAll("[data-list-idx]").forEach((el) => {
                el.addEventListener("click", () => {
                    activeIdx = parseInt(el.getAttribute("data-list-idx"), 10);
                    draw();
                });
            });
        }
        draw();
    }

    function renderFunctionsGraph(container, c) {
        let nVal = 5;

        function factorial(n) {
            let res = 1;
            for (let i = 2; i <= n; i++) res *= i;
            return res;
        }

        function draw() {
            const ans = factorial(nVal);
            container.innerHTML = `
                <div class="space-y-2.5">
                    <label class="flex items-center gap-3 text-xs">
                        <span class="font-mono shrink-0">n = <strong class="text-primary">${nVal}</strong></span>
                        <input type="range" min="1" max="6" value="${nVal}" data-fn-n class="range range-xs range-primary flex-1"/>
                    </label>
                    <svg viewBox="0 0 460 112" class="w-full h-auto" role="img" aria-label="Recursive function call and return flow">
                        <path d="M 106 56 L 140 56" stroke="${c.accent}" stroke-width="2.2" class="py-flow-dash"/>
                        <path d="M 284 56 L 318 56" stroke="${c.success}" stroke-width="2.2" class="py-flow-dash"/>

                        <rect x="8" y="20" width="98" height="72" rx="10" fill="${c.surface}" stroke="${c.border}"/>
                        <text x="57" y="44" text-anchor="middle" font-size="10" font-weight="700" fill="${c.muted}">Argument</text>
                        <text x="57" y="66" text-anchor="middle" font-size="13" font-weight="700" font-family="ui-monospace, monospace" fill="${c.text}">n = ${nVal}</text>

                        <rect x="140" y="16" width="144" height="80" rx="12" fill="${c.accentSoft}" stroke="${c.accent}" stroke-width="1.6"/>
                        <text x="212" y="38" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.accent}">factorial(${nVal})</text>
                        <text x="212" y="58" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="${c.text}">${nVal <= 1 ? "base case: 1" : `${nVal} * factorial(${nVal - 1})`}</text>
                        <text x="212" y="78" text-anchor="middle" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.muted}">${nVal} stack frame${nVal > 1 ? "s" : ""}</text>

                        <rect x="318" y="20" width="134" height="72" rx="10" fill="${c.surface}" stroke="${c.success}" stroke-width="1.8"/>
                        <text x="385" y="44" text-anchor="middle" font-size="10" font-weight="700" fill="${c.success}">Return Value</text>
                        <text x="385" y="66" text-anchor="middle" font-size="14" font-weight="700" font-family="ui-monospace, monospace" fill="${c.success}">${ans}</text>
                    </svg>
                </div>
            `;
            container.querySelector("[data-fn-n]").addEventListener("input", (e) => {
                nVal = parseInt(e.target.value, 10);
                draw();
            });
        }
        draw();
    }

    function renderIntermediatePipelineGraph(container, c) {
        let minThresh = 80;
        const students = [
            { name: "Maya", score: 88 },
            { name: "Aarav", score: 94 },
            { name: "Riya", score: 79 },
            { name: "Leo", score: 85 },
        ];

        function draw() {
            const passed = students.filter((s) => s.score >= minThresh);
            const names = passed.map((s) => s.name);

            container.innerHTML = `
                <div class="space-y-2.5">
                    <label class="flex items-center gap-3 text-xs">
                        <span class="font-mono shrink-0">filter score &gt;= <strong class="text-primary">${minThresh}</strong></span>
                        <input type="range" min="70" max="95" step="5" value="${minThresh}" data-int-thresh class="range range-xs range-primary flex-1"/>
                    </label>
                    <svg viewBox="0 0 460 112" class="w-full h-auto" role="img" aria-label="Comprehension filter and map pipeline">
                        <path d="M 122 56 L 154 56" stroke="${c.accent}" stroke-width="2.2" class="py-flow-dash"/>
                        <path d="M 294 56 L 326 56" stroke="${c.secondary}" stroke-width="2.2" class="py-flow-dash"/>

                        <rect x="8" y="16" width="114" height="80" rx="10" fill="${c.surface}" stroke="${c.border}"/>
                        <text x="65" y="34" text-anchor="middle" font-size="10" font-weight="700" fill="${c.muted}">zip(names, marks)</text>
                        ${students.map((s, i) => `
                            <text x="65" y="${49 + i * 11}" text-anchor="middle" font-size="9.5" font-family="ui-monospace, monospace" fill="${s.score >= minThresh ? c.text : c.muted}">${s.name}: ${s.score}</text>
                        `).join("")}

                        <rect x="154" y="20" width="140" height="72" rx="10" fill="${c.accentSoft}" stroke="${c.accent}" stroke-width="1.6"/>
                        <text x="224" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="${c.accent}">filter + sorted(key)</text>
                        <text x="224" y="61" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${c.text}">s &gt;= ${minThresh}</text>
                        <text x="224" y="77" text-anchor="middle" font-size="9.5" fill="${c.muted}">${passed.length} matched</text>

                        <rect x="326" y="20" width="126" height="72" rx="10" fill="${c.surface}" stroke="${c.secondary}" stroke-width="1.6"/>
                        <text x="389" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="${c.secondary}">List Output</text>
                        <text x="389" y="63" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="${c.text}">[${escapeHtml(names.slice(0, 2).join(", "))}${names.length > 2 ? ", …" : ""}]</text>
                    </svg>
                </div>
            `;
            container.querySelector("[data-int-thresh]").addEventListener("input", (e) => {
                minThresh = parseInt(e.target.value, 10);
                draw();
            });
        }
        draw();
    }

    function renderOopGraph(container, c) {
        let selected = "child";

        function draw() {
            container.innerHTML = `
                <div class="space-y-2">
                    <svg viewBox="0 0 460 124" class="w-full h-auto" role="img" aria-label="OOP inheritance and encapsulation diagram">
                        <line x1="150" y1="62" x2="206" y2="62" stroke="${c.accent}" stroke-width="2.2" class="py-flow-dash"/>
                        <polygon points="200,56 210,62 200,68" fill="${c.accent}"/>

                        <g class="py-chart-node" data-oop-sel="parent">
                            <rect x="10" y="14" width="140" height="96" rx="10" fill="${selected === "parent" ? c.accentSoft : c.surface}" stroke="${selected === "parent" ? c.accent : c.border}" stroke-width="${selected === "parent" ? 2 : 1.2}"/>
                            <text x="80" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="${c.accent}">class Account</text>
                            <line x1="20" y1="42" x2="140" y2="42" stroke="${c.grid}"/>
                            <text x="20" y="58" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.text}">+ owner</text>
                            <text x="20" y="72" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.warning}">- __balance</text>
                            <text x="20" y="90" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.secondary}">deposit(amt)</text>
                        </g>

                        <g class="py-chart-node" data-oop-sel="child">
                            <rect x="212" y="14" width="146" height="96" rx="10" fill="${selected === "child" ? c.secondarySoft : c.surface}" stroke="${selected === "child" ? c.secondary : c.border}" stroke-width="${selected === "child" ? 2 : 1.2}"/>
                            <text x="285" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="${c.secondary}">Savings(Account)</text>
                            <line x1="222" y1="42" x2="348" y2="42" stroke="${c.grid}"/>
                            <text x="222" y="58" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.text}">super().__init__()</text>
                            <text x="222" y="74" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.success}">+ add_interest()</text>
                            <text x="222" y="90" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.muted}">try / except safe</text>
                        </g>

                        <rect x="372" y="30" width="80" height="64" rx="10" fill="${c.surface}" stroke="${c.success}" stroke-width="1.4"/>
                        <text x="412" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="${c.success}">Object</text>
                        <text x="412" y="72" text-anchor="middle" font-size="9.5" font-family="ui-monospace, monospace" fill="${c.text}">acc = $750</text>
                    </svg>
                    <div class="text-xs text-base-content/75 flex justify-between">
                        <span>${selected === "parent" ? "Encapsulation hides __balance behind validated methods." : "Inheritance + Polymorphism extends parent class behavior."}</span>
                    </div>
                </div>
            `;
            container.querySelectorAll("[data-oop-sel]").forEach((el) => {
                el.addEventListener("click", () => {
                    selected = el.getAttribute("data-oop-sel");
                    draw();
                });
            });
        }
        draw();
    }

    function renderDsaGraph(container, c) {
        const arr = [4, 9, 15, 22, 31, 45, 60, 78];
        let targetIdx = 5;

        function computeSteps(targetVal) {
            let lo = 0;
            let hi = arr.length - 1;
            const visited = [];
            while (lo <= hi) {
                const mid = Math.floor((lo + hi) / 2);
                visited.push({ lo, mid, hi, val: arr[mid] });
                if (arr[mid] === targetVal) break;
                if (arr[mid] < targetVal) lo = mid + 1;
                else hi = mid - 1;
            }
            return visited;
        }

        function draw() {
            const targetVal = arr[targetIdx];
            const steps = computeSteps(targetVal);
            const last = steps[steps.length - 1];

            container.innerHTML = `
                <div class="space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span>Target: <strong class="font-mono text-primary">${targetVal}</strong> (Click any cell)</span>
                        <span class="badge badge-success badge-sm font-mono">${steps.length} step${steps.length > 1 ? "s" : ""} vs ${targetIdx + 1} linear</span>
                    </div>
                    <svg viewBox="0 0 460 88" class="w-full h-auto" role="img" aria-label="Binary search O(log n) step diagram">
                        ${arr.map((num, idx) => {
                            const x = 12 + idx * 55;
                            const isTarget = idx === targetIdx;
                            const isMid = steps.some((s) => s.mid === idx);
                            const stroke = isTarget ? c.success : (isMid ? c.accent : c.border);
                            const fill = isTarget ? c.secondarySoft : (isMid ? c.accentSoft : c.surface);
                            return `
                                <g class="py-chart-node" data-dsa-idx="${idx}">
                                    <text x="${x + 23}" y="16" text-anchor="middle" font-size="9" font-family="ui-monospace, monospace" fill="${c.muted}">[${idx}]</text>
                                    <rect x="${x}" y="22" width="46" height="34" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${isTarget || isMid ? 2 : 1}"/>
                                    <text x="${x + 23}" y="44" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace, monospace" fill="${c.text}">${num}</text>
                                    ${last && last.mid === idx ? `<text x="${x + 23}" y="72" text-anchor="middle" font-size="9" font-weight="700" fill="${c.success}">mid</text>` : ""}
                                </g>
                            `;
                        }).join("")}
                    </svg>
                </div>
            `;
            container.querySelectorAll("[data-dsa-idx]").forEach((el) => {
                el.addEventListener("click", () => {
                    targetIdx = parseInt(el.getAttribute("data-dsa-idx"), 10);
                    draw();
                });
            });
        }
        draw();
    }

    /* =====================================================================
       2. AUTO-PARSED LIVE COMPILER OUTPUT GRAPH
       ===================================================================== */
    function extractPlottableSeries(stdout) {
        if (!stdout) return [];
        const points = [];
        const lines = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

        if (lines.length === 1) {
            const listMatch = lines[0].match(/^\[([\d.,\s-]+)\]$/);
            if (listMatch) {
                const nums = listMatch[1].split(",").map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n));
                if (nums.length >= 2) {
                    return nums.slice(0, 20).map((val, idx) => ({ label: `[${idx}]`, value: val }));
                }
            }
        }

        for (const line of lines) {
            if (points.length >= 20) break;

            const eqMatch = line.match(/^(.*?)(?:=|:|->)\s*(-?\d+(?:\.\d+)?)(?:\s*(?:%|ms|pts)?)?$/i);
            if (eqMatch) {
                const rawLabel = eqMatch[1].replace(/['"]/g, "").trim();
                const val = parseFloat(eqMatch[2]);
                if (!isNaN(val)) {
                    const shortLabel = rawLabel.length > 14 ? rawLabel.slice(0, 13) + "…" : (rawLabel || `#${points.length + 1}`);
                    points.push({ label: shortLabel, value: val, fullLabel: rawLabel || line });
                    continue;
                }
            }

            if (/^-?\d+(?:\.\d+)?$/.test(line)) {
                points.push({ label: `#${points.length + 1}`, value: parseFloat(line), fullLabel: `Line ${points.length + 1}` });
                continue;
            }

            const trailMatch = line.match(/^([A-Za-z][A-Za-z0-9\s_-]{0,18})[:\s]+(-?\d+(?:\.\d+)?)$/);
            if (trailMatch) {
                const lbl = trailMatch[1].trim();
                const val = parseFloat(trailMatch[2]);
                if (!isNaN(val)) {
                    points.push({ label: lbl, value: val, fullLabel: line });
                }
            }
        }

        return points;
    }

    function setOutputChartType(type) {
        outputChartType = type === "line" ? "line" : "bar";
        const barBtn = document.getElementById("output-chart-bar-btn");
        const lineBtn = document.getElementById("output-chart-line-btn");
        if (barBtn && lineBtn) {
            barBtn.className = `btn btn-xs join-item ${outputChartType === "bar" ? "btn-primary" : "btn-ghost text-neutral-content/80"}`;
            lineBtn.className = `btn btn-xs join-item ${outputChartType === "line" ? "btn-primary" : "btn-ghost text-neutral-content/80"}`;
        }
        refreshOutputGraph();
    }

    function refreshOutputGraph() {
        const container = document.getElementById("compiler-output-graph-container");
        const badge = document.getElementById("output-graph-count-badge");
        const series = extractPlottableSeries(lastStdout);

        if (badge) {
            if (series.length >= 2) {
                badge.textContent = `${series.length} pts`;
                badge.classList.remove("hidden");
            } else {
                badge.classList.add("hidden");
            }
        }

        if (!container) return;

        if (series.length < 2) {
            container.innerHTML = `
                <div class="rounded-lg border border-neutral-content/15 bg-neutral-content/5 p-4 text-center space-y-2.5">
                    <p class="text-xs text-neutral-content/75">
                        Run Python code that prints at least 2 numeric outputs (e.g. <code class="font-mono text-cyan-300">print(f"Day {i}: {i*i}")</code>) to plot a live chart here.
                    </p>
                    <button type="button" data-plot-demo class="btn btn-xs btn-accent btn-outline">
                        Load &amp; Plot Sample Curve
                    </button>
                </div>
            `;
            const demoBtn = container.querySelector("[data-plot-demo]");
            if (demoBtn) {
                demoBtn.addEventListener("click", () => {
                    if (window.PyPathCompiler && window.PyPathCompiler.loadCustomSnippet) {
                        window.PyPathCompiler.loadCustomSnippet(
                            '# Quadratic Growth Demo\nfor x in range(1, 8):\n    print(f"x={x}: {x ** 2}")\n',
                            "",
                            true
                        );
                        window.dispatchEvent(new CustomEvent("pypath:switch-output-tab", { detail: { tab: "graph" } }));
                    }
                });
            }
            return;
        }

        const w = 540;
        const h = 152;
        const padL = 42;
        const padR = 16;
        const padT = 16;
        const padB = 28;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        const values = series.map((s) => s.value);
        const minVal = Math.min(0, ...values);
        const maxVal = Math.max(...values, 1);
        const span = Math.max(0.0001, maxVal - minVal);
        const zeroY = padT + ((maxVal - 0) / span) * plotH;

        const coords = series.map((pt, idx) => {
            const slotW = plotW / series.length;
            const cx = padL + idx * slotW + slotW / 2;
            const cy = padT + ((maxVal - pt.value) / span) * plotH;
            return { ...pt, cx, cy, slotW };
        });

        let bodySvg = "";
        if (outputChartType === "line") {
            const ptsStr = coords.map((p) => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(" ");
            const areaStr = `${coords[0].cx.toFixed(1)},${zeroY.toFixed(1)} ${ptsStr} ${coords[coords.length - 1].cx.toFixed(1)},${zeroY.toFixed(1)}`;
            bodySvg = `
                <defs>
                    <linearGradient id="py-out-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.45"/>
                        <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.02"/>
                    </linearGradient>
                </defs>
                <polygon points="${areaStr}" fill="url(#py-out-area)"/>
                <polyline points="${ptsStr}" fill="none" stroke="#22d3ee" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                ${coords.map((p, idx) => `
                    <circle cx="${p.cx}" cy="${p.cy}" r="4.5" fill="#34d399" stroke="#0f172a" stroke-width="1.5"
                            class="py-chart-node py-point-pop" style="animation-delay:${idx * 35}ms"
                            data-tip="<strong>${escapeHtml(p.fullLabel || p.label)}</strong><br/>Value: <code>${p.value}</code>"/>
                `).join("")}
            `;
        } else {
            bodySvg = coords.map((p, idx) => {
                const bw = Math.min(34, Math.max(10, p.slotW * 0.62));
                const bx = p.cx - bw / 2;
                const bh = Math.max(3, Math.abs(zeroY - p.cy));
                const by = p.value >= 0 ? p.cy : zeroY;
                return `
                    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4"
                          fill="#22d3ee" fill-opacity="0.86"
                          class="py-chart-node py-bar-grow" style="animation-delay:${idx * 30}ms"
                          data-tip="<strong>${escapeHtml(p.fullLabel || p.label)}</strong><br/>Value: <code>${p.value}</code>"/>
                `;
            }).join("");
        }

        container.innerHTML = `
            <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="Dynamic chart of Python stdout values">
                ${[0, 0.5, 1].map((frac) => {
                    const y = padT + frac * plotH;
                    const lbl = (maxVal - frac * span).toFixed(maxVal % 1 === 0 && minVal % 1 === 0 ? 0 : 1);
                    return `
                        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>
                        <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" font-family="ui-monospace, monospace" fill="rgba(255,255,255,0.58)">${lbl}</text>
                    `;
                }).join("")}
                <line x1="${padL}" y1="${zeroY}" x2="${w - padR}" y2="${zeroY}" stroke="rgba(255,255,255,0.28)"/>
                ${bodySvg}
                ${coords.map((p, idx) => {
                    if (coords.length > 11 && idx % 2 === 1) return "";
                    const cleanLbl = p.label.length > 10 ? p.label.slice(0, 9) + "…" : p.label;
                    return `<text x="${p.cx}" y="${h - 8}" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="rgba(255,255,255,0.72)">${escapeHtml(cleanLbl)}</text>`;
                }).join("")}
            </svg>
        `;
        attachTooltips(container);
    }

    /* =====================================================================
       3. PROGRESS ANALYTICS, 8 LEVEL BATCHES & COURSE COMPLETION
       ===================================================================== */
    function renderMasteryRing(completedCount, totalLessons) {
        const el = document.getElementById("analytics-mastery-ring");
        if (!el) return;
        const c = palette();
        const pct = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;
        const radius = 20;
        const circ = 2 * Math.PI * radius;
        const offset = circ * (1 - pct / 100);

        el.innerHTML = `
            <div class="relative w-14 h-14 flex items-center justify-center" title="${pct}% levels completed">
                <svg viewBox="0 0 52 52" class="w-14 h-14 -rotate-90">
                    <circle cx="26" cy="26" r="${radius}" fill="none" stroke="${c.grid}" stroke-width="5"/>
                    <circle cx="26" cy="26" r="${radius}" fill="none" stroke="${pct === 100 ? c.success : c.accent}" stroke-width="5"
                            stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" class="py-svg-draw"/>
                </svg>
                <span class="absolute text-[11px] font-bold font-mono">${pct}%</span>
            </div>
        `;
    }

    function renderCurriculumCurve() {
        const container = document.getElementById("analytics-curriculum-chart");
        if (!container) return;

        const meta = readCurriculumMeta();
        if (!meta.length) return;

        const completed = getCompletedSet();
        const activeSlug = readActiveLevelSlug() || meta[0].slug;
        const c = palette();

        renderMasteryRing(completed.size, meta.length);

        const w = 440;
        const h = 186;
        const padL = 46;
        const padR = 20;
        const padT = 22;
        const padB = 34;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const maxMin = Math.max(...meta.map((m) => m.minutes || 8), 14);

        const pts = meta.map((lesson, idx) => {
            const x = padL + (meta.length > 1 ? (idx / (meta.length - 1)) * plotW : plotW / 2);
            const y = padT + plotH - ((lesson.minutes || 8) / (maxMin + 2)) * plotH;
            return { ...lesson, x, y, done: completed.has(lesson.slug), active: lesson.slug === activeSlug };
        });

        let pathD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const cx = ((p0.x + p1.x) / 2).toFixed(1);
            pathD += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }
        const areaD = `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${padT + plotH} L ${pts[0].x.toFixed(1)} ${padT + plotH} Z`;

        container.innerHTML = `
            <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="8-Level curriculum progress curve">
                <defs>
                    <linearGradient id="py-cur-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.28"/>
                        <stop offset="100%" stop-color="${c.accent}" stop-opacity="0.02"/>
                    </linearGradient>
                </defs>
                ${[4, 8, 12, 16].map((mins) => {
                    const y = padT + plotH - (mins / (maxMin + 2)) * plotH;
                    return `
                        <line x1="30" y1="${y}" x2="${w - 10}" y2="${y}" stroke="${c.grid}" stroke-dasharray="3 3"/>
                        <text x="24" y="${y + 3}" text-anchor="end" font-size="9" font-family="ui-monospace, monospace" fill="${c.muted}">${mins}m</text>
                    `;
                }).join("")}
                <path d="${areaD}" fill="url(#py-cur-grad)"/>
                <path d="${pathD}" fill="none" stroke="${c.accent}" stroke-width="2.4" stroke-linecap="round"/>
                ${pts.map((p) => {
                    const nodeColor = p.done ? c.success : (p.active ? c.secondary : c.accent);
                    const statusLbl = p.done ? "Batch Earned" : (p.active ? "Current" : "Upcoming");
                    const pulseRing = p.active && !prefersReducedMotion()
                        ? `<circle cx="${p.x}" cy="${p.y}" r="11" fill="${c.secondary}" fill-opacity="0.22" pointer-events="none"><animate attributeName="r" values="8;13;8" dur="2.2s" repeatCount="indefinite"/></circle>`
                        : (p.active ? `<circle cx="${p.x}" cy="${p.y}" r="10.5" fill="${c.secondary}" fill-opacity="0.22" pointer-events="none"/>` : "");
                    return `
                        <g class="py-chart-node" data-jump-slug="${escapeHtml(p.slug)}" tabindex="0"
                           data-tip="<strong>Level ${p.number}: ${escapeHtml(p.short_title)}</strong><br/>~${p.minutes} min • ${statusLbl}<br/><em>Click to open Level</em>">
                            <circle cx="${p.x}" cy="${p.y}" r="16" fill="transparent" pointer-events="all"/>
                            ${pulseRing}
                            <circle cx="${p.x}" cy="${p.y}" r="${p.active ? 6.5 : 5.2}" fill="${nodeColor}" stroke="${c.surface}" stroke-width="2"/>
                            <text x="${p.x}" y="${h - 10}" text-anchor="middle" font-size="9.5" font-weight="${p.active ? "700" : "500"}" fill="${p.active ? c.accent : c.muted}">L${p.number}</text>
                        </g>
                    `;
                }).join("")}
            </svg>
        `;
        attachTooltips(container);
        container.onclick = (e) => {
            const node = e.target && e.target.closest ? e.target.closest("[data-jump-slug]") : null;
            if (!node) return;
            hideTooltip();
            navigateToLesson(node.getAttribute("data-jump-slug"));
        };
        container.querySelectorAll("[data-jump-slug]").forEach((node) => {
            node.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    hideTooltip();
                    navigateToLesson(node.getAttribute("data-jump-slug"));
                }
            });
        });
    }

    function renderRuntimeSvg(runs, { compact = false } = {}) {
        const c = palette();
        const slice = runs.slice(compact ? -10 : -14);
        if (!slice.length) {
            return `
                <div class="rounded-lg border border-dashed ${compact ? "border-neutral-content/20 text-neutral-content/65" : "border-base-300 text-base-content/60"} p-5 text-center text-xs">
                    Click <strong>Run</strong> in the Python compiler to record live execution speeds and success metrics.
                </div>
            `;
        }

        const w = compact ? 500 : 380;
        const h = compact ? 132 : 186;
        const padL = 38;
        const padR = 12;
        const padT = 16;
        const padB = 26;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        const maxMs = Math.max(...slice.map((r) => r.durationMs || 1), 20);
        const slotW = plotW / slice.length;

        const bars = slice.map((r, idx) => {
            const bw = Math.min(28, Math.max(8, slotW * 0.62));
            const cx = padL + idx * slotW + slotW / 2;
            const bx = cx - bw / 2;
            const bh = Math.max(4, ((r.durationMs || 1) / maxMs) * plotH);
            const by = padT + plotH - bh;
            const fill = r.hasError ? c.error : (compact ? "#34d399" : c.secondary);
            return { ...r, idx: runs.length - slice.length + idx + 1, cx, bx, bw, by, bh, fill };
        });

        const linePts = bars.map((b) => `${b.cx.toFixed(1)},${b.by.toFixed(1)}`).join(" ");
        const axisTextColor = compact ? "rgba(255,255,255,0.65)" : c.muted;
        const gridColor = compact ? "rgba(255,255,255,0.12)" : c.grid;

        return `
            <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="Execution runtime history chart">
                ${[0, 0.5, 1].map((frac) => {
                    const y = padT + frac * plotH;
                    const lbl = Math.round(maxMs * (1 - frac));
                    return `
                        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${gridColor}" stroke-dasharray="3 3"/>
                        <text x="${padL - 5}" y="${y + 3}" text-anchor="end" font-size="9" font-family="ui-monospace, monospace" fill="${axisTextColor}">${lbl}ms</text>
                    `;
                }).join("")}
                ${bars.map((b, i) => `
                    <rect x="${b.bx}" y="${b.by}" width="${b.bw}" height="${b.bh}" rx="4" fill="${b.fill}" fill-opacity="0.82"
                          class="py-chart-node py-bar-grow" style="animation-delay:${i * 25}ms"
                          data-tip="<strong>Run #${b.idx}</strong> (${escapeHtml(b.shortTitle || b.slug)})<br/>Time: <code>${b.durationMs} ms</code> • ${b.hasError ? "Error" : "Success"}"/>
                    <text x="${b.cx}" y="${h - 7}" text-anchor="middle" font-size="9" font-family="ui-monospace, monospace" fill="${axisTextColor}">#${b.idx}</text>
                `).join("")}
                ${bars.length > 1 ? `<polyline points="${linePts}" fill="none" stroke="${c.accent}" stroke-width="1.8" stroke-opacity="0.7"/>` : ""}
            </svg>
        `;
    }

    function renderRuntimeChart() {
        const container = document.getElementById("analytics-runtime-chart");
        const avgBadge = document.getElementById("analytics-avg-speed-badge");
        const runs = getTelemetry();

        if (avgBadge) {
            if (runs.length) {
                const avg = Math.round(runs.reduce((sum, r) => sum + (r.durationMs || 0), 0) / runs.length);
                avgBadge.textContent = `${avg} ms avg`;
            } else {
                avgBadge.textContent = "-- ms avg";
            }
        }

        if (container) {
            container.innerHTML = renderRuntimeSvg(runs, { compact: false });
            attachTooltips(container);
        }
    }

    function renderTelemetryMini() {
        const container = document.getElementById("compiler-telemetry-container");
        if (!container) return;
        const runs = getTelemetry();
        const passCount = runs.filter((r) => !r.hasError).length;
        const rate = runs.length ? Math.round((passCount / runs.length) * 100) : 100;

        container.innerHTML = `
            <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-content/80">
                    <span>Total Runs: <strong class="text-white font-mono">${runs.length}</strong></span>
                    <span>Success Rate: <strong class="text-emerald-300 font-mono">${runs.length ? rate + "%" : "--"}</strong></span>
                </div>
                ${renderRuntimeSvg(runs, { compact: true })}
            </div>
        `;
        attachTooltips(container);
    }

    function renderActivityChart() {
        const container = document.getElementById("analytics-activity-chart");
        if (!container) return;

        const meta = readCurriculumMeta();
        const runs = getTelemetry();
        const c = palette();

        const countsBySlug = {};
        for (const r of runs) {
            countsBySlug[r.slug] = (countsBySlug[r.slug] || 0) + 1;
        }

        const topTopics = meta
            .map((m) => ({ label: `L${m.number} ${m.short_title}`, count: countsBySlug[m.slug] || 0, slug: m.slug }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 4);

        const maxCount = Math.max(...topTopics.map((t) => t.count), 1);

        const codeBars = [
            { label: "Lines", val: lastCodeStats.lines || 0, color: c.accent },
            { label: "Prints", val: lastCodeStats.prints || 0, color: c.secondary },
            { label: "Loops", val: lastCodeStats.loops || 0, color: c.success },
            { label: "Funcs", val: lastCodeStats.functions || 0, color: c.warning },
        ];

        container.innerHTML = `
            <div class="space-y-3">
                <div class="space-y-1.5">
                    <div class="text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Most Practiced Levels</div>
                    <svg viewBox="0 0 300 98" class="w-full h-auto" role="img" aria-label="Runs per level horizontal bar chart">
                        ${topTopics.map((t, i) => {
                            const y = 4 + i * 24;
                            const bw = t.count > 0 ? Math.max(12, (t.count / maxCount) * 124) : 0;
                            const displayLbl = t.label.length > 18 ? t.label.slice(0, 17) + "…" : t.label;
                            return `
                                <g class="py-chart-node" data-tip="<strong>${escapeHtml(t.label)}</strong><br/>${t.count} run${t.count === 1 ? "" : "s"}">
                                    <text x="2" y="${y + 13}" font-size="9.5" fill="${c.text}">${escapeHtml(displayLbl)}</text>
                                    <rect x="136" y="${y + 3}" width="128" height="12" rx="6" fill="${c.grid}"/>
                                    ${bw > 0 ? `<rect x="136" y="${y + 3}" width="${bw}" height="12" rx="6" fill="${c.accent}" fill-opacity="0.9"/>` : ""}
                                    <text x="276" y="${y + 13}" font-size="10" font-family="ui-monospace, monospace" font-weight="700" fill="${c.text}">${t.count}</text>
                                </g>
                            `;
                        }).join("")}
                    </svg>
                </div>

                <div class="pt-2 border-t border-base-300/80">
                    <div class="text-[11px] font-semibold uppercase tracking-wider text-base-content/60 mb-1.5">Active Code Structure</div>
                    <div class="grid grid-cols-4 gap-1.5 text-center">
                        ${codeBars.map((b) => `
                            <div class="rounded-lg bg-base-200/80 border border-base-300/70 py-1.5 px-1">
                                <div class="text-sm font-bold font-mono" style="color:${b.color}">${b.val}</div>
                                <div class="text-[10px] text-base-content/65">${b.label}</div>
                            </div>
                        `).join("")}
                    </div>
                </div>
            </div>
        `;
        attachTooltips(container);
    }

    function renderLevelBatchesGrid() {
        const grid = document.getElementById("level-badges-grid");
        const counter = document.getElementById("batches-earned-counter");
        const completionCard = document.getElementById("course-completion-card");
        const completionBadge = document.getElementById("course-completion-badge");
        const completionTitle = document.getElementById("course-completion-title");
        const completionSubtitle = document.getElementById("course-completion-subtitle");

        const meta = readCurriculumMeta();
        const completed = getCompletedSet();
        const solved = getSolvedSet();
        const totalLevels = meta.length || 8;
        const earnedCount = meta.filter((m) => completed.has(m.slug)).length;
        const courseDone = earnedCount >= totalLevels && totalLevels > 0;

        if (counter) {
            counter.textContent = `${earnedCount} / ${totalLevels} Earned`;
            counter.classList.toggle("badge-success", courseDone);
            counter.classList.toggle("badge-primary", !courseDone);
        }

        if (completionCard && completionBadge && completionTitle && completionSubtitle) {
            completionCard.classList.toggle("border-success", courseDone);
            if (courseDone) {
                completionBadge.className = "badge badge-success badge-sm font-semibold";
                completionBadge.textContent = "Python Course Completed!";
                completionTitle.textContent = "Congratulations — All 8 Level Batches Earned!";
                completionSubtitle.textContent = "You completed Python Fundamentals through Problem Solving & DSA across all 8 levels.";
            } else {
                completionBadge.className = "badge badge-primary badge-sm font-medium";
                completionBadge.textContent = `${earnedCount} of ${totalLevels} Batches Earned`;
                completionTitle.textContent = "Level Batches & Learning Graphs";
                completionSubtitle.textContent = "Earn all 8 Level Batches (Fundamentals through DSA) to complete the Python course, and inspect your real-time execution graphs below.";
            }
        }

        if (!grid) return;
        const c = palette();
        const batchColors = ["#4f46e5", "#0891b2", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#059669"];

        grid.innerHTML = meta.map((lvl, idx) => {
            const earned = completed.has(lvl.slug);
            const qIds = Array.isArray(lvl.question_ids) ? lvl.question_ids : [];
            const solvedCount = qIds.filter((id) => solved.has(id)).length;
            const totalQ = lvl.question_count || qIds.length || 4;
            const color = batchColors[idx % batchColors.length];

            return `
                <a href="/lessons/${escapeHtml(lvl.slug)}/"
                   data-batch-card-link="${escapeHtml(lvl.slug)}"
                   class="rounded-xl border p-3.5 transition-all flex items-start gap-3 ${earned ? "border-success/55 bg-success/10 shadow-sm" : "border-base-300/80 bg-base-200/40 hover:border-primary/40"}">
                    <div class="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center border"
                         style="background:${earned ? color : c.surfaceAlt}; border-color:${earned ? color : c.border}; color:${earned ? "#ffffff" : c.muted}">
                        <svg viewBox="0 0 36 36" class="w-7 h-7" fill="none" aria-hidden="true">
                            <polygon points="18,3 31,10.5 31,25.5 18,33 5,25.5 5,10.5" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.12"/>
                            <text x="18" y="22" text-anchor="middle" font-size="12" font-weight="800" font-family="ui-monospace, monospace" fill="currentColor">L${lvl.number}</text>
                        </svg>
                    </div>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-xs font-bold truncate">${escapeHtml(lvl.badge_name)}</span>
                            <span class="badge badge-xs ${earned ? "badge-success" : "badge-ghost"}">${earned ? "Earned" : "Locked"}</span>
                        </div>
                        <div class="text-[11px] text-base-content/70 truncate mt-0.5">${escapeHtml(lvl.short_title)}</div>
                        <div class="text-[11px] font-mono text-base-content/60 mt-1">${solvedCount}/${totalQ} Qs solved</div>
                    </div>
                </a>
            `;
        }).join("");

        // Ensure links match rendered checklist links (works cleanly in both Django and static builds)
        grid.querySelectorAll("[data-batch-card-link]").forEach((cardLink) => {
            const slug = cardLink.getAttribute("data-batch-card-link");
            const checklistLink = document.querySelector(`[data-lesson-link="${slug}"]`);
            if (checklistLink && checklistLink.getAttribute("href")) {
                cardLink.setAttribute("href", checklistLink.getAttribute("href"));
            }
        });
    }

    function renderProgressBadgesAndChecklist() {
        const badgesGrid = document.getElementById("progress-badges-grid");
        const completed = getCompletedSet();
        const solved = getSolvedSet();
        const runs = getTelemetry();
        const cleanRuns = runs.filter((r) => !r.hasError).length;
        const meta = readCurriculumMeta();
        const total = meta.length || 8;
        const totalQuestions = meta.reduce((acc, m) => acc + (m.question_count || 0), 0) || 168;

        document.querySelectorAll("[data-progress-status]").forEach((badge) => {
            const slug = badge.getAttribute("data-progress-status");
            const isDone = completed.has(slug);
            badge.textContent = isDone ? "Batch Earned" : "To Do";
            badge.classList.remove("badge-success", "badge-ghost");
            badge.classList.add(isDone ? "badge-success" : "badge-ghost");
        });

        renderLevelBatchesGrid();

        if (!badgesGrid) return;

        const badges = [
            { title: "First Solve", desc: "Pass all test cases on 1 question", unlocked: solved.size >= 1 },
            { title: "First Batch", desc: "Complete every topic in 1 level", unlocked: completed.size >= 1 },
            { title: "Clean Coder", desc: "Achieve 3 error-free runs", unlocked: cleanRuns >= 3 },
            { title: "Problem Solver", desc: "Solve 20+ coding questions", unlocked: solved.size >= 20 },
            { title: "Halfway Hero", desc: "Earn 4 out of 8 Level Batches", unlocked: completed.size >= Math.ceil(total / 2) },
            { title: "Course Completed", desc: "Earn all 8 Level Batches (" + totalQuestions + " Qs)", unlocked: completed.size >= total },
        ];

        badgesGrid.innerHTML = badges.map((b) => `
            <div class="rounded-xl border p-3 transition-all ${b.unlocked ? "border-success/50 bg-success/10" : "border-base-300/70 bg-base-200/40 opacity-70"}">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-xs sm:text-sm">${escapeHtml(b.title)}</span>
                    <span class="badge badge-xs ${b.unlocked ? "badge-success" : "badge-ghost"}">${b.unlocked ? "Unlocked" : "Locked"}</span>
                </div>
                <p class="text-[11px] text-base-content/70 mt-1">${escapeHtml(b.desc)}</p>
            </div>
        `).join("");
    }

    function updateSummaryBadges() {
        const runs = getTelemetry();
        const completed = getCompletedSet();
        const meta = readCurriculumMeta();
        const total = meta.length || 8;
        const pct = Math.round((completed.size / total) * 100);

        const navRunBadge = document.getElementById("nav-run-badge");
        if (navRunBadge) {
            navRunBadge.textContent = `${runs.length} run${runs.length === 1 ? "" : "s"}`;
        }

        const summaryPill = document.getElementById("analytics-summary-pill");
        if (summaryPill) {
            summaryPill.textContent = `${pct}% Mastery • ${runs.length} Run${runs.length === 1 ? "" : "s"}`;
        }
    }

    function renderAnalyticsSection() {
        updateSummaryBadges();
        renderCurriculumCurve();
        renderRuntimeChart();
        renderActivityChart();
        renderProgressBadgesAndChecklist();
    }

    /* =====================================================================
       Lifecycle & Event Listeners
       ===================================================================== */
    document.addEventListener("DOMContentLoaded", () => {
        renderConceptGraph();
        refreshOutputGraph();
        renderAnalyticsSection();
        renderTelemetryMini();

        window.addEventListener("pypath:theme-changed", () => {
            renderConceptGraph();
            refreshOutputGraph();
            renderAnalyticsSection();
            renderTelemetryMini();
        });

        window.addEventListener("pypath:lesson-swapped", () => {
            renderConceptGraph();
            renderCurriculumCurve();
        });

        window.addEventListener("pypath:progress-updated", (event) => {
            const detail = event.detail || {};
            if (detail.newlyCompleted) {
                launchConfettiBurst(detail.anchorEl);
            }
            renderAnalyticsSection();
        });

        window.addEventListener("pypath:questions-updated", () => {
            renderAnalyticsSection();
        });

        window.addEventListener("pypath:editor-changed", (event) => {
            if (event.detail) {
                lastCodeStats = event.detail;
                renderActivityChart();
            }
        });

        window.addEventListener("pypath:run-complete", (event) => {
            const d = event.detail || {};
            lastStdout = d.stdout || "";

            const runs = getTelemetry();
            runs.push({
                slug: d.slug || "scratchpad",
                shortTitle: d.shortTitle || "Scratchpad",
                durationMs: d.durationMs || 1,
                hasError: Boolean(d.hasError),
                stdoutLines: lastStdout ? lastStdout.split(/\r?\n/).filter(Boolean).length : 0,
                timestamp: d.timestamp || Date.now(),
            });
            saveTelemetry(runs);

            refreshOutputGraph();
            renderAnalyticsSection();
            renderTelemetryMini();
        });

        window.addEventListener("pypath:output-cleared", () => {
            lastStdout = "";
            refreshOutputGraph();
        });
    });

    window.PyPathGraphs = {
        refreshConceptGraph: renderConceptGraph,
        refreshOutputGraph,
        refreshTelemetryMini: renderTelemetryMini,
        setOutputChartType,
        clearTelemetry,
        navigateToLesson,
    };
})();
