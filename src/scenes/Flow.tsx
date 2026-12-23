import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  activeHighlight,
  bezierPoint,
  edgeBends,
  edgeCurve,
  flowCues,
  highlightCues,
  layoutNodes,
  packetProgress,
  type Box,
} from "../flow";
import type { FlowNode, FlowNodeKind, FlowScene } from "../schema";
import { theme } from "../theme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

// Animated flow diagram (ADR 16): boxes appear as they are named, arrows draw themselves,
// then small packets travel along them.
const KIND_COLOR: Record<FlowNodeKind, string> = {
  service: theme.accent,
  queue: "#c084fc",
  database: "#86efac",
  client: "#fde68a",
  external: theme.muted,
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const NodeShape: React.FC<{ node: FlowNode; box: Box; t: number }> = ({ node, box, t }) => {
  const color = KIND_COLOR[node.kind];
  const { cx, cy, w, h } = box;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const labelSize = Math.min(44, (w * 1.7) / Math.max(4, node.label.length));
  const common = { fill: theme.surface, stroke: color, strokeWidth: 4 };
  let shape: React.ReactNode;
  if (node.kind === "database") {
    const ry = h * 0.14;
    shape = (
      <g>
        <path
          d={`M${x},${y + ry} L${x},${y + h - ry} A${w / 2},${ry} 0 0 0 ${x + w},${y + h - ry} L${x + w},${y + ry}`}
          {...common}
        />
        <ellipse cx={cx} cy={y + ry} rx={w / 2} ry={ry} {...common} />
      </g>
    );
  } else {
    shape = (
      <g>
        <rect x={x} y={y} width={w} height={h} rx={node.kind === "client" ? h / 2 : 24} strokeDasharray={node.kind === "external" ? "14 10" : undefined} {...common} />
        {node.kind === "queue"
          ? [0, 1, 2, 3].map((k) => (
              <rect key={k} x={x + w * 0.12 + k * w * 0.2} y={y + h - 30} width={w * 0.14} height={16} rx={4} fill={color} opacity={0.35 + k * 0.2} />
            ))
          : null}
      </g>
    );
  }
  const labelY = node.sublabel ? cy - 6 : cy + labelSize * 0.35;
  return (
    <g opacity={t} transform={`translate(${cx} ${cy}) scale(${0.85 + 0.15 * t}) translate(${-cx} ${-cy})`}>
      {shape}
      <text x={cx} y={labelY - (node.kind === "queue" ? 10 : 0)} textAnchor="middle" fontSize={labelSize} fontWeight={700} fill={theme.text}>
        {node.label}
      </text>
      {node.sublabel ? (
        <text x={cx} y={cy + 34 - (node.kind === "queue" ? 10 : 0)} textAnchor="middle" fontSize={26} fill={theme.muted}>
          {node.sublabel}
        </text>
      ) : null}
    </g>
  );
};

export const Flow: React.FC<{ scene: FlowScene; timed: TimedScene }> = ({ scene, timed }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  // Portrait: taller drawing area, and the grid turned so the flow runs top to bottom.
  const { w: FLOW_W, h: FLOW_H } = layout.flow;
  const boxes = layoutNodes(scene.nodes, FLOW_W, FLOW_H, layout.flowTranspose);
  const { nodeFrames, edgeFrames } = flowCues(scene, timed.words, timed.durationInFrames, fps);
  const bends = edgeBends(scene.edges);
  const curves = scene.edges.map((e, k) => edgeCurve(boxes.get(e.from)!, boxes.get(e.to)!, bends[k]));
  const drawFrames = Math.round(fps * 0.45);
  const period = Math.round(fps * 1.4);
  const hlCues = highlightCues(scene, timed.words, edgeFrames, timed.durationInFrames, fps);
  const hl = activeHighlight(hlCues, frame);
  // 0..1 fade-in of the current highlight.
  const hlT = hl ? interpolate(frame, [hl.start, hl.start + fps * 0.3], [0, 1], clamp) : 0;
  const onPath = (k: number) => hl !== null && hl.edges.includes(k);
  const nodeDim = (id: string) => (hl && !hl.nodes.includes(id) ? 1 - 0.65 * hlT : 1);

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={16} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg viewBox={`0 0 ${FLOW_W} ${FLOW_H}`} style={{ width: "100%", height: "100%", fontFamily: theme.fontFamily, overflow: "visible" }}>
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={theme.muted} />
            </marker>
            <marker id="flow-arrow-lit" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={theme.accent} />
            </marker>
          </defs>
          {scene.edges.map((e, k) => {
            const c = curves[k];
            const start = edgeFrames[k];
            const drawn = interpolate(frame, [start, start + drawFrames], [0, 1], clamp);
            if (drawn === 0) return null;
            const lit = onPath(k);
            const dimmed = hl !== null && !lit;
            // Packets: on every arrow normally; only on the highlighted path while one is active.
            const p = scene.packets && (!hl || lit) ? packetProgress(frame, start + drawFrames, lit ? Math.round(period * 0.7) : period, k * 0.37) : null;
            const mid = bezierPoint(c, 0.5);
            const straight = bends[k] === 0;
            const vertical = Math.abs(c.y2 - c.y1) > Math.abs(c.x2 - c.x1);
            // Label: beside a straight arrow, or on the outside of a curve.
            const away = { x: mid.x - (c.x1 + c.x2) / 2, y: mid.y - (c.y1 + c.y2) / 2 };
            const awayLen = Math.hypot(away.x, away.y) || 1;
            const lx = straight ? (vertical ? mid.x + 18 : mid.x) : mid.x + (away.x / awayLen) * 26;
            const ly = straight ? (vertical ? mid.y + 10 : mid.y - 18) : mid.y + (away.y / awayLen) * 26 + 10;
            const stroke = lit ? theme.accent : theme.muted;
            const pt = p !== null ? bezierPoint(c, p) : null;
            return (
              <g key={k} opacity={dimmed ? 1 - 0.6 * hlT : 1}>
                <path
                  d={`M${c.x1},${c.y1} Q${c.cx},${c.cy} ${c.x2},${c.y2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={lit ? 5 + 3 * hlT : 5}
                  strokeDasharray={`${c.length} ${c.length}`}
                  strokeDashoffset={c.length * (1 - drawn)}
                  markerEnd={drawn === 1 ? (lit ? "url(#flow-arrow-lit)" : "url(#flow-arrow)") : undefined}
                  style={lit ? { filter: `drop-shadow(0 0 ${8 * hlT}px ${theme.accent})` } : undefined}
                />
                {e.label ? (
                  <text
                    x={lx}
                    y={ly}
                    textAnchor={straight && vertical ? "start" : "middle"}
                    fontSize={28}
                    fontWeight={lit ? 700 : 400}
                    fill={lit ? theme.text : theme.muted}
                    opacity={drawn}
                  >
                    {e.label}
                  </text>
                ) : null}
                {pt ? <circle cx={pt.x} cy={pt.y} r={lit ? 11 : 9} fill={KIND_COLOR[scene.nodes.find((n) => n.id === e.from)!.kind]} /> : null}
              </g>
            );
          })}
          {scene.nodes.map((n, i) => {
            const t = spring({ frame: frame - nodeFrames[i], fps, config: { damping: 200 } });
            return frame < nodeFrames[i] ? null : (
              <g key={n.id} opacity={nodeDim(n.id)}>
                <NodeShape node={n} box={boxes.get(n.id)!} t={t} />
              </g>
            );
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
