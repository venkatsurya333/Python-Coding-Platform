/* Pyodide Web Worker: runs Python, checks sample output (Run), and grades Test Cases (Submit). */

const PYODIDE_BASE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.0/full/";

importScripts(PYODIDE_BASE_URL + "pyodide.js");

let pyodideReady = null;

const PYTHON_RUNNER_SETUP = `
import builtins
import io
import os
import sys
import tempfile
import traceback

class _TeeStdout:
    def __init__(self, term_buf, pure_buf):
        self.term_buf = term_buf
        self.pure_buf = pure_buf

    def write(self, data):
        text = str(data)
        self.term_buf.write(text)
        self.pure_buf.write(text)
        return len(text)

    def flush(self):
        pass

def _pypath_exec(source, stdin_text):
    stdin_lines = stdin_text.splitlines() if stdin_text else []
    stdin_index = 0
    term_buf = io.StringIO()
    pure_buf = io.StringIO()
    stderr_buf = io.StringIO()

    def _custom_input(prompt=""):
        nonlocal stdin_index
        if prompt:
            term_buf.write(str(prompt))
        if stdin_index >= len(stdin_lines):
            raise EOFError(
                "Program called input(), but no more input lines were provided. "
                "Add values in 'Program Input (stdin)' and try again."
            )
        value = stdin_lines[stdin_index]
        stdin_index += 1
        term_buf.write(value + "\\n")
        return value

    old_stdout, old_stderr = sys.stdout, sys.stderr
    old_input = builtins.input
    sys.stdout = _TeeStdout(term_buf, pure_buf)
    sys.stderr = stderr_buf
    builtins.input = _custom_input

    namespace = {"__name__": "__main__"}
    try:
        compiled = compile(source, "<main.py>", "exec")
        exec(compiled, namespace)
    except SyntaxError as exc:
        traceback.print_exception(type(exc), exc, None, file=stderr_buf)
    except BaseException as exc:
        tb = exc.__traceback__
        if tb and tb.tb_next:
            tb = tb.tb_next
        traceback.print_exception(type(exc), exc, tb, file=stderr_buf)
    finally:
        sys.stdout = old_stdout
        sys.stderr = old_stderr
        builtins.input = old_input

    return term_buf.getvalue(), pure_buf.getvalue(), stderr_buf.getvalue(), namespace

def _pypath_run(source, stdin_text, run_check_code=""):
    term_out, pure_out, err, namespace = _pypath_exec(source, stdin_text)
    if err:
        return term_out, err, False, "Fix the Python error first."
    if not run_check_code:
        return term_out, "", True, ""
    try:
        namespace["_stdout"] = pure_out
        namespace["_source"] = source
        exec(compile(run_check_code, "<run-check>", "exec"), namespace)
        return term_out, "", True, "Sample output matched required output!"
    except AssertionError as exc:
        msg = str(exc) or "Output did not match the required sample output yet."
        return term_out, "", False, msg
    except BaseException as exc:
        return term_out, "", False, f"Sample output check note: {exc}"

def _pypath_submit_cases(source, cases):
    results = []
    orig_cwd = os.getcwd()
    with tempfile.TemporaryDirectory() as tmpdir:
        os.chdir(tmpdir)
        try:
            for idx, case in enumerate(cases):
                label = case.get("label", f"Case {idx + 1}")
                stdin_text = case.get("stdin", "") or ""
                check_code = case.get("check_code", "") or ""

                term_out, pure_out, err, namespace = _pypath_exec(source, stdin_text)
                if err:
                    results.append({
                        "index": idx,
                        "label": label,
                        "passed": False,
                        "stdout": term_out,
                        "stderr": err,
                        "message": "Runtime or syntax error during test execution.",
                    })
                    continue

                if not check_code:
                    passed = bool(pure_out.strip())
                    results.append({
                        "index": idx,
                        "label": label,
                        "passed": passed,
                        "stdout": term_out,
                        "stderr": "",
                        "message": "Passed" if passed else "No printed output.",
                    })
                    continue

                try:
                    namespace["_stdout"] = pure_out
                    namespace["_source"] = source
                    exec(compile(check_code, f"<case-{idx + 1}>", "exec"), namespace)
                    results.append({
                        "index": idx,
                        "label": label,
                        "passed": True,
                        "stdout": term_out,
                        "stderr": "",
                        "message": "Passed",
                    })
                except AssertionError as exc:
                    results.append({
                        "index": idx,
                        "label": label,
                        "passed": False,
                        "stdout": term_out,
                        "stderr": "",
                        "message": str(exc) or f"Test failed (got: {pure_out.strip()[:80]!r})",
                    })
                except BaseException as exc:
                    results.append({
                        "index": idx,
                        "label": label,
                        "passed": False,
                        "stdout": term_out,
                        "stderr": "",
                        "message": f"Check error: {exc}",
                    })
        finally:
            os.chdir(orig_cwd)
    return results
`;

