import { Router, type Request, type Response } from 'express';
import type { AuthContext } from '../middleware/auth.js';
import type { ErrorCode, ErrorResponse, Roadmap } from '../types.js';

const ID_RE = /^[A-Za-z0-9_-]+$/;

function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string
): void {
  const requestId = (res.locals.requestId as string) || 'unknown';
  res.setHeader('Cache-Control', 'no-store');
  res.locals.outcome = code;
  const payload: ErrorResponse = {
    error: {
      code,
      message,
      requestId,
    },
  };
  res.status(status).json(payload);
}

function getAuth(res: Response): AuthContext {
  return res.locals.auth as AuthContext;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidRoadmapPayload(value: unknown): value is Roadmap {
  if (!isRecord(value)) return false;
  if (value.version !== '1') return false;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) return false;
  if (typeof value.title !== 'string' || value.title.trim().length === 0) return false;
  if (typeof value.idea !== 'string' || value.idea.trim().length < 12) return false;
  if (!Array.isArray(value.plans) || value.plans.length !== 3) return false;
  return value.plans.every(
    (plan) =>
      isRecord(plan) &&
      typeof plan.id === 'string' &&
      ID_RE.test(plan.id) &&
      typeof plan.name === 'string' &&
      Array.isArray(plan.stages) &&
      plan.stages.length >= 1
  );
}

