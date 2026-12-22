// Flow diagram scene (ADR 16).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { borderPoint, edgeSegment, FLOW_H, FLOW_W, flowCues, layoutNodes, packetProgress } from "../src/flow";
import { scenesFileSchema, type FlowScene } from "../src/schema";
import type { SceneWord } from "../src/timing";

const node = (id: string, label: string, extra: Partial<FlowScene["nodes"][number]> = {}) => ({ id, label, kind: "service" as const, ...extra });
const flow = (nodes: FlowScene["nodes"], edges: FlowScene["edges"] = []): FlowScene => ({
  id: "f", type: "flow", narration: "x", nodes, edges, packets: true,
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
