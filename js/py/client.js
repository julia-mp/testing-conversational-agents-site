// Page side of the Python worker. One worker for the whole page.
// Sections call `evaluate(type, payload)`; it waits for the runtime.
import { t } from "../i18n.js";
import { el } from "../ui.js";

let worker = null, seq = 0;
const pending = new Map();
const listeners = new Set();
export const state = { step: "idle", error: null };
let resolveReady, rejectReady;
const ready = new Promise((res, rej) => { resolveReady = res; rejectReady = rej; });
ready.catch(() => {});

/** Subscribe to state changes; called immediately with the current state. */
export function onState(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn); }
function setState(patch) { Object.assign(state, patch); listeners.forEach(fn => fn(state)); renderStatus(); }

export function startPython() {
  if (worker) return ready;
  setState({ step: "runtime" });
  try {
    worker = new Worker(new URL("./worker.js", import.meta.url));
  } catch (err) {
    setState({ step: "failed", error: String(err) }); rejectReady(err); return ready;
  }
  worker.onmessage = ({ data }) => {
    if (data.type === "progress") { setState({ step: data.step }); return; }
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
  };
  worker.onerror = e => { setState({ step: "failed", error: e.message || "worker error" }); rejectReady(e); };
  const base = new URL("../../py/", import.meta.url).href;
  call("init", { base }).then(resolveReady, err => { setState({ step: "failed", error: err.message }); rejectReady(err); });
  return ready;
}

function call(type, payload) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, type, ...payload });
  });
}

/** Run an evaluation. Starts the runtime if needed, then waits for it. */
export async function evaluate(type, payload) {
  startPython();
  await ready;
  return call(type, payload);
}

function renderStatus() {
  const box = document.getElementById("py-status");
  if (!box) return;
  const s = state.step;
  box.dataset.state = s === "ready" ? "ready" : s === "failed" ? "failed" : "loading";
  if (s === "ready") box.replaceChildren(el("i.tok", { "data-s": "pass", "aria-hidden": "true" }), t("play.ready"));
  else if (s === "failed") box.replaceChildren(el("i.tok", { "data-s": "error", "aria-hidden": "true" }), t("play.failed", { msg: state.error }));
  else box.replaceChildren(el("span.spinner", { "aria-hidden": "true" }),
    el("span", {}, el("strong", {}, t("play.loading")), " ", t("play.loading_detail", { step: t(`play.steps.${s === "idle" ? "runtime" : s}`) })));
}
// show the loading state as soon as this module is imported
queueMicrotask(renderStatus);