async function initPyodide() {
    const pyodide = await loadPyodide({ indexURL: PYODIDE_BASE_URL });
    await pyodide.runPythonAsync(PYTHON_RUNNER_SETUP);
    const version = pyodide.runPython("import sys; sys.version.split()[0]");
    return { pyodide, version };
}

pyodideReady = initPyodide()
    .then((info) => {
        self.postMessage({ type: "ready", version: info.version });
        return info;
    })
    .catch((err) => {
        self.postMessage({
            type: "init_error",
            message: err ? String(err) : "Failed to load Pyodide.",
        });
        throw err;
    });

self.onmessage = async (event) => {
    const data = event.data;
    if (!data || (data.type !== "run" && data.type !== "submit_cases")) {
        return;
    }

    const start = performance.now();
    try {
        const { pyodide } = await pyodideReady;
        pyodide.globals.set("_pypath_source", data.code || "");

        if (data.type === "submit_cases") {
            pyodide.globals.set("_pypath_cases", pyodide.toPy(data.cases || []));
            const result = pyodide.runPython("_pypath_submit_cases(_pypath_source, _pypath_cases)");
            const jsResults = result.toJs({ dict_converter: Object.fromEntries });
            result.destroy();
            pyodide.globals.delete("_pypath_source");
            pyodide.globals.delete("_pypath_cases");

            const allPassed = jsResults.length > 0 && jsResults.every((r) => Boolean(r.passed));
            const durationMs = Math.max(1, Math.round(performance.now() - start));
            self.postMessage({
                type: "submit_result",
                id: data.id,
                questionId: data.questionId,
                levelSlug: data.levelSlug,
                topicSlug: data.topicSlug,
                allPassed,
                results: jsResults,
                durationMs,
            });
            return;
        }

        pyodide.globals.set("_pypath_stdin", data.stdin || "");
        pyodide.globals.set("_pypath_run_check", data.runCheckCode || "");
        const result = pyodide.runPython("_pypath_run(_pypath_source, _pypath_stdin, _pypath_run_check)");
        const jsResult = result.toJs();
        result.destroy();
        pyodide.globals.delete("_pypath_source");
        pyodide.globals.delete("_pypath_stdin");
        pyodide.globals.delete("_pypath_run_check");

        const durationMs = Math.max(1, Math.round(performance.now() - start));
        self.postMessage({
            type: "result",
            id: data.id,
            stdout: jsResult[0] || "",
            stderr: jsResult[1] || "",
            runCheckPassed: Boolean(jsResult[2]),
            runCheckMessage: jsResult[3] || "",
            hasRunCheck: Boolean(data.runCheckCode),
            durationMs,
        });
    } catch (err) {
        const durationMs = Math.max(1, Math.round(performance.now() - start));
        self.postMessage({
            type: data.type === "submit_cases" ? "submit_result" : "result",
            id: data.id,
            questionId: data.questionId,
            allPassed: false,
            results: [],
            stdout: "",
            stderr: err ? String(err) : "Unknown execution error.",
            durationMs,
        });
    }
};
