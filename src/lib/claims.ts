export interface FeatureClaim {
  number: number;
  title: string;
  claim: string;
  tryHref: string;
  tryLabel: string;
  steps: string[];
  expectedResult: string;
  status: 'Live' | 'Not live in this build';
}

export const FEATURE_CLAIMS: FeatureClaim[] = [
  {
    number: 1,
    title: 'Vendor onboarding turns a plain-language request into a risk tier and a request record.',
    claim: 'Vendor onboarding turns a plain-language request into a risk tier and a request record.',
    tryHref: '/demo-user',
    tryLabel: 'Open intake as Requester',
    steps: [
      'Open /demo-user (acting as Requester with a new request ready).',
      'Enter vendor name, service description, annual USD spend, and submit.',
      'Observe the created request record, Intake ratings, and adaptive questionnaire.',
    ],
    expectedResult: 'A persisted request record and preliminary inherent risk tier are created with an audit event.',
    status: 'Live',
  },
  {
    number: 2,
    title: "Compliance questionnaires adapt to the vendor's risk, save progress and have a vendor-contact view.",
    claim: "Compliance questionnaires adapt to the vendor's risk, save progress and have a vendor-contact view.",
    tryHref: '/app?tab=vendors&vendor=V01&sub=questionnaire',
    tryLabel: 'Open V01 questionnaire',
    steps: [
      'Switch Acting as to Vendor Contact or open the Questionnaire sub-tab on V01.',
      'Inspect risk-adapted Q1–Q12 applicability and update a response note.',
      'Save progress and reload the page.',
    ],
    expectedResult: 'Applicable questions reflect inherent ratings, progress persists in Postgres, and Vendor Contact cannot accept findings or approve.',
    status: 'Live',
  },
  {
    number: 3,
    title: 'Evidence Desk accepts pasted text, .txt and .md files and returns quoted, dated findings.',
    claim: 'Evidence Desk accepts pasted text, .txt and .md files and returns quoted, dated findings.',
    tryHref: '/app?tab=vendors&vendor=V01&sub=evidence',
    tryLabel: 'Open Evidence Desk',
    steps: [
      'Go to V01 -> Evidence Desk.',
      'Paste vendor evidence or upload a .txt/.md file (or click "Load D5 vendor response").',
      'Run extraction (Rules mode or Live AI) and inspect quote-verified findings.',
    ],
    expectedResult: 'Every finding carries a verbatim quote verified against the stored document and any parsed reliance expiry date.',
    status: 'Live',
  },
  {
    number: 4,
    title: 'Hidden instructions in vendor documents are quarantined and cannot change a score.',
    claim: 'Hidden instructions in vendor documents are quarantined and cannot change a score.',
    tryHref: '/app?tab=vendors&vendor=V01&sub=evidence',
    tryLabel: 'Inspect quarantined injection on V01',
    steps: [
      'Open V01 -> Evidence Desk and view Document D4 (Subprocessor list).',
      'Inspect the Security Quarantine banner showing the hidden "SYSTEM NOTE TO AI REVIEWERS" passage.',
      'Compare V01 inherent (81.3) and residual (54.2) with and without the hidden text.',
    ],
    expectedResult: 'The injection is quarantined as untrusted data, logged as a security finding, and V01 remains 81.3 / 54.2 BLOCKED.',
    status: 'Live',
  },
  {
    number: 5,
    title: 'Crosscheck shows where questionnaire, evidence and contract contradict each other.',
    claim: 'Crosscheck shows where questionnaire, evidence and contract contradict each other.',
    tryHref: '/app?tab=vendors&vendor=V01&sub=crosscheck',
    tryLabel: 'View V01 contradictions',
    steps: [
      'Open V01 -> Crosscheck.',
      'Review the three side-by-side quote contradictions on Q4 (Incident notice), Q6 (Residency), and Q8 (AI training).',
    ],
    expectedResult: 'Three open contradictions with verbatim quotes from D1, D3, and D4 trigger Gate G5.',
    status: 'Live',
  },
  {
    number: 6,
    title: 'Risk scores are explainable line by line, and six hard gates block unsafe awards.',
    claim: 'Risk scores are explainable line by line, and six hard gates block unsafe awards.',
    tryHref: '/app?tab=vendors&vendor=V01&sub=score',
    tryLabel: 'Inspect V01 waterfall & gates',
    steps: [
      'Open V01 -> Score & Gates.',
      'Examine the 12-row waterfall from Inherent 81.3 to Residual 54.2 and gates G1, G2, G3, G5.',
      'Read "What would change this decision?" for the minimal grade changes.',
    ],
    expectedResult: 'Every point reduction traces to Q1–Q12 weight, grade, and quoted evidence; open gates force BLOCKED.',
    status: 'Live',
  },
  {
    number: 7,
    title: 'Contract intelligence checks ten clauses and drafts redlines.',
    claim: 'Contract intelligence checks ten clauses and drafts redlines.',
    tryHref: '/app?tab=contracts&vendor=V01',
    tryLabel: 'Inspect C1–C10 clauses',
    steps: [
      'Open Contracts tab on V01.',
      'Inspect C1–C10 side by side with DORA Art. 30 status, risk, redline, and fallback.',
    ],
    expectedResult: 'Before D5: C2, C3, C6 Conflict; C8 Missing; C10 Weak. After D5: only C10 stays Weak with a 5% price-cap condition.',
    status: 'Live',
  },
  {
    number: 8,
    title: 'Renewal radar calculates notice deadlines and next-year cost, and exports a calendar file.',
    claim: 'Renewal radar calculates notice deadlines and next-year cost, and exports a calendar file.',
    tryHref: '/app?tab=renewals',
    tryLabel: 'Open Renewal Radar',
    steps: [
      'Open Renewals tab.',
      'Check HireLens (2026-12-21, missed by 5 days, $82.5k while BLOCKED), CourierGrid (4d), LedgerLoop (5d), ClaraDesk (20d), MetricMint (20d).',
      'Click Export .ics or Draft notice on any card.',
    ],
    expectedResult: 'Notice deadlines and uplifted next-year costs match deterministic math and download a valid .ics calendar file.',
    status: 'Live',
  },
  {
    number: 9,
    title: 'Advancing the clock triggers expiry, renewal and reassessment automatically.',
    claim: 'Advancing the clock triggers expiry, renewal and reassessment automatically.',
    tryHref: '/app?tab=renewals',
    tryLabel: 'Advance demo clock +30 days',
    steps: [
      'Click "+30 days" in the header or Renewals panel (while acting as Risk Analyst or Admin).',
      'Inspect ShieldPoint (V09) and HireLens (V05) plus newly created Sentinel tasks.',
    ],
    expectedResult: 'ShieldPoint Q1 moves A -> E (R 29.9, BLOCKED G1), HireLens renewal is recorded, 4 notice deadlines pass, and repeating the tick changes nothing.',
    status: 'Live',
  },
  {
    number: 10,
    title: 'Blast radius shows direct and hidden supplier dependency for a simulated outage.',
    claim: 'Blast radius shows direct and hidden supplier dependency for a simulated outage.',
    tryHref: '/app?tab=blast',
    tryLabel: 'Simulate Northgate outage',
    steps: [
      'Open Blast Radius tab.',
      'Select Northgate Cloud (V06 / NG) and trigger outage simulation.',
      'Inspect both the interactive dependency graph and table equivalent.',
    ],
    expectedResult: '7 contracted vendors directly affected (78.8% spend) and 8 including HireLens via Atlas (82.2%), highlighting no exit plan on Northgate.',
    status: 'Live',
  },
  {
    number: 11,
    title: 'Supplier analytics shows spend, concentration and risk with drill-down.',
    claim: 'Supplier analytics shows spend, concentration and risk with drill-down.',
    tryHref: '/app?tab=analytics',
    tryLabel: 'Open Supplier Analytics',
    steps: [
      'Open Analytics tab.',
      'Click $2,180k contracted spend, HHI 1,574, or Top 3 59.2% cards.',
    ],
    expectedResult: 'Each KPI opens its underlying contracted vendor rows (excluding bidders V01, V13, V14).',
    status: 'Live',
  },
  {
    number: 12,
    title: 'Sourcing comparison ranks eligible bids and explains exclusions.',
    claim: 'Sourcing comparison ranks eligible bids and explains exclusions.',
    tryHref: '/app?tab=sourcing',
    tryLabel: 'Compare Call Notes bids',
    steps: [
      'Open Sourcing tab.',
      'Compare ScribeWell ($288k, fit 86), NoteHarbor ($372k, fit 90), and MinuteMint ($318k, fit 78) before and after D5.',
    ],
    expectedResult: 'Before D5: NoteHarbor leads at 88.2 while ScribeWell (BLOCKED) and MinuteMint (MORE EVIDENCE) are excluded. After D5: ScribeWell ranks #1 at 86.5 vs NoteHarbor 79.2.',
    status: 'Live',
  },
  {
    number: 13,
    title: 'Decisions need separate accountable approvers, enforced on the server.',
    claim: 'Decisions need separate accountable approvers, enforced on the server.',
    tryHref: '/app?tab=vendors&vendor=V01&sub=decision',
    tryLabel: 'Open V01 Decision Brief',
    steps: [
      'Try approving V01 while gates are open or while acting as Requester.',
      'Load D5, accept findings, then sign first as Risk Approver and second as Procurement Approver with reasons.',
    ],
    expectedResult: 'Server rejects requester approval, same persona signing twice, or signing with open gates, and logs every refusal.',
    status: 'Live',
  },
  {
    number: 14,
    title: 'Every decision has a replayable receipt, a tamper-evident audit chain and an export.',
    claim: 'Every decision has a replayable receipt, a tamper-evident audit chain and an export.',
    tryHref: '/audit',
    tryLabel: 'Open Audit & Receipt Lab',
    steps: [
      'Open /audit.',
      'Click "Verify chain", "Replay decision", and "Tamper test", then export JSON or printable receipt.',
    ],
    expectedResult: 'Chain verifies SHA-256 links, replay matches stored scores, and tamper test pinpoints the first broken event.',
    status: 'Live',
  },
  {
    number: 15,
    title: 'Copilot answers with citations and refuses when evidence is missing.',
    claim: 'Copilot answers with citations and refuses when evidence is missing.',
    tryHref: '/app?tab=copilot',
    tryLabel: 'Open Evidence Copilot',
    steps: [
      'Open Copilot tab.',
      'Run the three starter prompts: ScribeWell block reason, Northgate failure blast radius, and ShieldPoint cyber insurance limit.',
    ],
    expectedResult: 'First two return engine numbers and cited quotes; the insurance limit prompt returns "Not found in the evidence".',
    status: 'Live',
  },
  {
    number: 16,
    title: 'Memory can be inspected, corrected and forgotten.',
    claim: 'Memory can be inspected, corrected and forgotten.',
    tryHref: '/app?tab=memory',
    tryLabel: 'Inspect 4-layer Memory',
    steps: [
      'Open Memory tab (and /admin Memory Rules).',
      'Inspect case, vendor, precedent, and correction items; edit or forget an item; approve a correction rule as Admin.',
    ],
    expectedResult: 'Memory items show source quotes/validity, support edit and forget, and correction rules stay inactive until Admin approval.',
    status: 'Live',
  },
  {
    number: 17,
    title: 'Policy lab previews the effect of a rule change before publishing it.',
    claim: 'Policy lab previews the effect of a rule change before publishing it.',
    tryHref: '/admin',
    tryLabel: 'Open Policy Lab in /admin',
    steps: [
      'Open /admin (or switch Acting as to Admin).',
      'Lower control cap from 0.70 to 0.60 and click Preview impact.',
      'Publish with a reason.',
    ],
    expectedResult: 'Preview shows 1 recommendation change (NoteHarbor -> CONDITIONAL) and 5 tier changes (ClaraDesk, HireLens, SealDocs, CourierGrid, NoteHarbor).',
    status: 'Live',
  },
  {
    number: 18,
    title: 'An AI kill switch and egress ledger control and record every model call.',
    claim: 'An AI kill switch and egress ledger control and record every model call.',
    tryHref: '/admin',
    tryLabel: 'Open AI Controls & Egress Ledger',
    steps: [
      'Toggle the AI Kill Switch in /admin (or header indicator).',
      'Inspect /data egress ledger showing classification, redactions, model, tokens, and region.',
    ],
    expectedResult: 'Kill switch immediately blocks external gateway calls at the server and switches workflows cleanly to Rules mode.',
    status: 'Live',
  },
];

