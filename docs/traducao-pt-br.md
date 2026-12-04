# Tradução para português do Brasil: notas para revisão

Todo o texto em português está em `js/i18n/pt.js`, com as mesmas chaves de
`en.js`. Para ver: `python3 -m http.server` na pasta do site e abrir
`http://localhost:8000/?lang=pt` (ou clicar no botão **PT** no topo).

## Como o idioma é escolhido

1. `?lang=pt` ou `?lang=en` na URL (também salva a escolha);
2. senão, a última escolha do visitante (salva no navegador);
3. senão, português: quem abre o site pela primeira vez vê a versão em
   português, seja qual for o idioma do navegador.

O botão no topo mostra o *outro* idioma (EN na versão em português, PT na
versão em inglês) e recarrega a página.

## O que ficou em inglês, de propósito

Tudo o que vem dos dados, porque é o que foi executado de fato:

- prompts completos, arquivos de casos de teste (YAML), descrições das
  ferramentas do Incident Investigator;
- respostas reais dos agentes (código, investigação, notas do Prisma);
- a pergunta, a nota e a justificativa do juiz no jogo "concorda com o juiz?";
- ids de verificação que aparecem como texto (ex.: "juiz: explanation
  faithful", "mantém o fato effect_size").

Os textos que avisam isso: lede do capítulo 3 ("Os agentes trabalham em inglês,
então prompts, casos de teste e respostas aparecem no original."), nota das
regras ("traduzidos do inglês"), "Ler o prompt completo (em inglês)", nota das
ferramentas e lede do jogo do juiz.

As **regras do prompt** (lista numerada em cada agente) foram traduzidas, com
a nota "Trechos do prompt original, traduzidos do inglês". Se preferir mostrar
as citações no original, é só copiar os `rules` de `en.js` para `pt.js` e
voltar a nota.

O **exemplo da loja** (capítulos 1 e 2) foi reescrito em português, não só
traduzido: as marcações, os trechos destacados pelas verificações e os
limites de palavras foram conferidos. A resposta formal (desvio) ficou com
142 palavras, entre o tamanho recomendado (80) e o limite (150), como no inglês.
As cinco execuções do capítulo 1 (botão "Rodar de novo") seguem a
mesma regra: cada uma tem os trechos que as verificações destacam e fica
abaixo de 80 palavras (39, 50, 48, 43 e 46). A versão com regressão tem 109
palavras, acima do recomendado e abaixo do limite.

## Fontes de terminologia

Usei primeiro **o seu próprio texto**: os capítulos da monografia
(`testing-conversational-agents/docs/*.tex`) e o press release
(`Press_Release_PCS3860_2026_texto.docx`), que já é escrito para leigos. Depois
conferi com material brasileiro na web.

| inglês | português no site | de onde |
|---|---|---|
| functional regression | regressão funcional | monografia, press release |
| behavioral drift | desvio comportamental | monografia ("desvio comportamental", 10 ocorrências), press release |
| oracle | oráculo | monografia; material de teste de software da USP/ICMC define oráculo como "o mecanismo que decide sobre a correção de uma execução" |
| evaluator | avaliador | monografia |
| LLM judge | juiz LLM / juízes LLM | monografia, press release |
| test case | caso de teste | monografia; ICMC/USP |
| run | execução | monografia ("três execuções", "execuções reprovadas") |
| check | verificação | monografia, press release ("verificações automáticas") |
| pass rate | taxa de aprovação | monografia |
| required facts / text rules / unit tests / static checks | fatos obrigatórios / regras de texto / testes unitários / verificações estáticas | monografia |
| position bias / self-preference bias | viés de posição / viés de autopreferência | monografia |
| annotator | anotador (e "pessoas" no texto corrido) | monografia, press release |
| trusted / exploratory / not assessable | confiável / exploratório / não avaliável | monografia |
| budget (tool calls) | limite de chamadas de ferramentas | monografia usa "orçamento"; ver dúvida 4 |
| deploy, logs, prompt, token, diff, JSON | mantidos em inglês | uso corrente no Brasil; monografia usa *prompt*, *tokens*, deploys |

## Pesquisa sobre escrita natural

O que tirei da pesquisa e apliquei:

- **Frases curtas, voz ativa, ordem direta.** É a recomendação comum aos
  guias de linguagem simples brasileiros (TJMG, TJDFT, gov.br): frases de 20
  a 25 palavras no máximo, uma ideia por frase, quem faz a ação explícito.
  Onde o inglês tinha passiva ("the same request is run twice"), usei ativa
  ou "é enviado" só quando o sujeito não importa.
- **Explicar o termo técnico quando ele aparece pela primeira vez**, em vez
  de evitá-lo (TJMG). Por isso "oráculo", "não determinístico" e
  "pass^k" continuam, sempre com a explicação do lado, como no inglês.
- **"Não determinístico" é o termo que se usa em português** para a variação
  das respostas de LLM (aparece assim em artigos brasileiros, e é o termo da
  sua monografia: "natureza probabilística e não determinística").
- **LLM-as-a-judge** aparece em português tanto em inglês quanto como "LLM
  como juiz" (Thoughtworks Radar pt-BR, artigo da SBC, DataCamp pt). Mantive
  o nome da abordagem em inglês na nota de referência e "juiz LLM" no texto,
  como na monografia.
- **Botões e links:** os guias de microcopy em português pedem verbo + objeto
  e consistência. Usei infinitivo nos botões ("Ler os resultados", "Ver todos
  em lista", "Abrir o arquivo do caso de teste") e imperativo nas instruções
  e nos links do tipo "veja" ("Escolha um agente", "Veja no capítulo 2").
- **Evitar decalques do inglês.** Numa revisão, troquei construções que
  seguiam a estrutura do inglês: sujeito inanimado com "conseguir" ("esta
  parte não conseguiu carregar"), "a resposta curta", "o que levar disso",
  "teste você", "liga" por *switches on*, "passou mais que", "custou
  investigações corretas", "como foram executados" e, nas falas do bot,
  "sinto muito que…", "posso fazer isso para você, se quiser", "quer que eu
  comece?".
- **Regras da casa** (memória do projeto, valem para o português também): sem
  frases de efeito, sem pares "X, não Y" criados na tradução, sem dois-pontos
  de revelação, sem frases-ponte entre capítulos.

Links consultados:

- [Thoughtworks Radar (pt-BR): LLM as a judge](https://www.thoughtworks.com/pt-br/radar/techniques/llm-as-a-judge)
- [SBC, SBSI estendido: "Julgamento Automatizado de Agentes Conversacionais: Usando LLM-as-a-Judge…"](https://sol.sbc.org.br/index.php/sbsi_estendido/article/view/42034)
- [Livro PLN Brasileira (UFSCar), cap. Avaliação de Grandes Modelos de Linguagem](https://brasileiraspln.ufscar.br/livro-pln-4ed-vol2/modelos/cap-modelos-avaliacao/cap-modelos-avaliacao.pdf)
- [DataCamp pt: LLM-as-a-judge](https://www.datacamp.com/pt/tutorial/llm-as-a-judge-rag)
- [USP/ICMC: Conceitos básicos de teste (caso de teste, oráculo)](https://edisciplinas.usp.br/pluginfile.php/3045393/mod_resource/content/1/ConceitosBasicos.pdf)
- [UNICAMP MC626: Teste de regressão](https://www.ic.unicamp.br/~ranido/mc626/Regressao.pdf)
- [UFPR, TCC 2019: Teste de regressão baseado em teste de oráculo para API REST](https://www.inf.ufpr.br/bcc/tcc/2019/2019%20Abordagem%20de%20Teste%20de%20Regress%C3%A3o%20Baseada%20em%20Teste%20de%20Or%C3%A1culo%20para%20Api%20Rest.pdf)
- [Revista RENOTE (UFRGS): temperatura e respostas de LLM](https://seer.ufrgs.br/index.php/renote/article/download/149242/96462/670477)
- [TJMG: Guia de linguagem simples](https://tjmg.jus.br/data/files/D5/C7/7F/31/0DCFF910180C8FF99208CCA8/Guia%20de%20linguagem%20simples%20e%20direito%20visual.pdf)
- [TJDFT: Guia rápido de linguagem simples](https://www.tjdft.jus.br/institucional/aurora/tjdft-simples/guia-rapido-de-linguagem-simples.pdf/@@download/file/Guia%20R%C3%A1pido%20-%20Aurora.pdf)
- [gov.br: Escrevendo o seu texto](https://www.gov.br/pt-br/guia-de-edicao-de-servicos-do-gov.br/escrevendo-o-seu-texto)
- [Microsoft: guia de estilo pt-BR](https://download.microsoft.com/download/8/e/3/8e349e32-9eb9-4b63-9909-7586b94a24dd/por-bra-StyleGuide.pdf)
- [Cursa: heurísticas de linguagem para microcopy](https://cursa.app/pt/pagina/heuristicas-de-linguagem-para-revisao-e-padronizacao)

## Dúvidas para você decidir

1. **"TCC", "trabalho de formatura" ou "projeto de formatura"?** Usei
   "trabalho" no texto ("Este trabalho investiga…") e "Trabalho de formatura"
   no rodapé, como no press release. "Thesis (PDF)" virou "Monografia (PDF)".
2. **Status: "passa / alerta / falha / erro".** Escolhi formas curtas que
   cabem nos selos. Alternativa mais próxima da monografia: "aprovada /
   alerta / reprovada / erro".
3. **"stronger / smaller model" → "maior / menor".** A monografia fala em
   modelos maiores e menores; "mais forte" soava estranho.
4. **Tamanho recomendado.** "Budget" de palavras ficou "tamanho recomendado"
   (medidor: "recomendado 80, limite 150"); "orçamento" soava estranho para
   palavras. Na versão do prompt do Incident Investigator ficou "limite de
   chamadas de ferramentas".
5. **"Too close to call" → "empate técnico".** Expressão comum no Brasil
   (pesquisas eleitorais). Usada na faixa cinza, nas legendas e nas
   limitações.
6. **"Pairwise judge" → "juiz pareado".** A monografia usa *pairwise* em
   itálico. Alternativa: "juiz comparativo".
7. **"Prompt original" para "baseline/original prompt".** A monografia usa
   às vezes "prompt de referência", mas no site "referência" já é a resposta
   escrita pela equipe (capítulo 1), então evitei repetir a palavra.
8. **Brief do Prisma → "nota".** Também possível: "matéria curta", "texto".
   "Engaging/engagement" virou "atraente" / "prender a atenção".
9. **O nome do site no topo some em telas de computador na versão em
   português.** Os rótulos do menu em português são mais longos, e o menu
   mais o nome não cabem na largura máxima. Fiz o topo se ajustar sozinho:
   se não couber, some o nome; se ainda não couber, some o menu (como no
   celular). Na versão em inglês o nome continua aparecendo. Se quiser o nome
   também em português, dá para encurtar ("Difícil de testar" → "O problema",
   por exemplo) ou usar um nome menor.
10. **"Obrigada pelo contato"** na execução 2 do bot: escolhi o feminino
    (como se a atendente fosse mulher). Pode trocar por "Agradecemos o
    contato", mas isso aproxima a resposta do tom formal da versão com
    desvio.
11. **Título traduzido do site:** "Como testar agentes conversacionais" (o
    gerúndio de "Testando…" soava como tradução de "Testing…"). O rodapé
    mostra o título oficial da monografia.

## Mudanças de código feitas junto

- Botão EN/PT no topo (`index.html`, `js/main.js`, `css/site.css`).
- Números no formato do idioma: `0,041`, `1,3 → 0,9`, `US$ 12,34`
  (`num()` e `usd()` em `js/ui.js`).
- Os rótulos das verificações (`js/checks.js`) e os resumos das chamadas de
  ferramenta (`js/sections/shared.js`) saíram do código e foram para os
  arquivos de idioma (antes estavam fixos em inglês).
- Topo que se ajusta quando o menu não cabe (ver dúvida 9).
