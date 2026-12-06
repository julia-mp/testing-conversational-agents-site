// C0 - opening (video part 0): title, author, school. One step.
import { t } from "../../js/i18n.js";
import { el } from "../../js/ui.js";

// The thesis title leads; the site's question is the subtitle. Author and advisor are not in the site copy.
const AUTHOR = "Julia Motta";
const ADVISOR = "Orientação: Prof. Higor Amario de Souza";

export default {
  id: "c0",
  label: "Abertura",
  steps: 1,
  css: "c0-opening.css",
  mount(root) {
    root.append(
      el("div.c0", {},
        el("img.c0-logo", { src: "../assets/favicon.svg", alt: "" }),
        el("h1.c0-title", {}, t("limits.pt_title").replace(/^Título:\s*/, "")),
        el("p.c0-sub", {}, t("problem.title")),
        el("div.c0-meta", {},
          el("p.c0-author", {}, AUTHOR),
          el("p", {}, ADVISOR),
          el("p", {}, t("limits.footer")))));
    return () => {};
  },
};
