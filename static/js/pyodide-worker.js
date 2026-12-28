/* Pyodide Web Worker: executes Python off the main UI thread. */

const PYODIDE_BASE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.0/full/";

importScripts(PYODIDE_BASE_URL + "pyodide.js");

let pyodideReady = null;

const PYTHON_RUNNER_SETUP = `
import builtins
import io
import sys
import traceback

def _pypath_run(source, stdin_text):
    stdin_lines = stdin_text.splitlines() if stdin_text else []
    stdin_index = 0
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()

    def _custom_input(prompt=""):
        nonlocal stdin_index
        if prompt:
            stdout_buf.write(str(prompt))
        if stdin_index >= len(stdin_lines):
            raise EOFError(
                "Program called input(), but no more input lines were provided. "
                "Add values in the 'Program Input (stdin)' box below the editor and click Run again."
            )
        value = stdin_lines[stdin_index]
        stdin_index += 1
        stdout_buf.write(value + "\\n")
        return value

    old_stdout, old_stderr = sys.stdout, sys.stderr
    old_input = builtins.input
    sys.stdout = stdout_buf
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

    return stdout_buf.getvalue(), stderr_buf.getvalue()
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
    if (!data || data.type !== "run") {
        return;
    }

    const start = performance.now();
    try {
        const { pyodide } = await pyodideReady;
        pyodide.globals.set("_pypath_source", data.code || "");
        pyodide.globals.set("_pypath_stdin", data.stdin || "");

        const result = pyodide.runPython("_pypath_run(_pypath_source, _pypath_stdin)");
        const jsResult = result.toJs();
        result.destroy();
        pyodide.globals.delete("_pypath_source");
        pyodide.globals.delete("_pypath_stdin");

        const durationMs = Math.max(1, Math.round(performance.now() - start));
        self.postMessage({
            type: "result",
            id: data.id,
            stdout: jsResult[0] || "",
            stderr: jsResult[1] || "",
            durationMs,
        });
    } catch (err) {
        const durationMs = Math.max(1, Math.round(performance.now() - start));
        self.postMessage({
            type: "result",
            id: data.id,
            stdout: "",
            stderr: err ? String(err) : "Unknown execution error.",
            durationMs,
        });
    }
};
