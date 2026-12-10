#!/usr/bin/env node
/**
 * Archify JSON IR → Standalone Interactive HTML/SVG Compiler (zero dependencies)
 * Usage: node render.mjs <input.ir.json> [output.html]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [, , inputPath, outputPathArg] = process.argv;
if (!inputPath) {
  console.error("Usage: node render.mjs <input.ir.json> [output.html]");
  process.exit(2);
}

const raw = JSON.parse(readFileSync(resolve(inputPath), "utf8"));
const VALID_TYPES = new Set(["architecture", "workflow", "sequence", "dataflow", "lifecycle"]);

function fail(msg) {
  console.error(`[archify] IR validation error: ${msg}`);
  process.exit(1);
}

if (!raw || typeof raw !== "object") fail("root must be an object");
if (typeof raw.title !== "string" || !raw.title.trim()) fail("title is required");
const diagramType = raw.type ?? "architecture";
if (!VALID_TYPES.has(diagramType)) fail(`unsupported type "${diagramType}"`);
if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) fail("nodes must be a non-empty array");

const groups = Array.isArray(raw.groups) ? raw.groups : [];
const groupMap = new Map();
for (const g of groups) {
  if (!g.id || !g.label) fail("each group requires id and label");
  if (groupMap.has(g.id)) fail(`duplicate group id: ${g.id}`);
  groupMap.set(g.id, g);
}

const nodeMap = new Map();
for (const n of raw.nodes) {
  if (!n.id || !n.label) fail("each node requires id and label");
  if (nodeMap.has(n.id)) fail(`duplicate node id: ${n.id}`);
  if (n.group && !groupMap.has(n.group)) fail(`node "${n.id}" references unknown group "${n.group}"`);
  nodeMap.set(n.id, {
    id: String(n.id),
    label: String(n.label),
    sublabel: n.sublabel ? String(n.sublabel) : "",
    group: n.group ? String(n.group) : null,
    layer: Number.isInteger(n.layer) && n.layer >= 0 ? n.layer : 0,
    source: n.source ? String(n.source) : "",
  });
}

const edges = Array.isArray(raw.edges) ? raw.edges : [];
for (const e of edges) {
  if (!nodeMap.has(e.from)) fail(`edge references unknown from node: "${e.from}"`);
  if (!nodeMap.has(e.to)) fail(`edge references unknown to node: "${e.to}"`);
}

// Deterministic layered layout
const layers = new Map();
for (const n of nodeMap.values()) {
  if (!layers.has(n.layer)) layers.set(n.layer, []);
  layers.get(n.layer).push(n);
}
const sortedLayers = [...layers.keys()].sort((a, b) => a - b);

const NODE_W = 210;
const NODE_H = 68;
const GAP_X = 96;
const GAP_Y = 36;
const PAD_X = 64;
const PAD_Y = 72;

const positioned = new Map();
let maxY = 0;
sortedLayers.forEach((layerKey, colIdx) => {
  const col = layers.get(layerKey);
  col.forEach((n, rowIdx) => {
    const x = PAD_X + colIdx * (NODE_W + GAP_X);
    const y = PAD_Y + rowIdx * (NODE_H + GAP_Y);
    positioned.set(n.id, { ...n, x, y, w: NODE_W, h: NODE_H });
    if (y + NODE_H > maxY) maxY = y + NODE_H;
  });
});

const svgW = Math.max(820, PAD_X * 2 + sortedLayers.length * NODE_W + Math.max(0, sortedLayers.length - 1) * GAP_X);
const svgH = Math.max(460, maxY + PAD_Y);

const TONES = {
  blue: { stroke: "#3b82f6", fill: "rgba(59,130,246,0.08)" },
  purple: { stroke: "#8b5cf6", fill: "rgba(139,92,246,0.08)" },
  emerald: { stroke: "#10b981", fill: "rgba(16,185,129,0.08)" },
  amber: { stroke: "#f59e0b", fill: "rgba(245,158,11,0.08)" },
  slate: { stroke: "#64748b", fill: "rgba(100,116,139,0.08)" },
};

const groupBoxes = [];
for (const g of groups) {
  const members = [...positioned.values()].filter((n) => n.group === g.id);
  if (members.length === 0) continue;
  const minX = Math.min(...members.map((m) => m.x)) - 18;
  const minY = Math.min(...members.map((m) => m.y)) - 34;
  const maxX = Math.max(...members.map((m) => m.x + m.w)) + 18;
  const maxY2 = Math.max(...members.map((m) => m.y + m.h)) + 18;
  const tone = TONES[g.tone] ?? TONES.slate;
  groupBoxes.push({ id: g.id, label: g.label, x: minX, y: minY, w: maxX - minX, h: maxY2 - minY, tone });
}

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const edgesSvg = edges
  .map((e, i) => {
    const a = positioned.get(e.from);
    const b = positioned.get(e.to);
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const cx = (x1 + x2) / 2;
    const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
    const lx = cx;
    const ly = (y1 + y2) / 2 - 6;
    return `<g class="edge" data-from="${esc(e.from)}" data-to="${esc(e.to)}" data-idx="${i}">
      <path d="${d}" fill="none" stroke="var(--edge)" stroke-width="2" marker-end="url(#arrow)"/>
      ${e.label ? `<text x="${lx}" y="${ly}" text-anchor="middle" class="edge-label">${esc(e.label)}</text>` : ""}
    </g>`;
  })
  .join("\n");

const groupsSvg = groupBoxes
  .map(
    (g) => `<g class="group-box">
      <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="12" fill="${g.tone.fill}" stroke="${g.tone.stroke}" stroke-dasharray="6 4" stroke-width="1.5"/>
      <text x="${g.x + 12}" y="${g.y + 20}" class="group-label" fill="${g.tone.stroke}">${esc(g.label)}</text>
    </g>`,
  )
  .join("\n");

const nodesSvg = [...positioned.values()]
  .map((n) => {
    const g = n.group ? groupMap.get(n.group) : null;
    const tone = g ? (TONES[g.tone] ?? TONES.blue) : TONES.blue;
    return `<g class="node" data-id="${esc(n.id)}" data-label="${esc(n.label.toLowerCase())}" data-source="${esc(n.source)}" transform="translate(${n.x},${n.y})">
      <rect width="${n.w}" height="${n.h}" rx="10" fill="var(--card)" stroke="${tone.stroke}" stroke-width="1.8"/>
      <text x="14" y="28" class="node-title">${esc(n.label)}</text>
      ${n.sublabel ? `<text x="14" y="48" class="node-sub">${esc(n.sublabel)}</text>` : ""}
    </g>`;
  })
  .join("\n");

const html = `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="utf-8"/>
<title>${esc(raw.title)} — Archify</title>
<style>
:root[data-theme="dark"]{--bg:#0f172a;--panel:#1e293b;--card:#1e293b;--fg:#f1f5f9;--muted:#94a3b8;--edge:#64748b;--accent:#38bdf8;--border:#334155}
:root[data-theme="light"]{--bg:#f8fafc;--panel:#ffffff;--card:#ffffff;--fg:#0f172a;--muted:#475569;--edge:#94a3b8;--accent:#0284c7;--border:#cbd5e1}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,-apple-system,sans-serif;height:100vh;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;align-items:center;gap:12px;padding:10px 16px;background:var(--panel);border-bottom:1px solid var(--border)}
header h1{margin:0;font-size:16px}header .sub{color:var(--muted);font-size:12px}header .spacer{flex:1}
button,input{background:var(--bg);color:var(--fg);border:1px solid var(--border);border-radius:6px;padding:5px 10px;font-size:12px}
button{cursor:pointer}button:hover{border-color:var(--accent)}
main{flex:1;position:relative;overflow:hidden;cursor:grab}main:active{cursor:grabbing}
svg{width:100%;height:100%}.node{cursor:pointer;transition:opacity .15s}.edge{transition:opacity .15s}
.dim{opacity:.18}.edge.hi path{stroke:var(--accent);stroke-width:3}
.node-title{fill:var(--fg);font-weight:600;font-size:13px}.node-sub{fill:var(--muted);font-size:11px}
.group-label{font-weight:600;font-size:12px}.edge-label{fill:var(--muted);font-size:11px}
#info{position:absolute;right:16px;bottom:16px;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:10px 14px;font-size:12px;max-width:360px;display:none}
</style>
</head>
<body>
<header>
  <div><h1>${esc(raw.title)}</h1><div class="sub">${esc(raw.subtitle ?? diagramType)}</div></div>
  <div class="spacer"></div>
  <input id="search" placeholder="搜索节点 (/)" />
  <button id="themeBtn">切换主题</button>
  <button id="resetBtn">重置视图</button>
  <button id="svgBtn">导出 SVG</button>
</header>
<main id="stage">
  <svg id="diagram" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--edge)"/>
      </marker>
    </defs>
    <g id="viewport">
      ${groupsSvg}
      ${edgesSvg}
      ${nodesSvg}
    </g>
  </svg>
  <div id="info"></div>
</main>
<script>
const vp = document.getElementById('viewport');
const stage = document.getElementById('stage');
const info = document.getElementById('info');
let tx = 0, ty = 0, scale = 1, dragging = false, sx = 0, sy = 0;
const apply = () => vp.setAttribute('transform', 'translate(' + tx + ',' + ty + ') scale(' + scale + ')');
stage.addEventListener('wheel', (e) => { e.preventDefault(); scale = Math.min(3, Math.max(0.3, scale * (e.deltaY < 0 ? 1.1 : 0.9))); apply(); });
stage.addEventListener('mousedown', (e) => { dragging = true; sx = e.clientX - tx; sy = e.clientY - ty; });
window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('mousemove', (e) => { if (!dragging) return; tx = e.clientX - sx; ty = e.clientY - sy; apply(); });
document.getElementById('resetBtn').onclick = () => { tx = 0; ty = 0; scale = 1; apply(); };
document.getElementById('themeBtn').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
};
document.getElementById('svgBtn').onclick = () => {
  const blob = new Blob([document.getElementById('diagram').outerHTML], { type: 'image/svg+xml' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '${esc(raw.title)}.svg'; a.click();
};
const nodes = [...document.querySelectorAll('.node')];
const edges = [...document.querySelectorAll('.edge')];
function highlight(id) {
  if (!id) { nodes.forEach(n => n.classList.remove('dim')); edges.forEach(e => { e.classList.remove('dim','hi'); }); info.style.display='none'; return; }
  const related = new Set([id]);
  edges.forEach(e => {
    const hit = e.dataset.from === id || e.dataset.to === id;
    e.classList.toggle('hi', hit); e.classList.toggle('dim', !hit);
    if (hit) { related.add(e.dataset.from); related.add(e.dataset.to); }
  });
  nodes.forEach(n => n.classList.toggle('dim', !related.has(n.dataset.id)));
  const el = nodes.find(n => n.dataset.id === id);
  if (el && el.dataset.source) { info.innerHTML = '<strong>Source:</strong> <code>' + el.dataset.source + '</code>'; info.style.display='block'; }
}
nodes.forEach(n => {
  n.addEventListener('mouseenter', () => highlight(n.dataset.id));
  n.addEventListener('mouseleave', () => highlight(null));
});
const search = document.getElementById('search');
window.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== search) { e.preventDefault(); search.focus(); } });
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase();
  if (!q) { highlight(null); return; }
  nodes.forEach(n => n.classList.toggle('dim', !n.dataset.label.includes(q) && !n.dataset.id.toLowerCase().includes(q)));
});
</script>
</body>
</html>`;

const outPath = resolve(outputPathArg ?? inputPath.replace(/\.json$/i, ".html"));
writeFileSync(outPath, html, "utf8");
console.log(`[archify] compiled ${nodeMap.size} nodes, ${edges.length} edges → ${outPath}`);
