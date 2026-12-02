/* Runs the thesis's Python evaluators with Pyodide, off the main thread.
   Classic worker (importScripts), so it works in every current browser.
   Messages in:  {id, type: "init", base}  |  {id, type: "trace", calls}  |  {id, type: "text", text}
   Messages out: {type: "progress", step} | {id, ok, result} | {id, ok:false, error}           */
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/";
let bridge = null;
let readyPromise = null;

async function init(base) {
  postMessage({ type: "progress", step: "runtime" });
  importScripts(PYODIDE + "pyodide.js");
  const py = await loadPyodide({ indexURL: PYODIDE });

  postMessage({ type: "progress", step: "packages" });
  await py.loadPackage(["pydantic", "pyyaml"]);

  postMessage({ type: "progress", step: "code" });
  const manifest = await (await fetch(base + "manifest.json")).json();
  const root = "/home/pyodide/thesis";
  await Promise.all(manifest.files.map(async f => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error(`py/${f}: HTTP ${r.status}`);
    const text = await r.text();
    const dir = (root + "/" + f).split("/").slice(0, -1).join("/");
    py.FS.mkdirTree(dir);
    py.FS.writeFile(root + "/" + f, text);
  }));
  py.runPython(`import sys; sys.path.insert(0, "${root}")`);
  bridge = py.pyimport("site_bridge");
  postMessage({ type: "progress", step: "ready" });
}

self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    if (type === "init") {
      readyPromise ??= init(data.base);
      await readyPromise;
      postMessage({ id, ok: true, result: null });
      return;
    }
    await readyPromise;
    let out;
    if (type === "trace") out = bridge.eval_trace(JSON.stringify(data.calls));
    else if (type === "text") out = bridge.eval_text(data.text);
    else if (type === "specs") out = bridge.case_specs();
    else throw new Error("unknown request " + type);
    postMessage({ id, ok: true, result: JSON.parse(out) });
  } catch (err) {
    postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
