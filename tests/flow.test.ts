// Flow diagram scene (ADR 16).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { borderPoint, edgeSegment, FLOW_H, FLOW_W, flowCues, layoutNodes, packetProgress } from "../src/flow";
import { scenesFileSchema, type FlowScene } from "../src/schema";
import type { SceneWord } from "../src/timing";

const node = (id: string, label: string, extra: Partial<FlowScene["nodes"][number]> = {}) => ({ id, label, kind: "service" as const, ...extra });
const flow = (nodes: FlowScene["nodes"], edges: FlowScene["edges"] = []): FlowScene => ({
  id: "f", type: "flow", narration: "x", nodes, edges, packets: true, highlights: [],
});
const at = (spec: string): SceneWord[] =>
  spec.split(/\s+/).map((p) => {
    const [text, f] = p.split("@");
    return { text, fromFrame: Number(f), toFrame: Number(f) + 8 };
  });

describe("layoutNodes", () => {
  test("default: one row, left to right in list order, centred vertically", () => {
    const b = layoutNodes([node("a", "A"), node("b", "B"), node("c", "C")]);
    const [a, bb, c] = ["a", "b", "c"].map((id) => b.get(id)!);
    assert.ok(a.cx < bb.cx && bb.cx < c.cx);
    assert.equal(a.cy, FLOW_H / 2);
    assert.equal(bb.cx, FLOW_W / 2);
  });

  test("explicit col/row places nodes on a grid", () => {
    const b = layoutNodes([node("api", "API", { col: 0, row: 0 }), node("db", "DB", { col: 0, row: 1 }), node("q", "Q", { col: 1, row: 0 })]);
    assert.equal(b.get("api")!.cx, b.get("db")!.cx);
    assert.ok(b.get("db")!.cy > b.get("api")!.cy);
    assert.equal(b.get("q")!.cy, b.get("api")!.cy);
  });

  test("empty grid columns are dropped (sparse cols still fill the width)", () => {
    const b = layoutNodes([node("a", "A", { col: 0 }), node("b", "B", { col: 4 })]);
    assert.equal(b.get("a")!.cx, FLOW_W / 4);
    assert.equal(b.get("b")!.cx, (FLOW_W * 3) / 4);
  });

  test("empty grid rows are dropped too", () => {
    const b = layoutNodes([node("a", "A", { col: 0, row: 0 }), node("b", "B", { col: 0, row: 3 })]);
    assert.equal(b.get("a")!.cy, FLOW_H / 4);
    assert.equal(b.get("b")!.cy, (FLOW_H * 3) / 4);
  });

  for (const cols of [3, 6]) test(`boxes never overlap (${cols} columns x 2 rows)`, () => {
    const nodes = Array.from({ length: cols * 2 }, (_, i) => node(`n${i}`, `N${i}`, { col: i % cols, row: Math.floor(i / cols) }));
    const boxes = [...layoutNodes(nodes).values()];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const apart = Math.abs(a.cx - b.cx) >= (a.w + b.w) / 2 || Math.abs(a.cy - b.cy) >= (a.h + b.h) / 2;
        assert.ok(apart, `boxes ${i} and ${j} overlap`);
      }
  });
});

describe("arrow geometry", () => {
  const box = { cx: 100, cy: 100, w: 200, h: 100 };

  test("borderPoint exits through the right edge for a target to the right", () => {
    assert.deepEqual(borderPoint(box, 500, 100), { x: 200, y: 100 });
  });

  test("borderPoint exits through the bottom edge for a target below", () => {
    assert.deepEqual(borderPoint(box, 100, 500), { x: 100, y: 150 });
  });

  test("an arrow runs from border to border with a gap, not centre to centre", () => {
    const s = edgeSegment(box, { cx: 600, cy: 100, w: 200, h: 100 }, 10);
    assert.deepEqual([s.x1, s.y1, s.x2, s.y2], [210, 100, 490, 100]);
    assert.equal(s.length, 280);
  });
});

describe("flowCues", () => {
  const scene = flow(
    [node("p", "Producer"), node("q", "Queue"), node("c", "Consumer")],
    [{ from: "p", to: "q", label: "send" }, { from: "q", to: "c" }],
  );

  test("each node appears just before its label is spoken", () => {
    const { nodeFrames } = flowCues(scene, at("A@10 producer@30 sends@60 to@70 the@75 queue@80 a@120 consumer@130"), 300, 30);
    assert.deepEqual(nodeFrames, [26, 76, 126]);
  });

  test("an edge never appears before both of its nodes", () => {
    const { nodeFrames, edgeFrames } = flowCues(scene, at("producer@30 queue@80 consumer@130"), 300, 30);
    assert.ok(edgeFrames[0] > Math.max(nodeFrames[0], nodeFrames[1]));
    assert.ok(edgeFrames[1] > Math.max(nodeFrames[1], nodeFrames[2]));
  });

  test("a labelled edge waits for its label to be spoken after both nodes are up", () => {
    const { edgeFrames } = flowCues(scene, at("producer@30 queue@80 then@150 it@160 sends@170"), 300, 30);
    assert.equal(edgeFrames[0], 170);
  });

  test("an unlabelled edge appears a quarter second after its second node", () => {
    const { nodeFrames, edgeFrames } = flowCues(scene, at("producer@30 queue@80 consumer@130"), 300, 30);
    assert.equal(edgeFrames[1], Math.max(nodeFrames[1], nodeFrames[2]) + 8);
  });
});

