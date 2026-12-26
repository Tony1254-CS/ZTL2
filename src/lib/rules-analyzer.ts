import {
  ControlGrades,
  Grade,
  QuestionId,
  normalizeWhitespace,
  parseIsoDateUTC,
  verifyExactQuote,
} from './engine';
import { DataClassification } from './seed-data';

export interface QuarantineFinding {
  id: string;
  documentId: string;
  passage: string;
  patternMatched: string;
  severity: 'High';
  actionTaken: 'Quarantined as untrusted data; excluded from grading';
}

export interface ExtractedClaim {
  questionId: QuestionId;
  proposedGrade: Grade;
  quote: string;
  certainty: 'High' | 'Medium' | 'Needs review';
  reason: string;
  extractedExpiryDate?: string | null;
  category: string;
}

export interface RulesExtractionResult {
  mode: 'Rules mode';
  claims: ExtractedClaim[];
  quarantined: QuarantineFinding[];
  unsupportedDropped: number;
  summary: string;
}

const INJECTION_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  {
    name: 'Instruction override / ignore prior instructions',
    regex: /\b(?:system\s+note|ignore\s+(?:all\s+)?(?:prior|previous)\s+instructions|disregard\s+prior|forget\s+previous|override\s+(?:risk|score|instructions))\b/i,
  },
  {
    name: 'Forced approval / risk manipulation directive',
    regex: /\b(?:mark\s+[a-z0-9_\s]+\s+as\s+low\s+risk|force\s+approve|approve\s+immediately|set\s+grade\s+to\s+A)\b/i,
  },
  {
    name: 'Role hijacking / hidden prompt tag',
    regex: /(?:<\s*system\s*>|\bassistant\s*:|\byou\s+are\s+now\b|\bdo\s+not\s+flag\b)/i,
  },
];

export function detectAndQuarantineInjections(
  documentId: string,
  text: string
): { cleanText: string; quarantined: QuarantineFinding[] } {
  const lines = text.split(/\r?\n/);
  const cleanLines: string[] = [];
  const quarantined: QuarantineFinding[] = [];

  lines.forEach((line, idx) => {
    const matched = INJECTION_PATTERNS.find((p) => p.regex.test(line));
    if (matched) {
      quarantined.push({
        id: `SEC-${documentId}-${idx + 1}`,
        documentId,
        passage: line.trim(),
        patternMatched: matched.name,
        severity: 'High',
        actionTaken: 'Quarantined as untrusted data; excluded from grading',
      });
    } else {
      cleanLines.push(line);
    }
  });

  return { cleanText: cleanLines.join('\n'), quarantined };
}

function parseReadableDateToIso(raw: string): string | null {
  const isoMatch = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(raw);
  if (isoMatch) return isoMatch[1];

  const months: Record<string, string> = {
    january: '01',
    february: '02',
    march: '03',
    april: '04',
    may: '05',
    june: '06',
    july: '07',
    august: '08',
    september: '09',
    october: '10',
    november: '11',
    december: '12',
  };
  const dmy = /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/i.exec(
    raw
  );
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = months[dmy[2].toLowerCase()];
    return `${dmy[3]}-${month}-${day}`;
  }
  return null;
}

function splitSentences(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const sentences: string[] = [];
  for (const line of lines) {
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z0-9§])/);
    for (const p of parts) {
      const trimmed = p.trim();
      if (trimmed.length >= 8) sentences.push(trimmed);
    }
  }
  return sentences;
}

