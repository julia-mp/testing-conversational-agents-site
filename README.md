# O agente quebrou ou só mudou?

Site do Projeto de Formatura **"Uso de Testes Automatizados para Avaliação de
Regressões Funcionais e Comportamentais em Agentes Conversacionais Baseados em
LLMs"**. Engenharia de Computação, PCS, Escola Politécnica da USP, 2026.

**Site:** https://julia-mp.github.io/testing-conversational-agents-site/

O trabalho verifica se testes automatizados conseguem perceber como um agente
baseado em LLM muda quando o modelo de linguagem ou o prompt são trocados, e
separa dois tipos de mudança:

- **Regressão funcional:** o agente passa a errar a tarefa.
- **Desvio comportamental:** o agente continua acertando, mas o comportamento
  ou o jeito de responder muda.

Para isso foi construído um framework em Python que roda os agentes e avalia as
respostas com regras automáticas, checagem das ferramentas chamadas e juízes
LLM calibrados com anotadores humanos. Ele foi aplicado a três agentes
(LedgerCore, Incident Investigator e Prisma), com 97 casos de teste. O site
conta essa história para quem nunca teve contato com o projeto.

| | |
|---|---|
| Código do framework e dos experimentos | [julia-mp/testing-conversational-agents](https://github.com/julia-mp/testing-conversational-agents) |
| Banner | [assets/Banner_PCS3860_QUADRIMESTRAL_2026_Grupo_C13.pdf](assets/Banner_PCS3860_QUADRIMESTRAL_2026_Grupo_C13.pdf) |
| Monografia (PDF) | [Monografia_PCS3860_COOP_2026_Grupo_C13.pdf](https://pcs.usp.br/pcspf/wp-content/uploads/sites/8/2026/12/Monografia_PCS3860_COOP_2026_Grupo_C13.pdf) |

**Integrante:** Julia Motta Coelho de Cerqueira Paes
**Orientador:** Prof. Dr. Higor Amario de Souza

O site está em inglês e em português; o botão EN/PT no topo troca o idioma.

---

## For developers

Static, single-page site. Plain HTML/CSS/ES modules, no build step, published
with GitHub Pages.

### Run locally

```bash
python3 -m http.server 8000    # then open http://localhost:8000
```
(Opening index.html as a file won't work: modules and fetch need http.)

### Layout

| path | what |
|---|---|
| `index.html` | page structure; copy is filled in from the strings file |
| `design/` | visual identity (`IDENTITY.md`, `tokens.css`). Only `tokens.css` is deployed |
| `css/site.css` | site styles on top of the tokens |
| `js/i18n/en.js`, `js/i18n/pt.js` | **all copy**, same keys in both. Language: `?lang=`, then the saved choice, then Portuguese (head of `index.html`) |
| `js/data.js` | the only module that loads `data/*.json` |
| `js/sections/*.js` | one module per section; each mounts on its own, so one failing doesn't break the page |
| `data/` | JSON the page reads; see `data/README.md` (real vs mock, and which files are unused) |
| `py/` | the thesis's real Python (models, deterministic evaluators, tools), copied unchanged + small shims |
| `assets/` | banner PDF, favicon |
| `tools/` | `export_data.py`, `export_results.py` (data from the thesis repo), `sync_py.sh` (Python into `py/`) |
| `docs/` | notes on how the results are presented |

`js/py/` and some files in `data/` belong to the live playground, which was cut;
they are kept but unused.

### Story

The page tells one story, documented at the top of `js/i18n/en.js`:

1. **The problem:** why an agent can't be tested like ordinary code, and the fix
2. **Break or change:** regression vs drift, on the same made-up example
3. **Agents:** the three agents the thesis tested, one real case each
4. **Evaluators:** every check the framework offers, then whether the LLM judges can be trusted
5. **Results:** what the experiment found, then limits and links

Chapters 1-2 use a made-up store chatbot, so a first-time reader meets the
ideas before the thesis's own agents.

### Updating the data

```bash
~/Documents/projects/testing-conversational-agents/.venv/bin/python tools/export_data.py
python3 tools/export_results.py
tools/sync_py.sh
```

How the page presents the results: `docs/results-site-adaptation.md`.

### Deploy

Push to `main`; `.github/workflows/pages.yml` deploys. One-time setup: repo
Settings → Pages → Source: **GitHub Actions**. All URLs are relative, so it
works under `https://<user>.github.io/<repo>/`.

## License

[MIT](LICENSE)
