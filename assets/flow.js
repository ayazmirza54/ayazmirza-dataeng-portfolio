// Turns the SVG diagram plates into React Flow diagrams (https://reactflow.dev).
// Each plate's SVG carries its graph in data-flow; the SVG stays in the HTML as the
// no-JavaScript fallback and is swapped here once the libraries have loaded.
// Icons: Lucide (ISC), https://lucide.dev. Built from build/flow.src.js by build/icons.py.
(() => {
  const {createElement: h} = React;
  const RF = window.ReactFlow, {Handle, Position, MarkerType, Background} = RF;
  const ICONS = {"audio-lines":"<svg class=\"lucide lucide-audio-lines\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M2 10v3\"/> <path d=\"M6 6v11\"/> <path d=\"M10 3v18\"/> <path d=\"M14 8v7\"/> <path d=\"M18 5v13\"/> <path d=\"M22 10v3\"/>","bell":"<svg class=\"lucide lucide-bell\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","book-open":"<svg class=\"lucide lucide-book-open\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 5v16\"/> <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/>","bot":"<svg class=\"lucide lucide-bot\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 8V4H8\"/> <rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/> <path d=\"M2 14h2\"/> <path d=\"M20 14h2\"/> <path d=\"M15 13v2\"/> <path d=\"M9 13v2\"/>","briefcase":"<svg class=\"lucide lucide-briefcase\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","circle-check":"<svg class=\"lucide lucide-circle-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"m16 9-5.5 5.5L8 12\"/>","circle-dot":"<svg class=\"lucide lucide-circle-dot\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <circle cx=\"12\" cy=\"12\" r=\"1\"/> <circle cx=\"12\" cy=\"12\" r=\"10\"/>","cloud":"<svg class=\"lucide lucide-cloud\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9\"/>","database":"<svg class=\"lucide lucide-database\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/> <path d=\"M3 5v14a9 3 0 0 0 18 0V5\"/> <path d=\"M3 12a9 3 0 0 0 18 0\"/>","file-check":"<svg class=\"lucide lucide-file-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/> <path d=\"m9 15 2 2 4-4\"/>","file-text":"<svg class=\"lucide lucide-file-text\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/> <path d=\"M10 9H8\"/> <path d=\"M16 13H8\"/> <path d=\"M16 17H8\"/>","filter":"<svg class=\"lucide lucide-filter\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z\"/>","globe":"<svg class=\"lucide lucide-globe\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/> <path d=\"M2 12h20\"/>","graduation-cap":"<svg class=\"lucide lucide-graduation-cap\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/> <path d=\"M22 10v6\"/> <path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>","hard-drive":"<svg class=\"lucide lucide-hard-drive\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10 16h.01\"/> <path d=\"M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/> <path d=\"M21.946 12.013H2.054\"/> <path d=\"M6 16h.01\"/>","keyboard":"<svg class=\"lucide lucide-keyboard\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10 8h.01\"/> <path d=\"M12 12h.01\"/> <path d=\"M14 8h.01\"/> <path d=\"M16 12h.01\"/> <path d=\"M18 8h.01\"/> <path d=\"M6 8h.01\"/> <path d=\"M7 16h10\"/> <path d=\"M8 12h.01\"/> <rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/>","landmark":"<svg class=\"lucide lucide-landmark\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10 18v-7\"/> <path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/> <path d=\"M14 18v-7\"/> <path d=\"M18 18v-7\"/> <path d=\"M3 22h18\"/> <path d=\"M6 18v-7\"/>","layers":"<svg class=\"lucide lucide-layers\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/> <path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/> <path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","list-checks":"<svg class=\"lucide lucide-list-checks\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M13 5h8\"/> <path d=\"M13 12h8\"/> <path d=\"M13 19h8\"/> <path d=\"m3 17 2 2 4-4\"/> <path d=\"m3 7 2 2 4-4\"/>","map-pin":"<svg class=\"lucide lucide-map-pin\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/> <circle cx=\"12\" cy=\"10\" r=\"3\"/>","message-square":"<svg class=\"lucide lucide-message-square\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"/>","mic":"<svg class=\"lucide lucide-mic\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 19v3\"/> <path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/> <rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\"/>","radio-tower":"<svg class=\"lucide lucide-radio-tower\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M4.9 16.1C1 12.2 1 5.8 4.9 1.9\"/> <path d=\"M7.8 4.7a6.14 6.14 0 0 0-.8 7.5\"/> <circle cx=\"12\" cy=\"9\" r=\"2\"/> <path d=\"M16.2 4.8c2 2 2.26 5.11.8 7.47\"/> <path d=\"M19.1 1.9a9.96 9.96 0 0 1 0 14.1\"/> <path d=\"M9.5 18h5\"/> <path d=\"m8 22 4-11 4 11\"/>","rocket":"<svg class=\"lucide lucide-rocket\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/> <path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"/> <path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"/> <path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"/>","search":"<svg class=\"lucide lucide-search\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"m21 21-4.34-4.34\"/> <circle cx=\"11\" cy=\"11\" r=\"8\"/>","server":"<svg class=\"lucide lucide-server\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\"/> <rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\"/> <line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\"/> <line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\"/>","shield-check":"<svg class=\"lucide lucide-shield-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/> <path d=\"m9 12 2 2 4-4\"/>","terminal":"<svg class=\"lucide lucide-terminal\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 19h8\"/> <path d=\"m4 17 6-6-6-6\"/>","triangle-alert":"<svg class=\"lucide lucide-triangle-alert\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/> <path d=\"M12 9v4\"/> <path d=\"M12 17h.01\"/>","user":"<svg class=\"lucide lucide-user\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/> <circle cx=\"12\" cy=\"7\" r=\"4\"/>","workflow":"<svg class=\"lucide lucide-workflow\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <rect width=\"8\" height=\"8\" x=\"3\" y=\"3\" rx=\"2\"/> <path d=\"M7 11v4a2 2 0 0 0 2 2h4\"/> <rect width=\"8\" height=\"8\" x=\"13\" y=\"13\" rx=\"2\"/>"};

  // first match wins; a danger box ('x') always gets the warning icon
  const RULES = [
    [/check|\bgate\b|compare|validate/, "shield-check"], [/\.ctl\b/, "file-check"], [/\.dat\b|file|input|\.csv|\.log/, "file-text"],
    [/redshift|staging|target|repo|warehouse|sql|database|eme|result|load$/, "database"], [/^\/|manual|command|flags|examples/, "book-open"],
    [/s3|aws|cloud|region|standby|replica|snapshot|mfs/, "cloud"], [/ec2|host|server/, "server"], [/healthcheck|\.sh$|terminal|editor/, "terminal"],
    [/control|scheduler|opencontrol/, "list-checks"], [/datadog|cloudwatch|monitor/, "bell"], [/teams|message|ask/, "message-square"],
    [/llm|model|triage|ai\b/, "bot"], [/alert/, "bell"], [/on-call/, "user"], [/auto-fix|done|ok/, "circle-check"],
    [/engine|graph|gde|cleanse|transform|in-memory/, "workflow"], [/filter/, "filter"], [/search|query/, "search"],
    [/gateway/, "globe"], [/offline|disk/, "hard-drive"], [/hotkey|type$/, "keyboard"], [/\bmic\b/, "mic"], [/whisper|voice|transcribe/, "audio-lines"],
    [/lucknow/, "map-pin"], [/b\.tech/, "graduation-cap"], [/wipro|consultant/, "briefcase"], [/telecom/, "radio-tower"], [/bank/, "landmark"],
    [/next role/, "rocket"], [/enterprise|presentation|report|text$/, "layers"]
  ];
  const iconFor = (label, kind) => {
    if (kind == "x") return ICONS["triangle-alert"];
    const t = label.toLowerCase(), r = RULES.find(([re]) => re.test(t));
    return ICONS[r ? r[1] : "circle-dot"];
  };
  const svg = inner => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

  // one handle of each type on every side; edges pick the sides facing each other
  const SIDES = {t: Position.Top, r: Position.Right, b: Position.Bottom, l: Position.Left};
  const Card = ({data}) => h("div", {className: "fnode " + (data.kind || "")},
    ...Object.entries(SIDES).flatMap(([k, p]) => [h(Handle, {key: "s" + k, id: "s" + k, type: "source", position: p}), h(Handle, {key: "t" + k, id: "t" + k, type: "target", position: p})]),
    h("span", {className: "fi", dangerouslySetInnerHTML: {__html: svg(iconFor(data.label, data.kind))}}),
    h("span", {className: "fl"}, data.label));
  const nodeTypes = {card: Card};

  // same geometry rule the SVG plates use: side by side if they don't overlap horizontally, else above/below
  const sides = (a, c) => c.x >= a.x + a.w ? ["r", "l"] : c.x + c.w <= a.x ? ["l", "r"] : c.y > a.y ? ["b", "t"] : ["t", "b"];

  function toFlow({b, e}) {
    const B = b.map(([x, y, w, label, kind]) => ({x, y, w, label, kind}));
    const nodes = B.map((n, i) => ({id: "n" + i, type: "card", position: {x: n.x, y: n.y}, data: n, style: {width: n.w}, draggable: true}));
    const edges = e.map(([i, j]) => {
      const [s, t] = sides(B[i], B[j]), bad = B[j].kind == "x" || B[i].kind == "x", live = !bad && (B[i].kind == "hl" || B[j].kind == "hl");
      return {id: `e${i}-${j}`, source: "n" + i, target: "n" + j, sourceHandle: "s" + s, targetHandle: "t" + t, type: "smoothstep",
        pathOptions: {borderRadius: 12}, animated: live, className: bad ? "x" : live ? "live" : "",
        markerEnd: {type: MarkerType.ArrowClosed, width: 16, height: 16, color: bad ? "var(--red)" : "var(--acc)"}};
    });
    return {nodes, edges};
  }

  const mounted = new Map();
  function mount(box, {nodes, edges}) {
    const root = ReactDOM.createRoot(box);
    let resize;
    const onInit = inst => {
      if (!mounted.has(box)) return;
      resize?.disconnect();
      resize = new ResizeObserver(() => inst.fitView({padding: .08}));
      resize.observe(box);
    };
    mounted.set(box, () => {
      resize?.disconnect();
      root.unmount();
    });
    root.render(h(RF.default, {
      id: box.dataset.flowId, // scope SVG markers and accessibility IDs to this diagram
      defaultNodes: nodes, defaultEdges: edges, nodeTypes, onInit, fitView: true, fitViewOptions: {padding: .08}, minZoom: .2,
      nodesConnectable: false, elementsSelectable: false, nodesFocusable: false, edgesFocusable: false,
      panOnDrag: false, zoomOnScroll: false, zoomOnPinch: false, zoomOnDoubleClick: false, panOnScroll: false, preventScrolling: false,
      proOptions: {hideAttribution: true} // credited in the footer and in assets/vendor/LICENSES.txt
    }, h(Background, {gap: 16, size: 1})));
  }

  let count = 0;
  function upgrade(svgEl) {
    let spec;
    try { spec = JSON.parse(svgEl.dataset.flow) } catch { return }
    const box = document.createElement("div"), id = "f" + ++count;
    box.className = "flow"; box.dataset.flowId = id;
    box.setAttribute("role", "img"); box.setAttribute("aria-label", svgEl.getAttribute("aria-label") || "");
    box.style.aspectRatio = `560 / ${spec.h}`;
    if (svgEl.style.width) box.style.width = svgEl.style.width;
    svgEl.replaceWith(box);
    mount(box, toFlow(spec));
  }
  const scan = root => root.querySelectorAll && root.querySelectorAll("svg[data-flow]").forEach(upgrade);
  scan(document);
  // Only the approach stepper replaces its plate. Ignore React's internal DOM updates.
  const stepper = document.getElementById("pfig");
  if (stepper) new MutationObserver(() => {
    for (const [box, dispose] of mounted) {
      if (box.isConnected) continue;
      mounted.delete(box);
      dispose();
    }
    scan(stepper);
  }).observe(stepper, {childList: true});
  document.documentElement.classList.add("flows");
})();
