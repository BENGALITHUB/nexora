import type { ModerationAction, ModerationSeverity } from "./moderationRule.model.js";

export interface ModerationRuleInput {
    ruleId: string;
    term: string;
    normalizedTerm?: string;
    isPhrase?: boolean;
    severity: ModerationSeverity;
    action: ModerationAction;
    active?: boolean;
}

export interface MatchedRuleSummary {
    ruleId: string;
    term: string;
    severity: ModerationSeverity;
    action: ModerationAction;
}

export interface ModerationEvaluationResult {
    action: "NONE" | ModerationAction;
    moderationStatus: "PUBLISHED" | "FLAGGED";
    originalComment: string;
    filteredComment: string;
    matchedRules: MatchedRuleSummary[];
}

const LEET_MAP: Record<string, string> = {
    "@": "a",
    "4": "a",
    "3": "e",
    "1": "i",
    "!": "i",
    "|": "i",
    "0": "o",
    "$": "s",
    "5": "s",
    "7": "t",
    "8": "b",
    "9": "g",
};

function collapseRepeats(input: string): string {
    return input.replace(/(.)\1+/g, "$1");
}

/**
 * Normalize a single token: convert common leetspeak characters,
 * strip internal obfuscation punctuation (., -, _, *, '), and lowercase.
 */
export function normalizeTokenForMatch(rawToken: string): string {
    let mapped = "";
    for (const ch of rawToken.toLowerCase()) {
        if (LEET_MAP[ch]) {
            mapped += LEET_MAP[ch];
        } else if (/[a-z0-9]/.test(ch)) {
            mapped += ch;
        }
        // Internal punctuation/separators (., -, _, *, ') are stripped
    }
    return mapped;
}

export function normalizeRuleTerm(rawTerm: string): { normalizedTerm: string; isPhrase: boolean } {
    const words = rawTerm
        .trim()
        .split(/\s+/)
        .map((w) => normalizeTokenForMatch(w))
        .filter(Boolean);
    return {
        normalizedTerm: words.join(" "),
        isPhrase: words.length > 1,
    };
}

function tokenMatches(candidateNorm: string, ruleNormWord: string): boolean {
    if (!candidateNorm || !ruleNormWord) return false;
    if (candidateNorm === ruleNormWord) return true;
    // Allow repeated-character elongation matching (e.g. "fuuuuck" -> "fuck", "baaaad" -> "bad")
    // only for words of length >= 3 to prevent false positives on short ordinary words.
    if (ruleNormWord.length >= 3) {
        return collapseRepeats(candidateNorm) === collapseRepeats(ruleNormWord);
    }
    return false;
}

function maskCoreToken(core: string): string {
    if (!core) return core;
    if (core.length === 1) return "*";
    return `${core[0]}${"*".repeat(Math.max(2, core.length - 1))}`;
}

interface Segment {
    raw: string;
    isWord: boolean;
    leading: string;
    core: string;
    trailing: string;
    norm: string;
}

/**
 * Split comment preserving exact delimiters so masked text retains original punctuation & spacing.
 * Sentence/clause delimiters (whitespace, comma, semicolon, colon, quotes, parens, slashes)
 * separate tokens, whereas obfuscation characters (., -, _, *, @, $, !) stay attached inside
 * the token unless at the leading/trailing edge.
 */
function tokenizeComment(text: string): Segment[] {
    const parts = text.split(/(\s+|[,;:"()[\]{}/\\]+)/);
    return parts.map((raw) => {
        if (!raw || /^(\s+|[,;:"()[\]{}/\\]+)$/.test(raw)) {
            return { raw, isWord: false, leading: raw, core: "", trailing: "", norm: "" };
        }
        const match = raw.match(/^([^a-zA-Z0-9@$]*)(.*?)([^a-zA-Z0-9@$]*)$/);
        const leading = match?.[1] || "";
        const core = match?.[2] || "";
        const trailing = match?.[3] || "";
        const norm = normalizeTokenForMatch(core);
        return {
            raw,
            isWord: norm.length > 0,
            leading,
            core,
            trailing,
            norm,
        };
    });
}

export function evaluateReviewContent(
    rawComment: string,
    rules: ModerationRuleInput[]
): ModerationEvaluationResult {
    const originalComment = typeof rawComment === "string" ? rawComment : "";
    const trimmed = originalComment.trim();
    if (!trimmed || !Array.isArray(rules) || rules.length === 0) {
        return {
            action: "NONE",
            moderationStatus: "PUBLISHED",
            originalComment,
            filteredComment: originalComment,
            matchedRules: [],
        };
    }

    const activeRules = rules.filter((r) => r.active !== false);
    if (activeRules.length === 0) {
        return {
            action: "NONE",
            moderationStatus: "PUBLISHED",
            originalComment,
            filteredComment: originalComment,
            matchedRules: [],
        };
    }

    const segments = tokenizeComment(originalComment);
    const wordIndices: number[] = [];
    for (let i = 0; i < segments.length; i++) {
        if (segments[i].isWord) wordIndices.push(i);
    }

    const maskedSegmentIndices = new Set<number>();
    const matchedMap = new Map<string, MatchedRuleSummary>();

    for (const rule of activeRules) {
        const { normalizedTerm } = normalizeRuleTerm(rule.term);
        const ruleWords = normalizedTerm.split(" ").filter(Boolean);
        if (ruleWords.length === 0) continue;

        let ruleMatched = false;
        if (ruleWords.length === 1) {
            const target = ruleWords[0];
            for (const segIdx of wordIndices) {
                if (tokenMatches(segments[segIdx].norm, target)) {
                    ruleMatched = true;
                    if (rule.action === "MASK") {
                        maskedSegmentIndices.add(segIdx);
                    }
                }
            }
        } else {
            for (let w = 0; w <= wordIndices.length - ruleWords.length; w++) {
                let allMatch = true;
                for (let k = 0; k < ruleWords.length; k++) {
                    const segIdx = wordIndices[w + k];
                    if (!tokenMatches(segments[segIdx].norm, ruleWords[k])) {
                        allMatch = false;
                        break;
                    }
                }
                if (allMatch) {
                    ruleMatched = true;
                    if (rule.action === "MASK") {
                        for (let k = 0; k < ruleWords.length; k++) {
                            maskedSegmentIndices.add(wordIndices[w + k]);
                        }
                    }
                }
            }
        }

        if (ruleMatched) {
            matchedMap.set(rule.ruleId, {
                ruleId: rule.ruleId,
                term: rule.term,
                severity: rule.severity,
                action: rule.action,
            });
        }
    }

    const matchedRules = Array.from(matchedMap.values());
    if (matchedRules.length === 0) {
        return {
            action: "NONE",
            moderationStatus: "PUBLISHED",
            originalComment,
            filteredComment: originalComment,
            matchedRules: [],
        };
    }

    const hasHold = matchedRules.some((r) => r.action === "HOLD");
    const filteredComment = segments
        .map((seg, idx) =>
            maskedSegmentIndices.has(idx)
                ? `${seg.leading}${maskCoreToken(seg.core)}${seg.trailing}`
                : seg.raw
        )
        .join("");

    return {
        action: hasHold ? "HOLD" : "MASK",
        moderationStatus: hasHold ? "FLAGGED" : "PUBLISHED",
        originalComment,
        filteredComment,
        matchedRules,
    };
}