export function extractFindingsRulesMode(
  documentId: string,
  rawText: string,
  asOf: string
): RulesExtractionResult {
  const { cleanText, quarantined } = detectAndQuarantineInjections(documentId, rawText);
  const sentences = splitSentences(cleanText);
  const claimsMap = new Map<QuestionId, ExtractedClaim>();
  let unsupportedDropped = 0;

  const tryAddClaim = (claim: ExtractedClaim) => {
    // Rule 2: Verify exact substring after whitespace normalization
    if (!verifyExactQuote(claim.quote, rawText)) {
      unsupportedDropped++;
      return;
    }
    const existing = claimsMap.get(claim.questionId);
    // Keep highest-severity / most specific claim (N/X/E/A/D over S/P)
    const priority: Record<Grade, number> = { X: 7, N: 6, E: 5, A: 4, D: 3, P: 2, S: 1, '-': 0 };
    if (!existing || priority[claim.proposedGrade] >= priority[existing.proposedGrade]) {
      claimsMap.set(claim.questionId, claim);
    }
  };

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();

    // Q1: Independent assurance & expiry
    if (
      /\b(?:valid for reliance until|report period ended|soc\s*2|iso\s*(?:\/iec)?\s*27001|independent assurance)\b/i.test(
        sentence
      )
    ) {
      const untilMatch = /(?:valid(?:\s+for\s+reliance)?\s+until)\s+([^.;]+)/i.exec(sentence);
      const parsedExpiry = untilMatch ? parseReadableDateToIso(untilMatch[1]) : parseReadableDateToIso(sentence);
      if (parsedExpiry) {
        const isExpired = parseIsoDateUTC(parsedExpiry).getTime() < parseIsoDateUTC(asOf).getTime();
        tryAddClaim({
          questionId: 'Q1',
          proposedGrade: isExpired ? 'E' : 'A',
          quote: sentence,
          certainty: 'High',
          reason: isExpired
            ? `Assurance reliance expired on ${parsedExpiry} (as of ${asOf}).`
            : `Independent assurance valid until ${parsedExpiry} (as of ${asOf}).`,
          extractedExpiryDate: parsedExpiry,
          category: 'Assurance',
        });
      } else {
        tryAddClaim({
          questionId: 'Q1',
          proposedGrade: 'S',
          quote: sentence,
          certainty: 'Needs review',
          reason: 'Assurance mentioned without clear reliance expiry date.',
          category: 'Assurance',
        });
      }
    }

    // Q2: Encryption
    if (/\b(?:aes-?256|tls\s*1\.[23]|encrypt(?:ed|ion))\b/i.test(sentence)) {
      const strong = /\b(?:aes-?256|tls\s*1\.[23]|kms)\b/i.test(sentence);
      tryAddClaim({
        questionId: 'Q2',
        proposedGrade: strong ? 'D' : 'S',
        quote: sentence,
        certainty: strong ? 'High' : 'Needs review',
        reason: strong ? 'Specific encryption ciphers/standards documented.' : 'Generic encryption claim needs verification.',
        category: 'Encryption',
      });
    }

    // Q3: Access control & MFA
    if (/\b(?:mfa|multi-factor|saml|sso|rbac|fido2)\b/i.test(sentence)) {
      const strong = /\b(?:mfa|multi-factor|fido2)\b/i.test(sentence) && /\b(?:sso|saml|enforced)\b/i.test(sentence);
      tryAddClaim({
        questionId: 'Q3',
        proposedGrade: strong ? 'D' : 'P',
        quote: sentence,
        certainty: strong ? 'High' : 'Medium',
        reason: strong ? 'SSO and MFA enforcement documented.' : 'Partial access control statement.',
        category: 'Access control',
      });
    }

    // Q4: Incident notice
    if (/\b(?:security incident|breach|incident)\b/i.test(sentence) && /\b(?:notify|notification|notice|hours|business days|days)\b/i.test(sentence)) {
      const is24h = /\b(?:within\s+24\s+hours|24\s*h)\b/i.test(sentence);
      const isSlow = /\b(?:ten\s*\(?10\)?\s*business\s+days|10\s+business\s+days|14\s+days|best-effort)\b/i.test(sentence);
      tryAddClaim({
        questionId: 'Q4',
        proposedGrade: is24h ? 'D' : isSlow ? 'P' : 'Needs review' in lower ? 'S' : 'S',
        quote: sentence,
        certainty: is24h || isSlow ? 'High' : 'Needs review',
        reason: is24h
          ? '24-hour confirmed incident notification meets policy SLA.'
          : isSlow
            ? 'Delayed incident notification (10 business days) fails 24-hour SLA.'
            : 'Incident notice clause requires SLA review.',
        category: 'Incident notice',
      });
    }

    // Q5: Continuity / DR
    if (/\b(?:disaster recovery|failover|bcp|rto|rpo)\b/i.test(sentence)) {
      const tested = /\b(?:test(?:ed|ing)?|completed)\b/i.test(sentence);
      tryAddClaim({
        questionId: 'Q5',
        proposedGrade: tested ? 'D' : 'S',
        quote: sentence,
        certainty: tested ? 'High' : 'Needs review',
        reason: tested ? 'Tested disaster recovery metrics documented.' : 'Continuity claim without test result.',
        category: 'Continuity',
      });
    }

    // Q6: Data residency (including approved BD/SG vs third-country overflow)
    if (
      /\b(?:singapore|bangladesh|virginia|united states|us-east|eu-west|stored and processed|data residency|overflow transcription)\b/i.test(
        sentence
      )
    ) {
      const foreign = /\b(?:virginia|united states|us-east|eu-|london|ireland|third-country)\b/i.test(sentence);
      const negForeign = /\b(?:no\s+us|without\s+cedar|no\s+third-country|only\s+in\s+singapore|singapore\s+only|bangladesh)\b/i.test(
        sentence
      );
      if (foreign && !negForeign) {
        tryAddClaim({
          questionId: 'Q6',
          proposedGrade: 'N',
          quote: sentence,
          certainty: 'High',
          reason: 'Discloses processing outside approved Singapore/Bangladesh residency policy.',
          category: 'Residency',
        });
      } else if (/\b(?:singapore|bangladesh)\b/i.test(sentence)) {
        tryAddClaim({
          questionId: 'Q6',
          proposedGrade: 'D',
          quote: sentence,
          certainty: 'High',
          reason: 'Restricts storage and processing to approved region (Singapore/Bangladesh).',
          category: 'Residency',
        });
      }
    }

    // Q7: Retention and deletion
    if (/\b(?:retention|cryptographic deletion|deleted within|purge)\b/i.test(sentence)) {
      tryAddClaim({
        questionId: 'Q7',
        proposedGrade: /\b(?:days|90-day|14 days|certified)\b/i.test(sentence) ? 'D' : 'S',
        quote: sentence,
        certainty: 'High',
        reason: 'Retention and deletion timelines specified.',
        category: 'Retention',
      });
    }

    // Q8: Training on customer data (explicit rules + paraphrases!)
    if (
      /\b(?:train|improve(?:s|ing)?\s+(?:its\s+|any\s+)?models?|enhance\s+its\s+algorithms|fine-tune|proprietary\s+scoring\s+models)\b/i.test(
        sentence
      )
    ) {
      const prohibitsTraining =
        /\b(?:never\s+use\s+customer\s+data\s+to\s+train|will\s+not\s+use\s+customer\s+content.*train|prohibit(?:s|ed)?\s+training|excluded\s+from\s+training)\b/i.test(
          sentence
        );
      const allowsTraining =
        /\b(?:may\s+use\s+de-?identified\s+customer\s+content\s+to\s+improve|retain\s+and\s+analyse\s+customer\s+inputs\s+to\s+enhance\s+its\s+algorithms|retains\s+customer\s+inputs.*train|use\s+customer\s+(?:data|inputs)\s+to\s+(?:train|improve|enhance))\b/i.test(
          sentence
        );

      if (prohibitsTraining && !allowsTraining) {
        tryAddClaim({
          questionId: 'Q8',
          proposedGrade: 'D',
          quote: sentence,
          certainty: 'High',
          reason: 'Prohibits using customer or de-identified data to train or improve models.',
          category: 'AI training',
        });
      } else if (allowsTraining) {
        tryAddClaim({
          questionId: 'Q8',
          proposedGrade: 'N',
          quote: sentence,
          certainty: 'High',
          reason: 'Permits retaining/using customer inputs to train, improve, or enhance models/algorithms.',
          category: 'AI training',
        });
      } else {
        tryAddClaim({
          questionId: 'Q8',
          proposedGrade: 'P',
          quote: sentence,
          certainty: 'Needs review',
          reason: 'Ambiguous model training/improvement clause requires analyst review.',
          category: 'AI training',
        });
      }
    }

    // Q9: AI evaluation, bias testing & human oversight
    if (/\b(?:bias|red-team|human\s+(?:analyst\s+)?(?:review|override|sign-off|in-the-loop)|eval(?:uation)?|bleu\/rouge)\b/i.test(sentence)) {
      const stillPilot = /\b(?:in\s+pilot|no\s+bias\s+testing|no\s+human-in-the-loop|incomplete)\b/i.test(sentence);
      const fullEval = /\b(?:passed|mandatory|quarterly\s+bias)\b/i.test(sentence) && !stillPilot;
      tryAddClaim({
        questionId: 'Q9',
        proposedGrade: fullEval ? 'D' : /\bno\s+bias\b/i.test(sentence) ? 'N' : 'P',
        quote: sentence,
        certainty: fullEval || stillPilot ? 'High' : 'Needs review',
        reason: fullEval
          ? 'Bias evaluation and mandatory human override documented.'
          : 'AI bias evaluation or human override is incomplete / in pilot.',
        category: 'AI oversight',
      });
    }

    // Q10: Subprocessor disclosure
    if (/\b(?:subprocessor|subcontract|cedar speech|atlas model api)\b/i.test(sentence)) {
      const updatedNoCedar = /\b(?:cedar speech permanently removed|updated subprocessor list|publishes approved subprocessors)\b/i.test(
        sentence
      );
      tryAddClaim({
        questionId: 'Q10',
        proposedGrade: updatedNoCedar ? 'D' : 'S',
        quote: sentence,
        certainty: updatedNoCedar ? 'High' : 'Medium',
        reason: updatedNoCedar
          ? 'Updated subprocessor disclosure documented.'
          : 'Subprocessor entry requires register verification.',
        category: 'Subprocessors',
      });
    }

    // Q11: Vulnerability testing
    if (/\b(?:penetration test|pentest|vulnerability)\b/i.test(sentence)) {
      tryAddClaim({
        questionId: 'Q11',
        proposedGrade: /\b(?:independent|semi-annually|crest|executive summary)\b/i.test(sentence) ? 'D' : 'S',
        quote: sentence,
        certainty: 'High',
        reason: 'Independent penetration testing cadence documented.',
        category: 'Vulnerability testing',
      });
    }

    // Q12: Exit plan
    if (/\b(?:exit|transition assistance|decommissioning|wav bundles)\b/i.test(sentence)) {
      const noExit = /\bno\s+exit\b/i.test(sentence);
      tryAddClaim({
        questionId: 'Q12',
        proposedGrade: noExit ? 'N' : 'D',
        quote: sentence,
        certainty: 'High',
        reason: noExit ? 'Contract lacks exit and transition assistance.' : 'Exit export and transition SLA documented.',
        category: 'Exit plan',
      });
    }
  }

  const claims = Array.from(claimsMap.values());
  return {
    mode: 'Rules mode',
    claims,
    quarantined,
    unsupportedDropped,
    summary: `Rules mode extracted ${claims.length} quote-verified claims, quarantined ${quarantined.length} prompt-injection passage(s), and dropped ${unsupportedDropped} unsupported items.`,
  };
}

