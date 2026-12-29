export type Mode = 'chrome162' | 'spec';
export type Confidence = 'high' | 'medium' | 'low';
export type Severity = 'error' | 'warning' | 'info';
export type Verdict = 'works' | 'partial' | 'breaks' | 'none';
export type EntryPoint = 'window.toolManager' | 'document.modelContext' | 'navigator.modelContext';
export type Scalar = string | number | boolean | null;

export interface Evidence {
  kind: 'code' | 'html' | 'runtime';
  /** Script or page URL. */
  file: string;
  line?: number;
  column?: number;
  /** Character offset, the useful locator in minified files. */
  offset?: number;
  snippet?: string;
  note?: string;
}

/** A fact about the page. Rules in the ruleset match on `type` and `attrs`. */
export interface Signal {
  type: string;
  attrs: Record<string, Scalar>;
  confidence: Confidence;
  evidence?: Evidence;
}

export interface RuleMatch {
  signal: string;
  where: Record<string, Scalar | Scalar[]>;
}
export interface Rule {
  id: string;
  title: string;
  severity: Record<Mode, Severity | null>;
  penalty: number;
  breaks?: boolean;
  match: RuleMatch;
  evidenceFrom?: RuleMatch;
  explanation: string;
  fix: string;
  example: string;
}
export interface LibraryRule {
  id: string;
  patterns: string[];
  firstToolManagerVersion: string | null;
  checkedVersion: string;
}
export interface Ruleset {
  id: string;
  version: string;
  verifiedAt: string;
  target: { milestone: number; chromeVersion: string; legacyRemovalMilestone: number; specCommit: string };
  sources: string[];
  browser: { chromeArgs: string[]; legacyArgs: string[]; note: string };
  modes: Record<Mode, { label: string; description: string }>;
  entryPoints: Record<string, { generation: 'current' | 'legacy' }>;
  options: { current: string[]; deprecated: Record<string, string> };
  toolShape: { naturalLanguageKey: string; requiredNaturalLanguageKeys: string[]; legacyTopLevelKeys: string[] };
  libraries: LibraryRule[];
  scoring: {
    start: number;
    confidenceMultiplier: Record<Confidence, number>;
    verdictCaps: { breaks: number; partial: number; works: number };
  };
  rules: Rule[];
}

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  confidence: Confidence;
  explanation: string;
  fix: string;
  example: string;
  evidence: Evidence[];
  /** Matches found, which can exceed the evidence shown. */
  occurrences: number;
}

export interface ScriptSource {
  url: string;
  code: string;
  kind: 'module' | 'classic';
  /** Offset of an inline script within its page. */
  inline: boolean;
  lineOffset?: number;
  via: 'html' | 'import' | 'browser';
}

export interface StaticResult {
  signals: Signal[];
  scriptsAnalyzed: number;
  scriptsWithWebMcp: string[];
  scriptsFailed: { url: string; reason: string }[];
  /** Left unread because a limit was reached. */
  scriptsSkipped: number;
  minifiedScripts: number;
  originTrial: OriginTrialStatus;
}
export interface OriginTrialStatus {
  status: 'valid' | 'expired' | 'none';
  expires?: string;
}

export interface ObservedTool {
  name: string;
  description: string;
  inputSchema: unknown;
  /** True when Chrome holds a description and a schema for it. */
  agentVisible: boolean;
  /** False when only a polyfill on the page holds it. */
  native: boolean;
  frame: string;
}
export interface RuntimeCall {
  entry: EntryPoint;
  method: string;
  native: boolean;
  toolName: string;
  description: string;
  arg1Keys: string[];
  arg2Keys: string[] | null;
  nlpKeys: string[] | null;
  outcome: 'ok' | 'rejected' | 'pending';
  error?: string;
  frame: string;
  atMs: number;
}
export type Profile = 'chrome162' | 'legacy';
export interface DynamicResult {
  profile: Profile;
  chromeVersion: string;
  finalUrl: string;
  httpStatus: number;
  entryPointsPresent: EntryPoint[];
  calls: RuntimeCall[];
  tools: ObservedTool[];
  staleTools: string[];
  routeChange: 'not-tried' | 'no-link' | 'full-navigation' | 'spa';
  scripts: ScriptSource[];
  originTrialTokens: string[];
  /** `toolname` of each form in the rendered page. */
  forms: string[];
  html: string;
  blockedRequests: number;
  notes: string[];
}

export interface ScoreLine { reason: string; points: number }
export interface ModeResult {
  verdict: Verdict;
  verdictLabel: string;
  summary: string;
  score: number | null;
  scoreBreakdown: ScoreLine[];
  findings: Finding[];
}
export interface CheckResult {
  url: string;
  finalUrl: string;
  checkedAt: string;
  ruleset: { id: string; version: string; verifiedAt: string };
  chromeVersion: string | null;
  modes: Partial<Record<Mode, ModeResult>>;
  m166: { ready: boolean | null; reason: string };
  tools: { name: string; description: string; inputSchema: unknown; agentVisible: boolean }[];
  toolCount: number | null;
  /** Tools seen when the old API is turned back on. Null when that pass did not run. */
  legacyToolCount: number | null;
  entryPoints: EntryPoint[];
  originTrial: OriginTrialStatus;
  stats: { scriptsAnalyzed: number; scriptsWithWebMcp: string[]; scriptsFailed: number; scriptsSkipped: number; minifiedScripts: number; calls: number };
  notes: string[];
}

export class CheckError extends Error {
  readonly code: 'invalid-url' | 'blocked-target' | 'robots' | 'fetch-failed' | 'browser-failed';
  constructor(code: CheckError['code'], message: string) {
    super(message);
    this.name = 'CheckError';
    this.code = code;
  }
}
