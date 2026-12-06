import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import type { NodePositionMap, WorkflowEdge, WorkflowGraph, WorkflowNode } from './workflow'

type Props = {
  graph: WorkflowGraph
  activeBranchId: string
  rememberedStageId?: string | null
  onSelectBranch: (branchId: string) => void
  onOpenNode: (node: WorkflowNode) => void
  onPositionsChange: (positions: NodePositionMap) => void
  onResetLayout: () => void
  fullscreen: boolean
  onToggleFullscreen: () => void
}

function centerOf(node: WorkflowNode) {
  return {
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
  }
}

function buildEdgePath(from: WorkflowNode, to: WorkflowNode, edge: WorkflowEdge): {
  d: string
  labelX: number
  labelY: number
} {
  const fc = centerOf(from)
  const tc = centerOf(to)

  if (edge.loopBack) {
    const startX = from.x
    const startY = fc.y
    const endX = tc.x
    const endY = to.y
    const d = `M ${startX} ${startY} L ${endX} ${startY} L ${endX} ${endY}`
    return { d, labelX: (startX + endX) / 2, labelY: startY - 10 }
  }

  const dx = tc.x - fc.x
  const dy = tc.y - fc.y

  // Vertical connection when nodes are stacked (e.g. Tools -> Scope, Decision -> Finish)
  if (Math.abs(dx) < 60 && Math.abs(dy) > 40) {
    const startY = dy > 0 ? from.y + from.height : from.y
    const endY = dy > 0 ? to.y : to.y + to.height
    const d = `M ${fc.x} ${startY} L ${fc.x} ${(startY + endY) / 2} L ${tc.x} ${(startY + endY) / 2} L ${tc.x} ${endY}`
    return { d, labelX: (fc.x + tc.x) / 2, labelY: (startY + endY) / 2 }
  }

  const startX = dx >= 0 ? from.x + from.width : from.x
  const endX = dx >= 0 ? to.x : to.x + to.width
  const midX = (startX + endX) / 2
  const d = `M ${startX} ${fc.y} L ${midX} ${fc.y} L ${midX} ${tc.y} L ${endX} ${tc.y}`
  return { d, labelX: midX, labelY: (fc.y + tc.y) / 2 }
}

