export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type CostStatus = 'free_local' | 'free_tier' | 'paid' | 'unverified';

export interface Tool {
  name: string;
  costStatus: CostStatus;
  costNote: string;
  sourceUrl: string | null;
  checkedAt: string | null;
}

export interface IdeOption {
  name: string;
  bestFor: string;
  setupSteps: string[];
}

export interface DesignPalette {
  name: string;
  rationale: string;
  fontPair: string;
  colors: {
    background: string;
    surface: string;
    primary: string;
    accent: string;
    text: string;
  };
}

export interface CredentialRequirement {
  envVar: string;
  provider: string;
  howToGet: string;
  required: boolean;
}

export interface ClarifyingQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface Stage {
  id: string;
  title: string;
  action: string;
  why: string;
  doneWhen: string;
  tools: Tool[];
  ideOptions?: IdeOption[];
  designPalettes?: DesignPalette[];
  credentials?: CredentialRequirement[];
  checklist?: string[];
}

export interface Plan {
  id: string;
  name: string;
  summary: string;
  tradeoff: string;
  difficulty: Difficulty;
  costSummary: string;
  stages: Stage[];
}

export interface Roadmap {
  version: '1';
  id: string;
  title: string;
  idea: string;
  clarifyingQuestions?: ClarifyingQuestion[];
  plans: Plan[];
}

export type ErrorCode =
  | 'invalid_input'
  | 'unauthorized'
  | 'not_found'
  | 'generation_limit'
  | 'upstream_error'
  | 'unavailable'
  | 'timeout';

export interface ErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
    requestId: string;
  };
}

export interface RawProviderStage {
  title: string;
  action: string;
  why: string;
  doneWhen: string;
  toolNames: string[];
  ideOptions?: IdeOption[];
  designPalettes?: DesignPalette[];
  credentials?: CredentialRequirement[];
  checklist?: string[];
}

export interface RawProviderPlan {
  name: string;
  summary: string;
  tradeoff: string;
  difficulty: Difficulty;
  costSummary: string;
  stages: RawProviderStage[];
}

export interface RawProviderRoadmap {
  refusalReason?: string | null;
  title: string;
  clarifyingQuestions?: Array<{ question: string; options: string[] }>;
  plans: RawProviderPlan[];
}

export interface TokenUsage {
  promptTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface ProviderResult {
  raw: RawProviderRoadmap;
  usage?: TokenUsage;
}
