import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020Import from 'ajv/dist/2020.js';
import addFormatsImport from 'ajv-formats';
import { enrichTool } from '../catalog/tools.js';
import type { Plan, RawProviderRoadmap, Roadmap, Stage, Tool } from '../types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RELATIVE_SCHEMA_PATH = path.resolve(__dirname, '../../../../contracts/roadmap-v1.schema.json');
const CWD_SCHEMA_PATH = path.resolve(process.cwd(), 'contracts/roadmap-v1.schema.json');
const SCHEMA_PATH = fs.existsSync(RELATIVE_SCHEMA_PATH) ? RELATIVE_SCHEMA_PATH : CWD_SCHEMA_PATH;

const schemaJson = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));

const Ajv2020 = (Ajv2020Import as unknown as { default?: typeof Ajv2020Import.default }).default ?? (Ajv2020Import as unknown as typeof Ajv2020Import.default);
const addFormats = (addFormatsImport as unknown as { default?: typeof addFormatsImport.default }).default ?? (addFormatsImport as unknown as typeof addFormatsImport.default);

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);

const validateRoadmapSchema = ajv.compile<Roadmap>(schemaJson);
const validateRequestSchema = ajv.compile<{ idea: string }>({
  $schema: schemaJson.$schema,
  ...schemaJson.$defs.request,
  $defs: schemaJson.$defs,
});

export interface RequestValidationResult {
  ok: boolean;
  idea?: string;
  message?: string;
}

export function validateRoadmapRequest(body: unknown): RequestValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Request body must be a JSON object with an "idea" field.' };
  }

  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 1 || keys[0] !== 'idea' || typeof record.idea !== 'string') {
    return { ok: false, message: 'Request body must contain only a string "idea" field.' };
  }

  const trimmed = record.idea.trim();
  const codePointLength = Array.from(trimmed).length;
  if (codePointLength < 12 || codePointLength > 1500) {
    return {
      ok: false,
      message: 'Idea must be between 12 and 1,500 characters after trimming.',
    };
  }

  const normalized = { idea: trimmed };
  if (!validateRequestSchema(normalized)) {
    return {
      ok: false,
      message: 'Idea does not match the required input format.',
    };
  }

  return { ok: true, idea: trimmed };
}

function toUrlSafeSlug(text: string, fallback: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return slug.length > 0 ? slug : fallback;
}

function normalizeForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanPlainText(text: unknown): string {
  if (typeof text !== 'string') return '';
  return text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface BuildAndValidateResult {
  ok: boolean;
  roadmap?: Roadmap;
  reason?: string;
  refused?: boolean;
  refusalMessage?: string;
}

const TRIVIAL_DONE_WHEN = new Set(['done', 'n/a', 'na', 'none', 'todo', 'tbd', 'complete', 'completed']);

export function buildAndValidateRoadmap(
  raw: RawProviderRoadmap,
  trimmedIdea: string,
  catalogStaleDays: number,
  now: Date = new Date()
): BuildAndValidateResult {
  if (raw.refusalReason && raw.refusalReason.trim().length > 0) {
    return {
      ok: false,
      refused: true,
      refusalMessage: 'This project idea cannot be planned because it involves unsafe or harmful activities.',
    };
  }

  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.plans)) {
    return { ok: false, reason: 'Provider response did not include a plans array.' };
  }

  const title = cleanPlainText(raw.title);
  if (!title) {
    return { ok: false, reason: 'Roadmap title is missing.' };
  }

  if (raw.plans.length !== 3) {
    return { ok: false, reason: `Expected 3 plans, received ${raw.plans.length}.` };
  }

  const usedPlanIds = new Set<string>();
  const plans: Plan[] = raw.plans.map((rawPlan, planIndex) => {
    const baseSlug = toUrlSafeSlug(rawPlan.name ?? '', `plan-${planIndex + 1}`);
    let planId = baseSlug;
    let suffix = 2;
    while (usedPlanIds.has(planId)) {
      planId = `${baseSlug}-${suffix++}`;
    }
    usedPlanIds.add(planId);

    const rawStages = Array.isArray(rawPlan.stages) ? rawPlan.stages : [];
    const stages: Stage[] = rawStages.map((rawStage, stageIndex) => {
      const seenToolNames = new Set<string>();
      const tools: Tool[] = [];
      if (Array.isArray(rawStage.toolNames)) {
        for (const toolName of rawStage.toolNames) {
          const cleanedTool = cleanPlainText(toolName);
          if (!cleanedTool) continue;
          const enriched = enrichTool(cleanedTool, catalogStaleDays, now);
          const key = enriched.name.toLowerCase();
          if (!seenToolNames.has(key)) {
            seenToolNames.add(key);
            tools.push(enriched);
          }
        }
      }

      return {
        id: `step-${stageIndex + 1}`,
        title: cleanPlainText(rawStage.title),
        action: cleanPlainText(rawStage.action),
        why: cleanPlainText(rawStage.why),
        doneWhen: cleanPlainText(rawStage.doneWhen),
        tools,
      };
    });

    return {
      id: planId,
      name: cleanPlainText(rawPlan.name),
      summary: cleanPlainText(rawPlan.summary),
      tradeoff: cleanPlainText(rawPlan.tradeoff),
      difficulty: rawPlan.difficulty,
      costSummary: cleanPlainText(rawPlan.costSummary),
      stages,
    };
  });

  const roadmap: Roadmap = {
    version: '1',
    id: `rm-${crypto.randomBytes(6).toString('base64url')}`,
    title,
    idea: trimmedIdea,
    plans,
  };

  // 1. JSON Schema validation against authoritative contract
  if (!validateRoadmapSchema(roadmap)) {
    const firstErr = validateRoadmapSchema.errors?.[0];
    return {
      ok: false,
      reason: `Schema validation failed: ${firstErr?.instancePath || '/'} ${firstErr?.message ?? 'invalid'}`,
    };
  }

  // 2. Unique plan IDs and unique stage IDs per plan
  if (new Set(roadmap.plans.map((p) => p.id)).size !== roadmap.plans.length) {
    return { ok: false, reason: 'Duplicate plan IDs detected.' };
  }

  for (const plan of roadmap.plans) {
    if (plan.stages.length < 3 || plan.stages.length > 8) {
      return { ok: false, reason: `Plan "${plan.name}" has ${plan.stages.length} stages (must be 3-8).` };
    }
    if (new Set(plan.stages.map((s) => s.id)).size !== plan.stages.length) {
      return { ok: false, reason: `Duplicate stage IDs in plan "${plan.name}".` };
    }

    // 3. Missing / trivial completion checks & repeated stages
    const seenTitles = new Set<string>();
    const seenActions = new Set<string>();

    for (const stage of plan.stages) {
      const normDone = normalizeForComparison(stage.doneWhen);
      if (normDone.length < 8 || TRIVIAL_DONE_WHEN.has(normDone)) {
        return {
          ok: false,
          reason: `Stage "${stage.title}" in plan "${plan.name}" is missing a testable completion check.`,
        };
      }

      const normTitle = normalizeForComparison(stage.title);
      const normAction = normalizeForComparison(stage.action);
      if (seenTitles.has(normTitle) || seenActions.has(normAction)) {
        return {
          ok: false,
          reason: `Repeated stage detected in plan "${plan.name}": "${stage.title}".`,
        };
      }
      seenTitles.add(normTitle);
      seenActions.add(normAction);
    }
  }

  // 4. Obvious duplicate plans
  const planNames = new Set<string>();
  const planSummaries = new Set<string>();
  const planStageSignatures = new Set<string>();

  for (const plan of roadmap.plans) {
    const normName = normalizeForComparison(plan.name);
    const normSummary = normalizeForComparison(plan.summary);
    const stageSig = plan.stages.map((s) => normalizeForComparison(s.title)).join('|');

    if (planNames.has(normName) || planSummaries.has(normSummary) || planStageSignatures.has(stageSig)) {
      return {
        ok: false,
        reason: 'Two or more generated plans are obvious duplicates.',
      };
    }
    planNames.add(normName);
    planSummaries.add(normSummary);
    planStageSignatures.add(stageSig);
  }

  return { ok: true, roadmap };
}