export default function WorkflowCanvas({
  graph,
  activeBranchId,
  rememberedStageId,
  onSelectBranch,
  onOpenNode,
  onPositionsChange,
  onResetLayout,
  fullscreen,
  onToggleFullscreen,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [nodes, setNodes] = useState<WorkflowNode[]>(graph.nodes)
  const [zoom, setZoom] = useState(0.86)
  const [pan, setPan] = useState({ x: 16, y: 24 })

  const dragRef = useRef<{
    type: 'pan' | 'node'
    nodeId?: string
    startClientX: number
    startClientY: number
    origX: number
    origY: number
    moved: boolean
  } | null>(null)

  useEffect(() => {
    setNodes(graph.nodes)
  }, [graph.nodes])

  const nodeMap = useMemo(() => {
    const map = new Map<string, WorkflowNode>()
    for (const n of nodes) map.set(n.id, n)
    return map
  }, [nodes])

  const fitToView = useCallback(() => {
    const el = containerRef.current
    if (!el || nodes.length === 0) return
    const minX = Math.min(...nodes.map((n) => n.x))
    const minY = Math.min(...nodes.map((n) => n.y))
    const maxX = Math.max(...nodes.map((n) => n.x + n.width))
    const maxY = Math.max(...nodes.map((n) => n.y + n.height))
    const cw = el.clientWidth
    const ch = el.clientHeight
    const gw = Math.max(maxX - minX + 60, 200)
    const gh = Math.max(maxY - minY + 60, 200)
    const nextZoom = Math.min(Math.max(Math.min(cw / gw, ch / gh), 0.45), 1.15)
    setZoom(Number(nextZoom.toFixed(2)))
    setPan({
      x: Math.round((cw - (maxX - minX) * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((ch - (maxY - minY) * nextZoom) / 2 - minY * nextZoom),
    })
  }, [nodes])

  useEffect(() => {
    fitToView()
  }, [fullscreen])

  function handleCanvasPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('.wf-node-btn, .wf-toolbar')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      type: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    }
  }

  function handleNodePointerDown(e: PointerEvent<HTMLButtonElement>, node: WorkflowNode) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      type: 'node',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    }
  }

  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag) return
    const dx = e.clientX - drag.startClientX
    const dy = e.clientY - drag.startClientY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true

    if (drag.type === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy })
    } else if (drag.type === 'node' && drag.nodeId) {
      const nextX = Math.round(drag.origX + dx / zoom)
      const nextY = Math.round(drag.origY + dy / zoom)
      setNodes((prev) =>
        prev.map((n) => (n.id === drag.nodeId ? { ...n, x: nextX, y: nextY } : n))
      )
    }
  }

  function handlePointerUp(e: PointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    if (drag.type === 'node' && drag.nodeId) {
      const targetNode = nodes.find((n) => n.id === drag.nodeId)
      if (drag.moved) {
        const positions: NodePositionMap = {}
        for (const n of nodes) positions[n.id] = { x: n.x, y: n.y }
        onPositionsChange(positions)
      } else if (targetNode) {
        onOpenNode(targetNode)
      }
    }
  }

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.08 : 0.08
    setZoom((z) => Math.min(Math.max(Number((z + delta).toFixed(2)), 0.4), 1.6))
  }

  return (
    <div
      ref={containerRef}
      className={'wf-canvas' + (fullscreen ? ' is-fullscreen' : '')}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      role="region"
      aria-label="Interactive workflow canvas"
    >
      <div className="wf-toolbar">
        <button type="button" onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.12).toFixed(2))))} title="Zoom in">
          +
        </button>
        <span className="wf-zoom-label">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.12).toFixed(2))))} title="Zoom out">
          −
        </button>
        <button type="button" onClick={fitToView}>
          Fit
        </button>
        <button type="button" onClick={onResetLayout}>
          Reset layout
        </button>
        <button type="button" onClick={onToggleFullscreen}>
          {fullscreen ? 'Exit full' : 'Fullscreen'}
        </button>
      </div>

      <div
        className="wf-stage"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        <svg className="wf-edges" width="2400" height="900" aria-hidden="true">
          <defs>
            <marker id="wf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
            </marker>
            <marker id="wf-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#172443" />
            </marker>
          </defs>

          {graph.edges.map((edge) => {
            const from = nodeMap.get(edge.from)
            const to = nodeMap.get(edge.to)
            if (!from || !to) return null
            const { d, labelX, labelY } = buildEdgePath(from, to, edge)
            const isDimmed = Boolean(edge.branchId && edge.branchId !== activeBranchId)
            const isActive = Boolean(edge.branchId && edge.branchId === activeBranchId)

            return (
              <g key={edge.id} className={isDimmed ? 'wf-edge-dim' : isActive ? 'wf-edge-active' : ''}>
                <path
                  d={d}
                  fill="none"
                  stroke={isActive ? '#172443' : '#475569'}
                  strokeWidth={isActive ? 2.4 : 1.7}
                  strokeLinejoin="round"
                  markerEnd={isActive ? 'url(#wf-arrow-active)' : 'url(#wf-arrow)'}
                />
                {edge.label && (
                  <g
                    className={edge.branchId ? 'wf-edge-label clickable' : 'wf-edge-label'}
                    onClick={() => edge.branchId && onSelectBranch(edge.branchId)}
                  >
                    <rect
                      x={labelX - 38}
                      y={labelY - 11}
                      width="76"
                      height="22"
                      rx="11"
                      fill={isActive ? '#172443' : '#ffffff'}
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
                    <text
                      x={labelX}
                      y={labelY + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isActive ? '#ffffff' : '#1e293b'}
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>

        {nodes.map((node) => {
          const isDimmed = Boolean(node.branchId && node.branchId !== activeBranchId)
          const isLastOpened = Boolean(
            node.stage && node.planId === activeBranchId && node.stage.id === rememberedStageId
          )
          const isDiamond = node.kind === 'decision'

          return (
            <button
              key={node.id}
              type="button"
              className={[
                'wf-node-btn',
                `tone-${node.tone}`,
                isDiamond ? 'is-diamond' : 'is-box',
                isDimmed ? 'is-dimmed' : '',
                isLastOpened ? 'is-last-opened' : '',
              ].join(' ')}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
                height: node.height,
              }}
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onOpenNode(node)
                }
              }}
              title={node.stage ? `Open ${node.label}` : node.label}
            >
              {isDiamond ? (
                <span className="wf-diamond-shape" aria-hidden="true" />
              ) : null}
              <span className="wf-node-content">
                {node.subtitle && <small>{isLastOpened ? 'Last opened' : node.subtitle}</small>}
                <strong>{node.label}</strong>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