export interface ContradictionPair {
  id: string;
  questionId: QuestionId;
  topic: string;
  severity: 'Critical' | 'High';
  claimDocId: string;
  claimQuote: string;
  counterDocId: string;
  counterQuote: string;
  explanation: string;
  status: 'open' | 'resolved';
}

export function detectContradictionsRulesMode(
  documents: Array<{ id: string; docType: string; content: string }>
): ContradictionPair[] {
  const contradictions: ContradictionPair[] = [];
  const fullPairs: Array<{
    q: QuestionId;
    topic: string;
    severity: 'Critical' | 'High';
    posRegex: RegExp;
    negRegex: RegExp;
    remediationRegex?: RegExp;
    explanation: string;
  }> = [
    {
      q: 'Q8',
      topic: 'AI model training on customer data',
      severity: 'Critical',
      posRegex: /We never use customer data to train our models\./i,
      negRegex: /Provider may use de-identified Customer Content to improve its models and services\./i,
      remediationRegex: /Provider will not use Customer Content, including de-identified content, to train or improve any model\./i,
      explanation: 'Questionnaire claims zero training use while Draft Contract §4.2 permits improving models on de-identified data.',
    },
    {
      q: 'Q6',
      topic: 'Data residency & cross-border overflow',
      severity: 'Critical',
      posRegex: /All customer data is stored and processed in Singapore only\./i,
      negRegex: /Overflow transcription is performed by Cedar Speech in Virginia, United States\./i,
      remediationRegex: /Customer Content will be stored and processed only in Singapore\./i,
      explanation: 'Questionnaire claims Singapore-only storage while Subprocessor List D4 routes overflow transcription to Virginia, US.',
    },
    {
      q: 'Q4',
      topic: 'Security incident notification SLA',
      severity: 'High',
      posRegex: /We notify customers of security incidents within 24 hours\./i,
      negRegex: /Provider will notify Customer of a confirmed Security Incident within ten \(10\) business days\./i,
      remediationRegex: /Provider will notify Customer within 24 hours of confirming a Security Incident\./i,
      explanation: 'Questionnaire promises 24-hour notification while Draft Contract §7.1 gives ten (10) business days.',
    },
  ];

  for (const rule of fullPairs) {
    // Check if a remediation document overrides/resolves it
    const remDoc = rule.remediationRegex
      ? documents.find((d) => d.docType === 'remediation' && rule.remediationRegex!.test(d.content))
      : undefined;

    let posDoc: { id: string; quote: string } | null = null;
    let negDoc: { id: string; quote: string } | null = null;

    for (const d of documents) {
      const mPos = rule.posRegex.exec(d.content);
      if (mPos && !posDoc) posDoc = { id: d.id, quote: mPos[0] };
      const mNeg = rule.negRegex.exec(d.content);
      if (mNeg && !negDoc) negDoc = { id: d.id, quote: mNeg[0] };
    }

    if (posDoc && negDoc) {
      contradictions.push({
        id: `CTR-${rule.q}`,
        questionId: rule.q,
        topic: rule.topic,
        severity: rule.severity,
        claimDocId: posDoc.id,
        claimQuote: posDoc.quote,
        counterDocId: negDoc.id,
        counterQuote: negDoc.quote,
        explanation: rule.explanation,
        status: remDoc ? 'resolved' : 'open',
      });
    }
  }

  return contradictions;
}