describe("packetProgress", () => {
  test("no packet before the arrow is drawn", () => {
    assert.equal(packetProgress(10, 20, 40), null);
  });

  test("loops from 0 to 1 every period", () => {
    assert.equal(packetProgress(20, 20, 40), 0);
    assert.equal(packetProgress(40, 20, 40), 0.5);
    assert.equal(packetProgress(60, 20, 40), 0);
  });
});

describe("flow validation", () => {
  const file = (scene: object) => ({ title: "t", scenes: [{ id: "s", type: "flow", narration: "x", ...scene }] });
  const nodes = [{ id: "a", label: "A" }, { id: "b", label: "B" }];

  test("a valid flow parses, with defaults filled in", () => {
    const r = scenesFileSchema.parse(file({ nodes, edges: [{ from: "a", to: "b" }] }));
    const s = r.scenes[0] as FlowScene;
    assert.equal(s.nodes[0].kind, "service");
    assert.equal(s.packets, true);
  });

  const errors = (scene: object) => {
    const r = scenesFileSchema.safeParse(file(scene));
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  test("an edge to a missing node is rejected, naming the id", () => {
    assert.ok(errors({ nodes, edges: [{ from: "a", to: "zzz" }] }).some((m) => m.includes('"zzz"')));
  });

  test("duplicate node ids are rejected", () => {
    assert.ok(errors({ nodes: [...nodes, { id: "a", label: "Again" }] }).some((m) => m.includes("duplicate node id")));
  });

  test("two nodes in the same grid cell are rejected", () => {
    assert.ok(errors({ nodes: [{ id: "a", label: "A", col: 1 }, { id: "b", label: "B", col: 1 }] }).some((m) => m.includes("same grid cell")));
  });

  test("an arrow from a node to itself is rejected", () => {
    assert.ok(errors({ nodes, edges: [{ from: "a", to: "a" }] }).some((m) => m.includes("its own node")));
  });

  test("a flow needs at least two nodes", () => {
    assert.ok(errors({ nodes: [nodes[0]] }).length > 0);
  });
});

import { activeHighlight, bezierPoint, edgeBends, edgeCurve, highlightCues } from "../src/flow";

describe("curved arrows", () => {
  const a = { cx: 100, cy: 300, w: 200, h: 100 };
  const b = { cx: 900, cy: 300, w: 200, h: 100 };

  test("bend 0 is a straight arrow (control point on the line)", () => {
    const c = edgeCurve(a, b, 0, 10);
    assert.deepEqual([c.x1, c.y1, c.x2, c.y2], [210, 300, 790, 300]);
    assert.equal(c.cy, 300);
    assert.ok(Math.abs(c.length - 580) < 0.5);
  });

  test("a positive bend bows to the left of the direction of travel", () => {
    // Travelling right (+x): left is up (-y on screen).
    assert.ok(edgeCurve(a, b, 0.3).cy < 300);
    assert.ok(edgeCurve(b, a, 0.3).cy > 300);
    assert.ok(edgeCurve(a, b, -0.3).cy > 300);
  });

  test("a vertical arrow bows sideways: travelling down, left is +x on screen", () => {
    const top = { cx: 500, cy: 100, w: 200, h: 100 };
    const bottom = { cx: 500, cy: 500, w: 200, h: 100 };
    assert.ok(edgeCurve(top, bottom, 0.3).cx > 500);
    assert.ok(edgeCurve(bottom, top, 0.3).cx < 500);
  });

  test("a curve is longer than the straight arrow", () => {
    assert.ok(edgeCurve(a, b, 0.3).length > edgeCurve(a, b, 0).length);
  });

  test("bezierPoint starts and ends on the arrow's ends", () => {
    const c = edgeCurve(a, b, 0.3);
    assert.deepEqual(bezierPoint(c, 0), { x: c.x1, y: c.y1 });
    const end = bezierPoint(c, 1);
    assert.ok(Math.abs(end.x - c.x2) < 1e-9 && Math.abs(end.y - c.y2) < 1e-9);
  });

  test("arrows in both directions between two nodes curve apart by default", () => {
    const bends = edgeBends([
      { from: "q", to: "c" },
      { from: "c", to: "q" },
      { from: "p", to: "q" },
    ]);
    assert.deepEqual(bends, [0.25, 0.25, 0]);
    // Same sign, opposite directions -> opposite sides.
    assert.ok(edgeCurve(a, b, bends[0]).cy < 300 && edgeCurve(b, a, bends[1]).cy > 300);
  });

  test("an explicit bend always wins", () => {
    assert.deepEqual(edgeBends([{ from: "a", to: "b", bend: -0.4 }, { from: "b", to: "a", bend: 0 }]), [-0.4, 0]);
  });
});

describe("path highlights", () => {
  const scene = {
    ...flow(
      [node("p", "Producer"), node("q", "Queue"), node("c", "Consumer")],
      [{ from: "p", to: "q" }, { from: "q", to: "c" }],
    ),
    highlights: [
      { path: ["q", "c"], cue: "own pace" },
      { path: ["p", "q", "c"], cue: "end to end" },
    ],
  };
  const edgeFrames = [40, 90];

  test("a highlight starts when its cue is spoken, after its arrows are drawn", () => {
    const [h] = highlightCues(scene, at("at@100 its@120 own@140 pace@160"), edgeFrames, 300, 30);
    assert.equal(h.start, 140);
    assert.deepEqual(h.edges, [1]);
  });

  test("a cue spoken before the path is drawn does not count", () => {
    // "own" at 95 is before edge 1 is drawn (90 + 13); the later "pace" at 160 is used.
    const [h] = highlightCues(scene, at("own@95 x@120 pace@160"), edgeFrames, 300, 30);
    assert.equal(h.start, 160);
  });

  test("highlights play in order, each after the previous", () => {
    const [h1, h2] = highlightCues(scene, at("end@50 own@140 end@200"), edgeFrames, 300, 30);
    assert.equal(h1.start, 140);
    assert.equal(h2.start, 200);
    assert.deepEqual(h2.edges, [0, 1]);
  });

  test("a later highlight's cue spoken before the earlier highlight starts is skipped", () => {
    // "end" at 120 comes before highlight 1 starts (140), so highlight 2 waits for "end" at 200.
    const [h1, h2] = highlightCues(scene, at("end@120 own@140 end@200"), edgeFrames, 300, 30);
    assert.equal(h1.start, 140);
    assert.equal(h2.start, 200);
  });

  test("an unspoken cue starts 60% of the way through the time left", () => {
    const [h] = highlightCues(scene, at("nothing@10"), edgeFrames, 300, 30);
    const ready = 90 + 14;
    assert.equal(h.start, Math.round(ready + (300 - ready) * 0.6));
  });

  test("activeHighlight: none before the first, then the latest started", () => {
    const cues = highlightCues(scene, at("own@140 end@200"), edgeFrames, 300, 30);
    assert.equal(activeHighlight(cues, 100), null);
    assert.equal(activeHighlight(cues, 150), cues[0]);
    assert.equal(activeHighlight(cues, 250), cues[1]);
  });

  test("a path step can follow an arrow in either direction", () => {
    const s = { ...scene, highlights: [{ path: ["c", "q"], cue: "back" }] };
    assert.deepEqual(highlightCues(s, at("back@200"), edgeFrames, 300, 30)[0].edges, [1]);
  });

  test("with arrows both ways, a path step lights the arrow in its own direction", () => {
    // Listed q->p first, then p->q: path p->q must pick edge 1, path q->p edge 0.
    const s = {
      ...flow([node("p", "P"), node("q", "Q")], [{ from: "q", to: "p" }, { from: "p", to: "q" }]),
      highlights: [{ path: ["p", "q"], cue: "go" }, { path: ["q", "p"], cue: "back" }],
    };
    const [there, back] = highlightCues(s, at("go@100 back@200"), [40, 50], 300, 30);
    assert.deepEqual(there.edges, [1]);
    assert.deepEqual(back.edges, [0]);
  });
});

describe("highlight validation", () => {
  const file = (scene: object) => ({ title: "t", scenes: [{ id: "s", type: "flow", narration: "x", ...scene }] });
  const errors = (scene: object) => {
    const r = scenesFileSchema.safeParse(file(scene));
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const base = { nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], edges: [{ from: "a", to: "b" }] };

  test("a valid highlight parses", () => {
    assert.deepEqual(errors({ ...base, highlights: [{ path: ["a", "b"], cue: "go" }] }), []);
  });

  test("a path step without an arrow is rejected, naming both nodes", () => {
    assert.ok(errors({ ...base, highlights: [{ path: ["a", "b", "c"], cue: "go" }] }).some((m) => m.includes('no arrow between "b" and "c"')));
  });

  test("an unknown node in a path is rejected", () => {
    assert.ok(errors({ ...base, highlights: [{ path: ["a", "zz"], cue: "go" }] }).some((m) => m.includes('"zz"')));
  });

  test("bend is limited to -0.6..0.6", () => {
    assert.ok(errors({ ...base, edges: [{ from: "a", to: "b", bend: 2 }] }).length > 0);
  });
});
