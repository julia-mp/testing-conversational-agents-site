import { load } from "../data.js";
import { t } from "../i18n.js";
import { el, says } from "../ui.js";
import { renderBrief } from "./shared.js";

export async function mount(host) {
  const d = await load("agree");
  let i = 0;
  const box = el("div.agree.toy", { "aria-live": "polite" });
  host.append(box);

  function show() {
    const it = d.items[i];
    const reveal = el("div.reveal");
    const yes = el("button.btn", { type: "button", onclick: () => answer("yes") }, t("common.yes"));
    const no = el("button.btn", { type: "button", onclick: () => answer("no") }, t("common.no"));
    box.replaceChildren(
      el("p.qmeta", {}, `${t("calib.q", { i: i + 1, n: d.items.length })}, ${t("calib.split")}`),
      el("div", { style: { "--c": "var(--prisma)" } }, says("agent", el("div.brief", { tabindex: "0" }, renderBrief(it.response)))),
      question(it.question),
      el("div.btnrow", {}, yes, no), reveal,
      el("p.privacy", {}, t("calib.privacy")));

    function answer(a) {
      yes.disabled = no.disabled = true;
      (a === "yes" ? yes : no).classList.add("primary");
      const n = it.humans.yes + it.humans.no;
      const dots = el("span.humans", { role: "img", "aria-label": t("calib.humans", { yes: it.humans.yes, n }) },
        ...Array.from({ length: n }, (_, k) => el("i", { class: k < it.humans.yes ? "y" : "", style: { "--k": k } }, k < it.humans.yes ? "✓" : "✕")));
      const last = i === d.items.length - 1;
      reveal.replaceChildren(
        el("p", {}, el("strong", {}, t("calib.you", { a: t(`common.${a}`) })), " ",
          t("calib.judge_said", { a: t(`common.${it.judge.answer}`) })),
        el("p.reason", {}, it.judge.reason),
        el("p", { style: { display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap" } }, dots,
          t("calib.humans", { yes: it.humans.yes, n })),
        el("div.btnrow", {}, el("button.btn.primary", { type: "button", onclick: () => { i = last ? 0 : i + 1; show(); box.querySelector("button")?.focus(); } },
          last ? t("calib.again") : t("calib.next"))));
    }
  }
  show();
}

/** The judge's question in bold, the guidance that follows it in regular weight. */
function question(text) {
  const cut = text.indexOf("? ");
  if (cut < 0) return el("p.question", {}, el("strong", {}, text));
  return el("p.question", {}, el("strong", {}, text.slice(0, cut + 1)), " ", text.slice(cut + 2));
}