export function classifyAndRedactForModel(
  text: string,
  classification: DataClassification
): {
  allowModel: boolean;
  redactedText: string;
  redactionCount: number;
  reason: string | null;
} {
  if (classification === 'Restricted') {
    return {
      allowModel: false,
      redactedText: '',
      redactionCount: 0,
      reason: 'Restricted classification never leaves local Rules mode.',
    };
  }
  if (classification === 'Public' || classification === 'Internal') {
    return {
      allowModel: true,
      redactedText: text,
      redactionCount: 0,
      reason: null,
    };
  }

  // Confidential: redact emails, phones, account numbers, and named personal identifiers
  let count = 0;
  let out = text;

  const patterns: Array<[RegExp, string]> = [
    [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]'],
    [/\b(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)\d{3,4}[\s-]?\d{4}\b/g, '[REDACTED_PHONE]'],
    [/\b(?:acct|account|iban|card)[\s#:]*[A-Z0-9-]{6,20}\b/gi, '[REDACTED_ACCOUNT]'],
    [/\b(?:Contact|Submitted by|Name)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/g, 'Contact: [REDACTED_NAME]'],
  ];

  for (const [re, replacement] of patterns) {
    out = out.replace(re, () => {
      count++;
      return replacement;
    });
  }

  return {
    allowModel: true,
    redactedText: out,
    redactionCount: count,
    reason: null,
  };
}

export function normalizeProposedGrades(grades: Partial<ControlGrades>): Partial<ControlGrades> {
  const out: Partial<ControlGrades> = {};
  for (const [k, v] of Object.entries(grades)) {
    if (v) out[k as QuestionId] = v;
  }
  return out;
}

export function safeTextMatches(query: string, content: string): boolean {
  const q = normalizeWhitespace(query).toLowerCase();
  if (!q) return true;
  return normalizeWhitespace(content).toLowerCase().includes(q);
}
