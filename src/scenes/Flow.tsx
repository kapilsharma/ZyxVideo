import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { edgeSegment, FLOW_H, FLOW_W, flowCues, layoutNodes, packetProgress, type Box } from "../flow";
import type { FlowNode, FlowNodeKind, FlowScene } from "../schema";
import { theme } from "../theme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";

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
  const boxes = layoutNodes(scene.nodes);
  const { nodeFrames, edgeFrames } = flowCues(scene, timed.words, timed.durationInFrames, fps);
  const drawFrames = Math.round(fps * 0.45);
  const period = Math.round(fps * 1.4);

  return (
    <AbsoluteFill style={{ padding: `${theme.padding * 0.6}px ${theme.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={16} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg viewBox={`0 0 ${FLOW_W} ${FLOW_H}`} style={{ width: "100%", height: "100%", fontFamily: theme.fontFamily, overflow: "visible" }}>
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={theme.muted} />
            </marker>
          </defs>
          {scene.edges.map((e, k) => {
            const seg = edgeSegment(boxes.get(e.from)!, boxes.get(e.to)!);
            const start = edgeFrames[k];
            const drawn = interpolate(frame, [start, start + drawFrames], [0, 1], clamp);
            if (drawn === 0) return null;
            const p = scene.packets ? packetProgress(frame, start + drawFrames, period, k * 0.37) : null;
            const mx = (seg.x1 + seg.x2) / 2;
            const my = (seg.y1 + seg.y2) / 2;
            const vertical = Math.abs(seg.y2 - seg.y1) > Math.abs(seg.x2 - seg.x1);
            return (
              <g key={k}>
                <line
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={theme.muted}
                  strokeWidth={5}
                  strokeDasharray={`${seg.length} ${seg.length}`}
                  strokeDashoffset={seg.length * (1 - drawn)}
                  markerEnd={drawn === 1 ? "url(#flow-arrow)" : undefined}
                />
                {e.label ? (
                  <text
                    x={vertical ? mx + 18 : mx}
                    y={vertical ? my + 10 : my - 18}
                    textAnchor={vertical ? "start" : "middle"}
                    fontSize={28}
                    fill={theme.muted}
                    opacity={drawn}
                  >
                    {e.label}
                  </text>
                ) : null}
                {p !== null ? (
                  <circle cx={seg.x1 + (seg.x2 - seg.x1) * p} cy={seg.y1 + (seg.y2 - seg.y1) * p} r={9} fill={KIND_COLOR[scene.nodes.find((n) => n.id === e.from)!.kind]} />
                ) : null}
              </g>
            );
          })}
          {scene.nodes.map((n, i) => {
            const t = spring({ frame: frame - nodeFrames[i], fps, config: { damping: 200 } });
            return frame < nodeFrames[i] ? null : <NodeShape key={n.id} node={n} box={boxes.get(n.id)!} t={t} />;
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