export function createNotebookRouter(): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response) => {
    const { userId, email, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    const [profileRes, projectsRes, draftRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, email, last_opened_path, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle(),
      supabase
        .from('projects')
        .select(
          'id, client_roadmap_id, title, idea, roadmap, selected_plan_id, selected_palette, remembered_stages, checklist_state, sort_order, created_at, updated_at'
        )
        .eq('user_id', userId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('user_drafts')
        .select('idea_draft, updated_at')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (profileRes.error || projectsRes.error || draftRes.error) {
      sendError(res, 503, 'unavailable', 'Could not load your notebook right now.');
      return;
    }

    let profile = profileRes.data;
    if (!profile) {
      const fallbackName = email ? email.split('@')[0] : 'Notebook Owner';
      const { data: inserted, error: insertErr } = await supabase
        .from('profiles')
        .upsert({ id: userId, display_name: fallbackName, email }, { onConflict: 'id' })
        .select('id, display_name, email, last_opened_path, created_at, updated_at')
        .single();
      if (insertErr || !inserted) {
        sendError(res, 503, 'unavailable', 'Could not initialize your notebook profile.');
        return;
      }
      profile = inserted;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({
      profile,
      projects: projectsRes.data ?? [],
      draft: draftRes.data?.idea_draft ?? '',
    });
  });

  router.patch('/profile', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    if (!isRecord(req.body)) {
      sendError(res, 400, 'invalid_input', 'Invalid profile update payload.');
      return;
    }

    const updates: Record<string, unknown> = {};
    if ('displayName' in req.body) {
      if (typeof req.body.displayName !== 'string') {
        sendError(res, 400, 'invalid_input', 'displayName must be a string.');
        return;
      }
      const trimmed = req.body.displayName.trim().slice(0, 80);
      if (trimmed.length === 0) {
        sendError(res, 400, 'invalid_input', 'Display name cannot be empty.');
        return;
      }
      updates.display_name = trimmed;
    }

    if ('lastOpenedPath' in req.body) {
      if (
        req.body.lastOpenedPath !== null &&
        typeof req.body.lastOpenedPath !== 'string'
      ) {
        sendError(res, 400, 'invalid_input', 'lastOpenedPath must be a string or null.');
        return;
      }
      const path =
        typeof req.body.lastOpenedPath === 'string'
          ? req.body.lastOpenedPath.trim().slice(0, 240)
          : null;
      if (path !== null && !path.startsWith('/')) {
        sendError(res, 400, 'invalid_input', 'lastOpenedPath must be an internal path.');
        return;
      }
      updates.last_opened_path = path;
    }

    if (Object.keys(updates).length === 0) {
      sendError(res, 400, 'invalid_input', 'No valid profile fields supplied.');
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select('id, display_name, email, last_opened_path, created_at, updated_at')
      .single();

    if (error || !data) {
      sendError(res, 503, 'unavailable', 'Could not update your profile.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ profile: data });
  });

  router.put('/draft', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    if (!isRecord(req.body) || typeof req.body.ideaDraft !== 'string') {
      sendError(res, 400, 'invalid_input', 'ideaDraft must be a string.');
      return;
    }

    const ideaDraft = req.body.ideaDraft.slice(0, 2000);
    const { error } = await supabase
      .from('user_drafts')
      .upsert({ user_id: userId, idea_draft: ideaDraft }, { onConflict: 'user_id' });

    if (error) {
      sendError(res, 503, 'unavailable', 'Could not save your draft.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ draft: ideaDraft });
  });

  router.post('/projects', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    if (!isRecord(req.body) || !isValidRoadmapPayload(req.body.roadmap)) {
      sendError(res, 400, 'invalid_input', 'A valid roadmap payload is required.');
      return;
    }

    const roadmap = req.body.roadmap;
    const selectedPlanId =
      typeof req.body.selectedPlanId === 'string' &&
      roadmap.plans.some((p) => p.id === req.body.selectedPlanId)
        ? req.body.selectedPlanId
        : roadmap.plans[0].id;

    const selectedPalette =
      typeof req.body.selectedPalette === 'string' ? req.body.selectedPalette : null;
    const rememberedStages = isRecord(req.body.rememberedStages)
      ? req.body.rememberedStages
      : {};
    const checklistState = isRecord(req.body.checklistState)
      ? req.body.checklistState
      : {};

    const { data, error } = await supabase
      .from('projects')
      .upsert(
        {
          user_id: userId,
          client_roadmap_id: roadmap.id,
          title: roadmap.title,
          idea: roadmap.idea,
          roadmap,
          selected_plan_id: selectedPlanId,
          selected_palette: selectedPalette,
          remembered_stages: rememberedStages,
          checklist_state: checklistState,
        },
        { onConflict: 'user_id,client_roadmap_id' }
      )
      .select(
        'id, client_roadmap_id, title, idea, roadmap, selected_plan_id, selected_palette, remembered_stages, checklist_state, sort_order, created_at, updated_at'
      )
      .single();

    if (error || !data) {
      sendError(res, 503, 'unavailable', 'Could not save project to your notebook.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ project: data });
  });

  router.post('/projects/import', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    if (!isRecord(req.body) || !Array.isArray(req.body.items)) {
      sendError(res, 400, 'invalid_input', 'items array is required.');
      return;
    }

    const items = req.body.items.slice(0, 25);
    const rows = [];
    for (const item of items) {
      if (!isRecord(item) || !isValidRoadmapPayload(item.roadmap)) {
        sendError(res, 400, 'invalid_input', 'One or more imported roadmaps are invalid.');
        return;
      }
      const roadmap = item.roadmap;
      rows.push({
        user_id: userId,
        client_roadmap_id: roadmap.id,
        title: roadmap.title,
        idea: roadmap.idea,
        roadmap,
        selected_plan_id:
          typeof item.selectedPlanId === 'string' &&
          roadmap.plans.some((p) => p.id === item.selectedPlanId)
            ? item.selectedPlanId
            : roadmap.plans[0].id,
        selected_palette:
          typeof item.selectedPalette === 'string' ? item.selectedPalette : null,
        remembered_stages: isRecord(item.rememberedStages) ? item.rememberedStages : {},
        checklist_state: isRecord(item.checklistState) ? item.checklistState : {},
      });
    }

    if (rows.length === 0) {
      res.locals.outcome = 'ok';
      res.status(200).json({ imported: [] });
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .upsert(rows, { onConflict: 'user_id,client_roadmap_id' })
      .select(
        'id, client_roadmap_id, title, idea, roadmap, selected_plan_id, selected_palette, remembered_stages, checklist_state, sort_order, created_at, updated_at'
      );

    if (error) {
      sendError(res, 503, 'unavailable', 'Could not import saved roadmaps.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ imported: data ?? [] });
  });

  router.patch('/projects/:clientRoadmapId', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    const rawId = req.params.clientRoadmapId;
    const clientRoadmapId = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!clientRoadmapId || !ID_RE.test(clientRoadmapId)) {
      sendError(res, 400, 'invalid_input', 'Invalid project identifier.');
      return;
    }

    if (!isRecord(req.body)) {
      sendError(res, 400, 'invalid_input', 'Invalid update payload.');
      return;
    }

    const updates: Record<string, unknown> = {};
    if ('selectedPlanId' in req.body && typeof req.body.selectedPlanId === 'string') {
      updates.selected_plan_id = req.body.selectedPlanId;
    }
    if (
      'selectedPalette' in req.body &&
      (req.body.selectedPalette === null || typeof req.body.selectedPalette === 'string')
    ) {
      updates.selected_palette = req.body.selectedPalette;
    }
    if ('rememberedStages' in req.body && isRecord(req.body.rememberedStages)) {
      updates.remembered_stages = req.body.rememberedStages;
    }
    if ('checklistState' in req.body && isRecord(req.body.checklistState)) {
      updates.checklist_state = req.body.checklistState;
    }

    if (Object.keys(updates).length === 0) {
      sendError(res, 400, 'invalid_input', 'No valid project fields supplied.');
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('user_id', userId)
      .eq('client_roadmap_id', clientRoadmapId)
      .select(
        'id, client_roadmap_id, title, idea, roadmap, selected_plan_id, selected_palette, remembered_stages, checklist_state, sort_order, created_at, updated_at'
      )
      .maybeSingle();

    if (error) {
      sendError(res, 503, 'unavailable', 'Could not update project.');
      return;
    }
    if (!data) {
      sendError(res, 404, 'not_found', 'Project not found in your notebook.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ project: data });
  });

  router.delete('/projects/:clientRoadmapId', async (req: Request, res: Response) => {
    const { userId, supabase } = getAuth(res);
    res.setHeader('Cache-Control', 'no-store');

    const rawId = req.params.clientRoadmapId;
    const clientRoadmapId = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!clientRoadmapId || !ID_RE.test(clientRoadmapId)) {
      sendError(res, 400, 'invalid_input', 'Invalid project identifier.');
      return;
    }

    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('user_id', userId)
      .eq('client_roadmap_id', clientRoadmapId);

    if (error) {
      sendError(res, 503, 'unavailable', 'Could not delete project.');
      return;
    }

    res.locals.outcome = 'ok';
    res.status(200).json({ deleted: true });
  });

  return router;
}
