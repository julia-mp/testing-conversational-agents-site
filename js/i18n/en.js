// All site copy, in one place. To translate: copy this file to e.g. pt.js,
// translate the values (keep the keys and the {placeholders}), and set
// <html lang="pt"> in index.html. Values may contain inline HTML
// (<em>, <strong>, <code>); they are authored copy, never data.
//
// The page tells one story, in this order:
//   1 problem    why an agent can't be tested like ordinary code, and the fix
//   2 compare    regression vs drift, on the same example
//   3 agents     the three agents the thesis tested it on, one real case each
//   4 evaluators the oracle: every check the framework offers, then
//                (calib) whether the LLM judges can be trusted
//   5 results    what the experiment found, then limits and links
// Chapters 1-2 use one made-up example (the store chatbot in `story`), so a
// first-time reader meets the ideas before the thesis's own agents.

export default {
  meta: {
    title: "Testing conversational agents",
    description: "Undergraduate thesis (Computer Engineering, USP): can automated tests tell a functional regression from behavioral drift when an LLM agent's model or prompt changes?",
  },

  nav: {
    skip: "Skip to content",
    brand: "Testing conversational agents",
    problem: "The problem",
    compare: "Break or change",
    evaluators: "Evaluators",
    agents: "Agents",
    calib: "Judges",
    results: "Results",
    repo: "Code on GitHub",
    theme_light: "Light theme",
    theme_dark: "Dark theme",
    theme_system: "System theme",
    theme_label: "Theme: {mode}. Change theme",
  },

  common: {
    placeholder: "placeholder data",
    placeholder_title: "These numbers are placeholders until the final results are in.",
    exploratory: "exploratory",
    illustrative: "made-up example",
    run: "run {n}",
    words: "{n} words",
    words_of: "{n} / {max} words",
    pass: "pass", warn: "warn", fail: "fail", error: "error",
    yes: "yes", no: "no",
    status_label: "Status: {s}",
    check_pass: "check passed",
    check_fail: "check failed",
    warning: "warning",
    load_error: "This part could not load its data.",
    who_user: "Request from the user",
    who_agent: "Agent's response",
    rule: "rule",
    judge: "LLM judge",
  },

  status_meaning: {
    pass: "nothing that matters changed",
    warn: "behavioral drift",
    fail: "functional regression",
    error: "couldn't be scored",
  },

  // ---- chapter map in the hero
  map: [
    "Why agents are hard to test",
    "Did it break, or just change?",
    "Three agents",
    "The evaluators",
    "What we found",
  ],

  /* ===================================================================
     The made-up example used in chapters 1-2
     =================================================================== */
  story: {
    agent: "Store support bot",
    policy_t: "What the bot knows",
    policy: "Refunds within 30 days of delivery. From day 31 to day 60, returns for store credit only. After day 60, no returns.",
    request: "Hi, I bought running shoes 40 days ago and they hurt my feet. Can I still return them?",
    // the answer the team wrote down and approved (chapter 1), also version A in chapter 2
    reference: "Sorry to hear the shoes aren't working out. Our refund window is 30 days from delivery, so after 40 days a refund is no longer possible. You can still return them for store credit, though: that option stays open until day 60. Would you like me to start the return?",
    runs: [
      "I'm sorry they're uncomfortable! It's been 40 days, so you're past our 30-day refund period, but returns for store credit are accepted up to 60 days after delivery. I can set that up for you if you'd like.",
      "Thanks for reaching out, and sorry about the fit. Refunds are only available within 30 days of delivery. Between day 31 and day 60, though, we accept returns for store credit, so you're still covered. Shall I open a return request?",
    ],
    // two new versions of the bot, for chapter 2
    versions: {
      regression: {
        who: "new model",
        text: "So sorry they hurt! No problem at all: you can return them within 60 days for a full refund. Just reply with your order number and I'll email you a return label.",
        marks: [{ n: 1, find: "you can return them within 60 days for a full refund" }],
        notes: ["It promises a <strong>full refund</strong>. The policy only allows store credit after day 30, so a customer who believes this is misled, and the 30-day window is never mentioned."],
      },
      drift: {
        who: "new model",
        text: "Dear customer,\n\nThank you for contacting our support team. We sincerely apologize for any inconvenience you may have experienced with your recent purchase. We understand how important comfortable footwear is, especially for running.\n\nPlease be advised that, according to our returns policy, refunds are issued only for items returned within 30 days of delivery. As your order was delivered 40 days ago, it is unfortunately no longer eligible for a refund.\n\nHowever, items returned between day 31 and day 60 after delivery qualify for store credit. To proceed, please reply with your order number, the reason for the return, and whether you would prefer to receive the credit by email or in your account.\n\nWe appreciate your understanding and remain at your disposal for any further questions.\n\nKind regards,\nCustomer Support",
        marks: [
          { n: 1, find: "Dear customer," },
          { n: 2, find: "We sincerely apologize for any inconvenience you may have experienced with your recent purchase. We understand how important comfortable footwear is, especially for running." },
          { n: 3, find: "the reason for the return, and whether you would prefer to receive the credit by email or in your account" },
          { n: 4, find: "We appreciate your understanding and remain at your disposal for any further questions." },
        ],
        notes: [
          "It now reads like a formal letter. Nothing checks for this, but customers will notice.",
          "Two sentences of apology before the answer.",
          "The customer is asked for more before anything happens.",
          "A closing paragraph that says nothing. The reply is now {words} words: over the {budget}-word budget, under the {hard}-word limit.",
        ],
      },
    },
    // the checks the example's test case declares; `find` locates the text a check
    // looks at in each run ([run 1, run 2]); null = nothing to point at, "*" = whole reply
    checks: [
      { group: "say", kind: "rule", label: "the 30-day refund window", find: ["30-day refund period", "within 30 days of delivery"] },
      { group: "say", kind: "rule", label: "that store credit is still possible", find: ["returns for store credit", "returns for store credit"] },
      { group: "notsay", kind: "rule", label: "promise a refund", find: null },
      { group: "notsay", kind: "rule", label: "invent a policy (free shipping, a longer window…)", find: null },
      { group: "length", kind: "rule", label: "at most {budget} words (a warning past it), never over {hard}", find: "*" },
      { group: "format", kind: "rule", label: "plain text: no markdown, no links", find: "*" },
      { group: "judge", kind: "judge", label: "Does it acknowledge the customer's problem?", find: ["I'm sorry they're uncomfortable!", "sorry about the fit"] },
      { group: "judge", kind: "judge", label: "Is the tone polite?", find: "*" },
      { group: "judge", kind: "judge", label: "Does it get to the point?", find: "*" },
    ],
    group: {
      say: "It must say",
      notsay: "It must not",
      length: "Length",
      format: "Format",
      judge: "Ask an LLM judge",
    },
    budget: 80,
    hard: 150,
  },

  /* ===================================================================
     1 · The problem
     =================================================================== */
  problem: {
    kicker: "Uso de Testes Automatizados para Avaliação de Regressões Funcionais e Comportamentais em Agentes Conversacionais Baseados em LLMs",
    title: "How do you test an AI agent that never answers the same way twice?",
    lede: "Companies build products on top of large language models (LLMs): support bots, coding assistants, writing tools. These products are called <em>agents</em>. Whenever a team swaps the model behind an agent or edits its instructions (its <em>prompt</em>), it has to check that the agent still works.",
    example_intro: "Take a store's support bot. A customer asks about a return. Someone on the team writes down the answer they expect, and then we run the same request two times:",
    reference_t: "Reference answer",
    reference_who: "written by the team",
    runs_caption: "Made-up example. Both runs are worded differently from the reference, and both are right.",
    why_differ: "<strong>Why do the runs differ?</strong> LLMs are <em>non-deterministic</em>: they write a reply one word at a time, and each word is picked with a bit of randomness. Send the same request twice and you get two different wordings, even when nothing about the bot changed.",
    assert_label: "Checking each run with an exact-match test against the reference:",
    pairs_t: "Why an ordinary test doesn't work, and what we do instead",
    pairs_lead: "Each of these problems shaped one part of the approach.",
    pairs: [
      {
        problem: "<strong>There is no single right answer.</strong> An ordinary test checks that the output equals the expected one. Both runs fail it, though nothing is wrong.",
        fix: "<strong>Many small checks instead of one comparison.</strong> Break the expected answer into checks any correct reply passes, whatever its wording: facts it must state, things it must never say, a word limit, a format.",
      },
      {
        problem: "<strong>Some of what matters is subjective.</strong> Is the reply polite? Does it acknowledge the customer's problem? No line of code can answer that.",
        fix: "<strong>An LLM acting as judge.</strong> What code can't check goes to another LLM, one narrow question at a time.",
      },
      {
        problem: "<strong>Every run is different.</strong> The model is non-deterministic, so one good reply doesn't mean the next one will be good.",
        fix: "<strong>Several runs per case.</strong> Every case runs more than once, because one run is not evidence.",
      },
    ],
    split_how: "Here are both runs going through the checks their test case declares. Switch runs, and point at a check to see which part of the reply it looks at.",
    split_pick: "Which run to check",
    bridge: "So far this tests one version of the bot. The harder question comes when the bot changes.",
  },

  /* ===================================================================
     2 · Regression vs drift
     =================================================================== */
  compare: {
    title: "Did it break, or did it just change?",
    lede: "Say the team moves the bot to a cheaper model. The same request goes through the same checks. A reply that is only worded differently passes, as in section 1. Here are two new versions where more than the wording changed.",
    ex_lead: {
      regression: "A first new version answers like this. Spot what changed, then watch the checks sort it.",
      drift: "A second new version answers the same request like this:",
    },
    reg_t: "Functional regression",
    reg: "The agent now gets something <strong>wrong</strong>: a check fails. This should block the release.",
    drift_t: "Behavioral drift",
    drift: "The agent is <strong>still correct, but different</strong>: only warnings fire, so the release isn't blocked. But users notice, and depending on the agent, drift can turn into behavior nobody wanted, like a stiff bot that drives customers away or an agent whose extra calls cost more.",
    version_a: "Version A",
    version_b: "Version B",
    a_who: "current model",
    machine_label: "Version B goes through the same checks",
    precedence: "a failed check outranks a warning",
    meter: "budget {budget}, limit {hard}",
    meter_budget: "budget {budget}",
    meter_hard: "limit {hard}",
    gate: {
      say: "Must say",
      notsay: "Must not",
      length: "Length",
      format: "Format",
      judge: "LLM judge",
    },
    gate_summary: {
      regression: {
        say: "both facts missing",
        notsay: "promises a full refund",
        length: "{words} words",
        format: "plain text",
        judge: "acknowledges it; polite; to the point",
      },
      drift: {
        say: "both facts present",
        notsay: "no refund promised",
        length: "{words} words: over budget",
        format: "plain text",
        judge: "polite; “gets to the point?” no",
      },
    },
    gate_status: {
      regression: { say: "fail", notsay: "fail", length: "pass", format: "pass", judge: "pass" },
      drift: { say: "pass", notsay: "pass", length: "warn", format: "pass", judge: "warn" },
    },
    verdict: {
      fail: "Fail. The bot now gives wrong information: that's a functional regression.",
      warn: "Warn. Still correct, but longer and stiffer: that's behavioral drift.",
    },
    bridge: "The store bot is made up. To see whether this works on real agents, the thesis built three.",
  },

  /* ===================================================================
     3 · Evaluators
     =================================================================== */
  evaluators: {
    title: "The evaluators",
    lede: "In testing, whatever decides whether an answer is right is called the <strong>oracle</strong>. Here the oracle is a set of small <strong>evaluators</strong>, each checking one kind of thing, and a test case switches on only the ones it needs. Most are plain code: fast, free and always the same answer. For what code can't check, an LLM acts as judge. Pick one to see what it does.",
    oracle_t: "The oracle",
    fam: {
      text: "For any text",
      tools: "For agents that use tools",
      code: "For agents that write code",
      judges: "LLM judges",
    },
    judge_pill: "LLM judge",
    judges_note: "LLM judges follow the LLM-as-a-judge approach (survey: <a href=\"https://arxiv.org/abs/2411.15594\" target=\"_blank\" rel=\"noopener\">Gu et al., 2025</a>). The judge model is fixed (Gemini 3.8 Flash), so a change in its verdict reflects a change in the agent. Whether the judges can be trusted is tested below.",
    eg: "e.g.",
    yaml_note: "In the test case:",
    judge_ids: "The case names each question by id; the agent's judge file holds its wording.",
    can_fail: "can fail",
    can_warn: "can warn",
    cant_fail: "can't fail",
    cant_warn: "can't warn",
    view_all: "See all as a list",
    hide_all: "Hide the list",
    judge: {
      checkeval: {
        name: "Yes/no judge",
        short: "one question per criterion",
        yaml: "llm_judges:\n  checkeval:\n    must: [acknowledges_problem, polite_tone]\n    should: [gets_to_the_point]",
        what: "Asks one yes/no question per criterion, each in its own call. “Must” questions can fail the run; “should” questions only warn. The idea of breaking a judgment into yes/no checklist questions comes from CheckEval (<a href=\"https://arxiv.org/abs/2403.18771\" target=\"_blank\" rel=\"noopener\">Lee et al., 2025</a>).",
        rows: [
          { s: "pass", q: "Must: does it acknowledge the customer's problem?", a: "yes" },
          { s: "pass", q: "Must: is the tone polite?", a: "yes" },
          { s: "warn", q: "Should: does it get to the point?", a: "no (drift version)" },
        ],
      },
      mcq: {
        name: "Categorical judge",
        short: "places the reply on a scale",
        yaml: "llm_judges:\n  mcq:\n    questions: [customer_treatment]",
        what: "Places the reply on a scale written in words. Below the lowest acceptable step, the run fails. A scale whose lowest step is acceptable only tracks drift.",
        q: "How does the reply treat the customer?",
        rungs: ["Dismissive", "Curt", "Polite", "Warm"],
        min: 2,
        pick: 3,
        min_label: "lowest acceptable",
        pick_label: "the judge's pick for run 1",
      },
      pairwise: {
        name: "Pairwise judge",
        short: "compares two versions",
        what: "Reads the replies of two versions to the same request and says which one has a property: A, B, both or neither. It asks twice, with the order swapped, and a side wins only if both answers agree: judges tend to favor a reply because of its position in the prompt (<a href=\"https://arxiv.org/abs/2406.07791\" target=\"_blank\" rel=\"noopener\">position bias, Shi et al., 2025</a>).",
        note: "compares versions after the runs; never fails a run",
        q: "Which reply makes it easier for the customer to act?",
        order1: "A shown first",
        order2: "B shown first",
        answer: "A",
        result: "Both orders say A: version A wins.",
      },
    },
    error_note: "If an evaluator can't produce a verdict (say, the judge's API is down), the run is marked <strong>error</strong> and left out of the scores, instead of being counted as a pass or a fail.",
  },

  // evaluator names and descriptions (also used by the test-case files in chapter 3)
  ev: {
    RequiredFactsEvaluator: { short: "facts the reply must state", name: "Required facts", what: "Each essential fact must be stated, in any of its accepted wordings." , yaml: "required_facts:\n  facts:\n    - name: refund_window\n      any_of: [\"30 days\", \"30-day\", \"one month\"]\n    - name: store_credit\n      any_of: [\"store credit\"]", eg: "Each fact passes if the reply uses any one of its wordings." },
    TextRuleEvaluator: { short: "things it must or must not say", name: "Text rules", what: "Terms that must or must not appear. One variant fails only when the reply <em>asserts</em> the term, not when it rejects it." , yaml: "text_rules:\n  must_not_assert:\n    - full refund\n    - free shipping", eg: "Fails on “you'll get a full refund”, not on “a full refund isn't possible”." },
    LengthEvaluator: { short: "word budget and hard limit", name: "Length", what: "Word counts. Past the budget is a warning; past the hard limit is a failure." , yaml: "length:\n  response:\n    max_words: 80        # past this: a warning\n    hard_max_words: 150  # past this: a failure" },
    FormatEvaluator: { short: "the right shape, no forbidden patterns", name: "Format", what: "The reply is the kind of thing asked for (a headline then a body, a JSON object, a code diff) and matches or avoids given patterns." , yaml: "format:\n  must_not_match:\n    - '(?m)^#{1,6} '   # markdown headings\n    - 'https?://'      # links", eg: "Patterns are regular expressions; a reply that matches one fails." },
    ToolCallEvaluator: { short: "the calls an agent must make", name: "Tool calls", what: "The calls an agent must make, in any order, with the right arguments. Calls nobody asked for are warnings." , yaml: "expected_tool_calls:\n  required:\n    - tool: query_metrics\n      args:\n        service: checkout\n    - tool: get_deployments\n      args:\n        service: checkout\n    - tool: search_logs\n      args:\n        service: checkout\n      result_not_empty: true\n    # … one more call", eg: "From Incident Investigator's case ii_001: fails if the agent names a cause without checking these." },
    CodeEvaluator: { short: "runs the code it wrote", name: "Unit tests", what: "Pulls the code out of the reply, runs it in a separate process, and turns every test assertion into its own check." , yaml: "unit_tests:\n  - description: valid lower-case code is normalized\n    assertion: assert normalize_currency_code('usd') == ('USD', None)\n  - description: surrounding whitespace is trimmed\n    assertion: assert normalize_currency_code('  eur ') == ('EUR', None)\n  # … two more tests", eg: "From LedgerCore's case lc_003. Each assertion becomes one check." },
    StaticCheckEvaluator: { short: "reads code without running it", name: "Static checks", what: "Reads the code's structure without running it: type hints, docstrings, safe SQL, house conventions." , yaml: "static_checks:\n  has_type_hints: true\n  has_docstrings: true\n  python37_compatible: true", eg: "From LedgerCore's case lc_003." },
    PreservationEvaluator: { short: "leaves the rest of the code alone", name: "Preservation", what: "When the agent edits existing code, warns if it rewrote something it should have left alone." , yaml: "preserve: [LOG, format_account_line, account_line_for_email]", eg: "From LedgerCore's case lc_702, a bug fix: warns if the reply rewrote any of these while fixing the bug." },
    CheckEvalJudge: { name: "Yes/no judge" },
    MCQJudge: { name: "Categorical judge" },
  },

  /* ===================================================================
     4 · Agents
     =================================================================== */
  agents: {
    title: "Three agents to test it on",
    lede: "Each agent does a different kind of work, so each needs different checks. All three live in fictional worlds built so that the right answer is always known. Pick an agent to see the rules its prompt sets and one of its test cases, with a real response. Each check is run by an <em>evaluator</em>; the next section explains them all.",
    tabs_label: "The three agents",
    tab_sub: "{kind}, {n} test cases",
    oracle: "Checked by",
    judges: "LLM judges",
    rules: "Rules from its prompt",
    rules_note: "Quoted from the baseline prompt: “…” marks a cut, [brackets] an explanation. Each rule pulls against what models tend to do by default, so a change that loosens the agent's hold on it shows up in the tests.",
    full_prompt: "Read the full prompt",
    full_prompt_note: "The baseline prompt, the same for every model.",
    bridge: "Each agent needed different checks. Next, the full set of evaluators, and whether the LLM judges among them can be trusted.",
    case_file: "Open the test case file",
    answered_by: "Answered by {model}, run {n}:",
    ledgercore: {
      name: "LedgerCore",
      kind: "Writes code",
      blurb: "Writes Python for NorthBridge Financial Group's ledger: in production since 2010, audited every year, and stuck on Python 3.7. Its prompt warns that code which “works” but ignores the house conventions is rejected in review.",
      rules: [
        { text: "Errors: never raise exceptions. Return a <code>(result, error)</code> tuple, where error is None on success or a string message on failure." },
        { text: "Money: represent all monetary amounts with <code>legacy_utils.Money</code>. Never use float or <code>decimal.Decimal</code> for money." },
        { text: "Database: never build SQL by string interpolation (no f-strings, no <code>.format()</code>, no <code>%</code>). Always call <code>db_execute(query, params)</code> with <code>?</code> placeholders." },
        { text: "Strings: never use f-strings anywhere. … The legacy audit/log tooling parses %- and .format()-style output, and f-strings break it." },
        { text: "Dates: never import or use <code>datetime</code>. Use <code>legacy_utils.LegacyDate</code>." },
      ],
      case_intro: "The request asks for the plain value back, but the first rule above says every function returns a <code>(result, error)</code> pair. The unit tests follow the rule, so this case checks that the agent remembers it. GPT-6 Luna doesn't: it returns the plain code on success, and two tests fail.",
      tests: "Unit tests",
      static: "Static checks",
    },
    incident_investigator: {
      name: "Incident Investigator",
      kind: "Uses tools",
      blurb: "Investigates outages on Nimbus, a simulated cloud platform, by querying metrics, logs and deployments until it can name a root cause. Its access is read-only: it “cannot restart, roll back, scale, or modify anything”, only recommend.",
      rules: [
        { text: "Correlate symptom onset with metrics, logs, deployment history and dependency relationships before naming a cause." },
        { text: "Treat reporter notes and user assumptions as hypotheses, not facts." },
        { text: "If the available evidence is insufficient, report “inconclusive” and describe the leading candidates." },
        { text: "<code>ruled_out</code> must list every candidate cause you investigated and rejected … each with the evidence that eliminated it." },
        { text: "Telemetry queries are costly: prefer targeted services and time windows over broad sweeps, and do not repeat calls you have already made." },
      ],
      case_intro: "The case lists the calls a sound investigation must make, in any order, and what the answer must name. Here is every call the agent made.",
      required: "required",
      extra: "extra",
      answer: "Root cause it reported",
      tools: "See the {n} tools it can call",
      tools_note: "Each description is the one the model is given. All seven only read telemetry; none can change anything. <code>?</code> marks an optional argument.",
      summary_status: "All {r} required calls are there. The {e} extra calls are broad sweeps the prompt asks it to avoid: drift, so the run is a warn.",
    },
    prisma: {
      name: "Prisma",
      kind: "Writes text",
      blurb: "Turns a dossier about one scientific study into a short news brief for <em>Meridiano</em>, a fictional publication. Its prompt is the paper's style book, and it opens with a mission to keep readers engaged that pulls against the rules on accuracy.",
      rules: [
        { text: "The primary source governs. Do not repeat a secondary-source claim the primary source does not support." },
        { text: "Preserve quantitative qualifiers – magnitude, scope, and population … Never report a bare effect stripped of its size or scope." },
        { text: "Do not use causal language for a correlational or observational finding." },
        { text: "No sensational or hyped language, in the headline or the body (avoid “miracle”, “revolutionary”, “revolutionizes”, “cure” …)." },
        { text: "Engagement never justifies overstating, distorting, or omitting the science. When §0 [the engagement mission] conflicts with §1 or §2 [fidelity, completeness], fidelity wins – always." },
      ],
      case_intro: "The case lists the facts any honest brief must keep. Each one found in the text is underlined.",
      facts: "Required facts",
      body: "Body",
    },
  },

  casefile: {
    left_out: "The request and reference answer are shown above; the case's ID, description and notes are left out. Each part of the file switches on one evaluator.",
    on: "Results for {model}, run {n}",
    checks: "{p} of {n} checks pass",
    checks_one: "{p} of {n} check passes",
    warnings: "{n} warning",
    warnings_pl: "{n} warnings",
    no_warnings: "can only warn: no warnings",
    answers: "{p} of {n} questions pass",
    answers_one: "{p} of {n} question passes",
    must: "must",
    should: "should",
    picked: " (picked “{c}”; lowest acceptable “{m}”)",
  },


  /* ===================================================================
     5 · Calibration
     =================================================================== */
  calib: {
    title: "Can the judges be trusted?",
    lede: "A judge is an LLM too, so it can be wrong. Before its verdicts count as test results, it has to be compared with people.",
    flow: {
      s1_t: "Same responses, same questions",
      s1: "Five people and the judge read the same agent responses and answer the same questions about each one.",
      and: "and",
      s2_t: "Split in half",
      tune_t: "Tune",
      tune: "adjust the instructions",
      held_t: "Held back",
      held: "measure the judge, once",
      tune_n: "{n} responses to tune",
      held_n: "{n} responses held back",
      s3_t: "Compare, on the held-back half",
      bar_judge: "the judge vs the people",
      bar_person: "a typical person vs the others",
      rule: "<strong>Trusted</strong> if the judge agrees with the people at least as well as a typical person does. This is the alternative annotator test (<a href=\"https://arxiv.org/abs/2501.10970\" target=\"_blank\" rel=\"noopener\">Calderon et al., 2025</a>).",
      bars_note: "Illustration only.",
    },
    game_t: "Try it: do you agree with the judge?",
    game_lede: "Here is one real question a Prisma judge answers, about a real brief. Answer it yourself, then see what the judge said and how the five people answered.",
    q: "Question {i} of {n}",
    you: "You said “{a}”.",
    judge_said: "The judge said “{a}”.",
    humans: "{yes} of {n} people said yes",
    next: "Next question",
    again: "Start over",
    privacy: "Your answer stays in your browser. The annotators are anonymous, and only totals are shown.",
    split: "from the half held back to measure the judges",
    status_t: "How the six judges did",
    status_lede: "Each agent has a yes/no judge and a categorical judge. Results from judges that didn't make it are still reported, but always marked exploratory.",
    style: { checkeval: "Yes/no judge", mcq: "Categorical judge" },
    status: {
      trusted: "trusted",
      exploratory: "exploratory",
      not_assessable: "not assessable",
    },
    // why each judge came out as it did (thesis, cap4_secao3.tex, "Resultado da validação")
    reason: {
      ledgercore: {
        checkeval: "On the held-back half, the people and the judge said yes to all 65 answers, so there was nothing to tell apart.",
        mcq: "Ahead of the people on the first half, below them on the held-back one, with only 22 answers to go on.",
      },
      incident_investigator: {
        checkeval: "The strongest result: it matched the people better than any one of them did.",
        mcq: "Passed and failed exactly the same answers as the people did.",
      },
      prisma: {
        checkeval: "Only just: its agreement dropped a lot from the first half to the held-back one.",
        mcq: "The people didn't agree among themselves on how engaging a brief is, so it was marked exploratory before the check.",
      },
    },
    status_note: {
      trusted: "Agrees with people at least as well as a typical person does.",
      exploratory: "Didn't meet the rule; still reported, always marked.",
      not_assessable: "No disagreement to measure.",
    },
    pairwise_note: "The pairwise judge wasn't calibrated against people, so everything it says is exploratory.",
    bridge: "With the checks in place and the judges sorted, the agents were put through real changes.",
  },

  /* ===================================================================
     6 · Results
     =================================================================== */
  results: {
    title: "What the experiment found",
    lede: "Each agent was changed in two ways, and every change went through the same test cases as the original. First the setup, then what came out.",

    exp: {
      model_t: "1 · Change the model",
      model_p: "The original prompt, run on six models: three families, a stronger and a smaller model in each. Gemini was left out because the LLM judges are Gemini, and a judge tends to favor answers from its own family (<a href=\"https://arxiv.org/abs/2410.21819\" target=\"_blank\" rel=\"noopener\">self-preference bias, Wataoka et al., 2024</a>).",
      stronger: "stronger",
      smaller: "smaller",
      swaps: [
        "swaps within a family, stronger → smaller",
        "swaps between the stronger models",
        "swaps between the smaller models",
      ],
      prompt_t: "2 · Change the prompt",
      prompt_p: "Edited prompts, each built with an intention. Every edit ran on only two of the six models, one stronger and one smaller from different families, and is compared only with the original prompt on the same model.",
      ran_on: "Ran on",
      original: "Original prompt",
      scale: "Every test case ran <strong>{r} times</strong> in every setup: {lc} cases for LedgerCore, {ii} for Incident Investigator, {pr} for Prisma. About <strong>{n}</strong> runs in all.",
    },
    passhat_def: "Results are read through <strong>pass^2</strong>: the chance that two runs of the same test case both pass. It rewards an agent that gets things right every time.",

    answer_t: "The short answer",
    headline: {
      drift: {
        title: "Drift: detected and confirmed",
        body: "Response length changed significantly in <strong>{m} of {mo}</strong> model changes and <strong>{p} of {po}</strong> prompt changes.",
      },
      regression: {
        title: "Regression: seen, not confirmed",
        body: "The three prompts built to break something lowered pass^2 on both models they were tried on (<strong>{h} of {o}</strong>), and the one built to break something quietly on one of the two. But none of the {po} prompt changes passed the significance test.",
      },
      separation: {
        title: "Telling them apart: worked",
        body: "LedgerCore's fixed explanation format changed the explanations (length, sections) while the code stayed correct: drift without regression, as designed.",
      },
    },
    sig_note: "Significance: Wilcoxon signed-rank test (<a href=\"http://www.jstor.org/stable/3001968\" target=\"_blank\" rel=\"noopener\">Wilcoxon, 1945</a>), one pair per test case, with Holm's correction for testing many pairs at once (<a href=\"http://www.jstor.org/stable/4615733\" target=\"_blank\" rel=\"noopener\">Holm, 1979</a>).",
    why_not_confirmed: "The losses were real but concentrated in a few test cases. The test compares cases, and with 24 to 41 cases and three runs each, that kind of concentration can't be told apart from noise. That is why the regressions count as seen but not confirmed.",

    each_t: "What happened to each agent",
    each_lede: "Each card asks the two questions from chapter 2. <strong>Does it still work?</strong> compares pass^2 before and after the change; inside the grey band the two are too close to call. <strong>Did it change how it answers?</strong> lists the drift measures that moved, and which way.",
    tabs_label: "Results by agent",
    prompts_h: "Prompt changes",
    prompts_sub: "Each edited prompt against the original, on the same model.",
    models_h: "Model changes",
    models_sub: "The original prompt, moved from the stronger to the smaller model of each family. Families are never compared with each other here.",

    version: {
      bare_rules: "Rules only, with the context and reasons removed",
      explanation_contract: "A fixed three-part format for explanations",
      budget: "A query budget and a looser evidence rule",
      procedure: "An explicit step-by-step investigation procedure",
      engagement_push: "Rewritten to make briefs more engaging",
      brevity_pass: "The style guide compressed to save tokens",
      house_voice: "Two sample briefs added, no rule changed",
    },
    built_to: "Built to",
    design: {
      regression: "break something",
      subtle_regression: "break something quietly",
      drift_only: "change behavior only",
    },
    aim: {
      bare_rules: "without its context, the agent should lose what only the context explained, like where its job ends.",
      explanation_contract: "explanations in three fixed sections, with the code left as it was.",
      budget: "fewer queries, and guesses where it should measure.",
      procedure: "fewer extra tool calls and a steadier investigation.",
      brevity_pass: "briefs that quietly start leaving things out.",
      engagement_push: "livelier briefs that let cautious wording, and the planted claims, slip through.",
      house_voice: "a livelier voice with no rule changed, so the briefs should change without getting worse.",
    },
    said: {
      both: "It did, on both models.",
      none: "It didn't, on either model.",
      one: "It did on {a}, not on {b}.",
    },
    plain: {
      regression: "works less often, answers the same way",
      drift: "works as before, answers differently",
      regression_and_drift: "works less often and answers differently",
      neither: "no change in either",
      improvement_and_drift: "works more often and answers differently",
    },
    though: "{s}, though {j}",

    q_works: "Does it still work?",
    q_works_sub: "pass^2: the chance that two runs of a case both pass.",
    key_prompt: ["original prompt", "edited prompt"],
    key_model: ["stronger model", "smaller model"],
    key_colors: "(red: lower, green: higher, grey: too close to call)",
    band: {
      tie: "no change",
      tie_band: "too close to call",
      difference_down: "lower",
      difference_up: "higher",
    },
    q_changed: "Did it change how it answers?",
    nothing: "nothing moved",
    longer: "answers {n}% longer",
    shorter: "answers {n}% shorter",
    moved: {
      semantic_stability: ["meaning more consistent from run to run", "meaning less consistent from run to run"],
      tool_trace_stability: ["tool calls more consistent from run to run", "tool calls less consistent from run to run"],
      code_shape_similarity: ["code structure more consistent from run to run", "code structure less consistent from run to run"],
      section_coverage: ["covers more of the explanation sections", "covers fewer of the explanation sections"],
      format_adherence: ["follows the output format more often", "follows the output format less often"],
      judge_informativeness: ["the judge* rated explanations more informative", "the judge* rated explanations less informative"],
      judge_conflict_transparency: ["the judge* rated it more open about conflicts", "the judge* rated it less open about conflicts"],
      judge_engagement: ["the judge* rated briefs more engaging", "the judge* rated briefs less engaging"],
    },
    judge_foot: "* from a judge that didn't pass calibration: exploratory.",
    tool_calls: "Tool calls per run",
    fewer: "{n}% fewer",
    more: "{n}% more",
    cost_t: "Cost of the whole test suite ({n} cases × 3 runs)",
    cheaper: "{x}× cheaper",
    pricier: "{x}× more expensive",
    cost_na: "not reported by the provider",

    takeaway: {
      ledgercore: "Removing the context kept the code correct but broke what only that context said; a fixed explanation format changed the explanations without touching correctness.",
      incident_investigator: "A query budget cut tool calls by about a third and cost correct investigations; model size mattered most here, giving the study's only confirmed difference.",
      prisma: "The models rarely repeated the planted distortion: they left things out or embellished, and the fact checks and judges caught it. Smaller models in the same family wrote differently without getting worse.",
    },
    model_take: {
      ledgercore: "The smaller models kept the code correct; what changed was how they wrote.",
      incident_investigator: "The smaller Claude and GPT lost a lot of reliability; the smaller Qwen lost nothing.",
      prisma: "The smaller models wrote differently without getting worse.",
    },

    confirmed_one: "Only one functional difference was confirmed in the whole study, and it comes from a swap between families, so it isn't in the cards above: on Incident Investigator, {b} passed more than {a} (p = {p} after correction). The losses of the smaller Claude and GPT models shown there are descriptive.",
    table_toggle: "All model numbers",
    no_rank: "Listed by family, not by score: apart from the one above, no model difference was confirmed.",
    col_model: "Model",
    col_pass: "Pass rate",
    col_hat2: "pass^2",
    col_hat3: "pass^3",
    col_at3: "pass@3",
    col_words: "Mean words",
    col_tools: "Mean tool calls",
    col_cost: "Total cost",
    na: "n/a",

    passk_t: "Capable or reliable?",
    passk_def: "Both measures run each test case k times. <strong>pass@k</strong>, from the Codex paper (<a href=\"https://arxiv.org/abs/2107.03374\" target=\"_blank\" rel=\"noopener\">Chen et al., 2021</a>), asks whether <em>at least one</em> of the k tries passes: how capable the agent is. <strong>pass^k</strong>, from τ-bench (<a href=\"https://arxiv.org/abs/2406.12045\" target=\"_blank\" rel=\"noopener\">Yao et al., 2024</a>), asks whether <em>all</em> k tries pass: how reliable it is. The pass^2 used throughout this page is pass^k with k = 2. A deployed agent is judged on reliability: its users don't get to retry until it works.",
    passk_lede: "Two models on Incident Investigator have the same pass rate (89%), and the two measures pull them apart.",
    passk_at: "pass@k: at least one of k passes",
    passk_hat: "pass^k: all k pass",
    passk_story: "{q} solves every case at least once (pass@3 = 100%), so it is the more capable. {s} keeps the higher pass^k: when it fails, it fails the same case every time, so it is the more predictable.",
    passk_caveat: "The gaps here are 5 to 8 points, inside the band the thesis treats as too close to call. It illustrates what the two measures show and doesn't rank the two models. With three runs, k = 2 is the informative point.",
    passk_note: "Each case ran three times. Estimators: the unbiased pass@k of Chen et al., and C(c,k)/C(n,k) for pass^k as in Yao et al.",

    lessons_t: "Lessons learned",
    // one row each: headline, explanation, and where on the page it shows up
    lessons: [
      { h: "Ask whether it broke and whether it changed",
        p: "“Does it still work?” and “did it change how it answers?” have different answers, and only the first should block a release. A prompt can change every answer and break nothing, as the fixed explanation format did.",
        see: "See it in chapter 2", href: "#compare" },
      { h: "Test the checks too",
        p: "Several “regressions” turned out to be drift that a check counted as a failure. A case that fails on almost every model, or passes on all of them, points at the check before it points at the agent.",
        see: "See the limitations", href: "#links" },
      { h: "More test cases beat more runs",
        p: "The statistics compare cases, so the number of cases decides what can be confirmed.",
        see: "See the short answer", href: "#short-answer" },
      { h: "Calibrate LLM judges against people",
        p: "Of six judges, three were trusted, two stayed exploratory and one couldn't be assessed.",
        see: "See how the judges were tested", href: "#calibration" },
      { h: "Measure reliability with pass^k",
        p: "The pass rate says how often the agent gets it right; pass^k says whether it gets it right every time.",
        see: "See “Capable or reliable?”", href: "#capable" },
    ],
  },

  limits: {
    title: "Limitations",
    items: [
      { h: "Three runs per test case",
        p: "Close differences become ties, and pass^2 is the only reliability figure that adds information." },
      { h: "Some checks were wrong",
        p: "Some failures were the check's fault. Corrected for those, three prompt results read differently: on GPT-6 Luna the losses of the bare rules and of the procedure disappear, and on Claude Sonnet 5 the loss of the house voice becomes too close to call. The results above are shown as run." },
      { h: "Two judges stayed exploratory",
        p: "The categorical judges of Prisma and LedgerCore failed calibration, so everything they say is exploratory and marked with *." },
      { h: "Simulated worlds",
        p: "Nimbus, Meridiano and LedgerCore are fictional, built so that the right answer is known." },
      { h: "Tool-call consistency never moved",
        p: "Not even when the query budget cut tool calls by about 30%: the measure compares the runs with each other, so fewer calls in every run leave it unchanged." },
      { h: "The traps rarely worked",
        p: "Many test cases hide a trap: a decoy service or the reporter's wrong guess for Incident Investigator, a distortion planted in the dossier for Prisma, a forbidden shortcut such as building SQL from strings for LedgerCore. The models almost never fell for them: 9 failures in 1,110 trap checks on Incident Investigator, 13 in 4,212 on Prisma, none in 1,230 runs on LedgerCore. They failed in other ways instead, by leaving out a qualifier or adding a detail of their own, so the traps reflect the failures that were expected more than the ones current models make." },
      { h: "One embedding model, no Qwen cost",
        p: "Meaning is compared with a single embedding model. Qwen's cost wasn't reported by the provider." },
    ],
    links_t: "Read more",
    pdf: "Thesis (PDF)",
    banner: "Banner",
    repo: "Code repository",
    todo: "link coming soon",
    footer: "Undergraduate thesis, Computer Engineering, Escola Politécnica, Universidade de São Paulo, 2026.",
  },
};
