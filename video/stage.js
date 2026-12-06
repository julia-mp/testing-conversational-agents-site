// Stage for the video scenes: one 1920x1080 screen per scene, advanced with the keyboard,
// one visual step per key press. The scene's look is a pure function of its step number,
// so going back works and a retake can start from any step (the URL hash is "#<id>/<step>").
//
// Keys: → Space PageDown Enter: next step (past the last one: next scene)
//       ← PageUp: previous step        Home: step 0     0-9: scene by position
// URL:  ?hud=1 shows scene and step in a corner (off for recording)
//       ?theme=dark switches the page theme (light by default, like the site's toys)
//
// Scene contract, one module per scene in scenes/ (default export):
//   { id: "c1", label: "…", steps: 4, css: "c1.css" (optional, relative to scenes/),
//     mount(root) -> render(step) }
// mount builds the scene once inside `root`; render(step) puts it in the state of `step`
// (0 = the first screen). Any element with data-from="k" is shown from step k on, by the
// stage, so simple reveals need no code in render.
import { loadStrings } from "../js/i18n.js";

// Order of the video. A scene whose file is missing is skipped, so scenes can be built one
// at a time.
const ORDER = ["c0-opening", "c1-compare", "c5-evaluators", "c2-judges", "c3-experiments", "c4-results"];

const stage = document.getElementById("stage");
const hud = document.getElementById("hud");
const params = new URLSearchParams(location.search);
if (params.get("theme") === "dark") document.documentElement.dataset.theme = "dark";
hud.hidden = params.get("hud") !== "1";

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.setProperty("--scale", String(s));
}

function addCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href }));
}

// Scenes and their CSS are fetched fresh on every load, so an edited scene shows on a plain
// reload instead of a stale cached copy.
const FRESH = `?v=${Date.now()}`;

async function loadScenes() {
  const out = [];
  for (const name of ORDER) {
    try {
      const mod = (await import(`./scenes/${name}.js${FRESH}`)).default;
      if (mod.css) addCss(`scenes/${mod.css}${FRESH}`);
      out.push(mod);
    } catch (e) {
      if (!String(e).includes("Failed to fetch")) console.error(name, e);
    }
  }
  return out;
}

async function boot() {
  await loadStrings();
  const scenes = await loadScenes();
  if (!scenes.length) { stage.textContent = "nenhuma cena em video/scenes/"; return; }
  await document.fonts?.ready;

  let si = -1, step = 0, render = null;

  const show = (i, k) => {
    i = Math.max(0, Math.min(scenes.length - 1, i));
    const sc = scenes[i];
    k = Math.max(0, Math.min(sc.steps - 1, k));
    if (i !== si) {
      stage.replaceChildren();
      stage.dataset.scene = sc.id;
      const root = document.createElement("section");
      root.className = `scene scene-${sc.id}`;
      stage.append(root);
      render = sc.mount(root);
      si = i;
    }
    step = k;
    render?.(k);
    stage.querySelectorAll("[data-from]").forEach(n => n.classList.toggle("shown", k >= +n.dataset.from));
    history.replaceState(null, "", `${location.search}#${sc.id}/${k}`);
    hud.textContent = `${sc.id} · ${k + 1}/${sc.steps}`;
  };

  const next = () => (step + 1 < scenes[si].steps ? show(si, step + 1) : si + 1 < scenes.length && show(si + 1, 0));
  const prev = () => (step > 0 ? show(si, step - 1) : si > 0 && show(si - 1, scenes[si - 1].steps - 1));

  addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (["ArrowRight", " ", "PageDown", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
    else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === "Home") show(si, 0);
    else if (/^[0-9]$/.test(e.key)) show(+e.key, 0);
  });
  addEventListener("resize", fit);
  fit();

  const [id, k] = location.hash.slice(1).split("/");
  const at = scenes.findIndex(s => s.id === id);
  show(at < 0 ? 0 : at, +k || 0);
}

boot();