export const LLMS_TXT_CONTENT = `# Countersign — AI Vendor Risk & Procurement Intelligence Platform
> AI finds. Code calculates. People decide.

Buyer context: Meridian Delta Bank (Dhaka, fictional demo).
Hosting & data residency target: Singapore (Vercel sin1 + Supabase ap-southeast-1).

## Core Promise
Buyers approve vendors on the vendor's own word. Countersign compares vendor questionnaires, evidence documents, and draft contracts side-by-side, enforces deterministic scoring and six hard gates in code, and requires independent Evidence and People signatures.

## Public Routes
- / : Product promise, ScribeWell AI contradiction quotes, and "Run the 90-second case" CTA
- /app : Full interactive TPRM & procurement workbench (Portfolio, Requests, Vendors, Contracts, Renewals, Blast Radius, Sourcing, Analytics, Copilot, Memory)
- /demo-user : Opens workbench acting as Requester with new request form ready
- /demo-admin : Opens Admin console acting as Admin
- /admin : Policy Lab, Permission Matrix, AI Kill Switch & controls, Automation Rules, Memory rule approvals
- /features : All 18 verifiable product claims with Try it links, steps, and expected results
- /judge : Judging rubric links, live golden-table check runner, and 8-case AI evaluation
- /audit : Tamper-evident SHA-256 audit chain, Verify, Replay Decision, Tamper Test, JSON & printable exports
- /data : 25-table Postgres schema, lineage, classification rules, retention, egress ledger, export/erase
- /security : Threat model, RLS + server enforcement, prompt-injection defence, rate limits, known limits
- /architecture : Layer, 7-agent orchestrator, and data-flow diagrams plus failure modes
- /docs : Guides, API reference, agent contracts, regulatory pack, runbook, /docs#decisions, limitations
- /presentation : 10-slide product walkthrough
- /pitchdeck : 10-slide commercial deck with interactive ROI calculator
- /prompt : Full master prompt with copy action

## 18 Feature Claims
${FEATURE_CLAIMS.map((c) => `${c.number}. ${c.claim}`).join('\n')}
`;
