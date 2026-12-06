import type { Plan, Roadmap, Stage } from './roadmap'

export type NodeTone = 'amber' | 'indigo' | 'pink' | 'cyan' | 'mint'
export type NodeKind = 'start' | 'process' | 'decision' | 'finish'

export type WorkflowNode = {
  id: string
  kind: NodeKind
  label: string
  subtitle?: string
  tone: NodeTone
  x: number
  y: number
  width: number
  height: number
  planId?: string
  stage?: Stage
  branchId?: string
}

export type WorkflowEdge = {
  id: string
  from: string
  to: string
  label?: string
  branchId?: string
  loopBack?: boolean
}

export type WorkflowGraph = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  plans: Plan[]
}

export type NodePositionMap = Record<string, { x: number; y: number }>

const NODE_W = 168
const NODE_H = 54
const DIAMOND_SIZE = 104

export function parseSavedPositions(rememberedStages?: Record<string, unknown>): NodePositionMap {
  if (!rememberedStages || typeof rememberedStages !== 'object') return {}
  const raw = rememberedStages.__positions
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const result: NodePositionMap = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (
      val &&
      typeof val === 'object' &&
      typeof (val as { x?: unknown }).x === 'number' &&
      typeof (val as { y?: unknown }).y === 'number'
    ) {
      result[key] = {
        x: (val as { x: number }).x,
        y: (val as { y: number }).y,
      }
    }
  }
  return result
}

export function buildWorkflowFromRoadmap(
  roadmap: Roadmap,
  savedPositions: NodePositionMap = {}
): WorkflowGraph {
  const nodes: WorkflowNode[] = []
  const edges: WorkflowEdge[] = []

  const pos = (id: string, x: number, y: number) => savedPositions[id] ?? { x, y }

  // 1. Entry & converging context nodes (matching n8n / reference diagram)
  const startP = pos('node-start', 40, 220)
  nodes.push({
    id: 'node-start',
    kind: 'start',
    label: 'Project Idea',
    subtitle: 'Start',
    tone: 'amber',
    ...startP,
    width: 146,
    height: NODE_H,
  })

  const scopeP = pos('node-scope', 250, 220)
  nodes.push({
    id: 'node-scope',
    kind: 'process',
    label: 'Scope & Goals',
    subtitle: 'Overview',
    tone: 'indigo',
    ...scopeP,
    width: NODE_W,
    height: NODE_H,
  })

  const toolsP = pos('node-context-tools', 250, 110)
  nodes.push({
    id: 'node-context-tools',
    kind: 'process',
    label: 'Tools & Costs',
    subtitle: 'Options',
    tone: 'indigo',
    ...toolsP,
    width: NODE_W,
    height: NODE_H,
  })

  const questionsP = pos('node-context-refine', 250, 330)
  nodes.push({
    id: 'node-context-refine',
    kind: 'process',
    label: 'Requirements',
    subtitle: 'Clarify',
    tone: 'indigo',
    ...questionsP,
    width: NODE_W,
    height: NODE_H,
  })

  edges.push(
    { id: 'e-start-scope', from: 'node-start', to: 'node-scope' },
    { id: 'e-tools-scope', from: 'node-context-tools', to: 'node-scope' },
    { id: 'e-refine-scope', from: 'node-context-refine', to: 'node-scope' }
  )

  // 2. Decision Diamond: Choose Build Approach
  const decisionX = 480
  const decisionY = 195
  const decP = pos('node-decision-approach', decisionX, decisionY)
  nodes.push({
    id: 'node-decision-approach',
    kind: 'decision',
    label: 'Choose Path',
    tone: 'pink',
    ...decP,
    width: DIAMOND_SIZE,
    height: DIAMOND_SIZE,
  })
  edges.push({ id: 'e-scope-dec', from: 'node-scope', to: 'node-decision-approach' })

  // 3. Three selectable branch lanes from the decision diamond
  const laneYs = [60, 220, 380]
  const startStageX = 670
  const stepX = 215
  let maxStageCount = 0

  roadmap.plans.forEach((plan, pIdx) => {
    const laneY = laneYs[pIdx] ?? 220 + pIdx * 150
    maxStageCount = Math.max(maxStageCount, plan.stages.length)

    let prevNodeId = 'node-decision-approach'
    plan.stages.forEach((stage, sIdx) => {
      const nodeId = `stage-${plan.id}-${stage.id}`
      const p = pos(nodeId, startStageX + sIdx * stepX, laneY)
      nodes.push({
        id: nodeId,
        kind: 'process',
        label: stage.title,
        subtitle: `Step ${sIdx + 1}`,
        tone: pIdx === 1 ? 'mint' : 'cyan',
        ...p,
        width: NODE_W,
        height: NODE_H,
        planId: plan.id,
        stage,
        branchId: plan.id,
      })

      edges.push({
        id: `e-${prevNodeId}-${nodeId}`,
        from: prevNodeId,
        to: nodeId,
        label: sIdx === 0 ? plan.difficulty.toUpperCase() : undefined,
        branchId: plan.id,
      })
      prevNodeId = nodeId
    })
  })

  // 4. Convergence into Ready-to-Ship Decision Diamond + Review Loop + Finish
  const shipX = startStageX + maxStageCount * stepX + 30
  const shipP = pos('node-decision-ship', shipX, 195)
  nodes.push({
    id: 'node-decision-ship',
    kind: 'decision',
    label: 'Ready?',
    tone: 'pink',
    ...shipP,
    width: DIAMOND_SIZE,
    height: DIAMOND_SIZE,
  })

  roadmap.plans.forEach((plan) => {
    const lastStage = plan.stages[plan.stages.length - 1]
    if (!lastStage) return
    const lastId = `stage-${plan.id}-${lastStage.id}`
    edges.push({
      id: `e-${lastId}-ship`,
      from: lastId,
      to: 'node-decision-ship',
      branchId: plan.id,
    })
  })

  const reviewP = pos('node-review', shipX + 185, 110)
  nodes.push({
    id: 'node-review',
    kind: 'process',
    label: 'Test & Review',
    subtitle: 'QA Check',
    tone: 'cyan',
    ...reviewP,
    width: NODE_W,
    height: NODE_H,
  })

  const refineP = pos('node-refine', shipX + 185, 25)
  nodes.push({
    id: 'node-refine',
    kind: 'process',
    label: 'Refine & Fix',
    subtitle: 'Iterate',
    tone: 'cyan',
    ...refineP,
    width: NODE_W,
    height: NODE_H,
  })

  const finishP = pos('node-finish', shipX - 20, 380)
  nodes.push({
    id: 'node-finish',
    kind: 'finish',
    label: 'Launch Project',
    subtitle: 'Finish',
    tone: 'amber',
    ...finishP,
    width: 156,
    height: NODE_H,
  })

  edges.push(
    { id: 'e-ship-review', from: 'node-decision-ship', to: 'node-review', label: 'NO' },
    { id: 'e-review-refine', from: 'node-review', to: 'node-refine' },
    { id: 'e-refine-ship', from: 'node-refine', to: 'node-decision-ship', loopBack: true },
    { id: 'e-ship-finish', from: 'node-decision-ship', to: 'node-finish', label: 'YES' }
  )

  return { nodes, edges, plans: roadmap.plans }
}
