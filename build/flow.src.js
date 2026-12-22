// Turns the SVG diagram plates into React Flow diagrams (https://reactflow.dev).
// Each plate's SVG carries its graph in data-flow; the SVG stays in the HTML as the
// no-JavaScript fallback and is swapped here once the libraries have loaded.
// Icons: Lucide (ISC), https://lucide.dev. Built from build/flow.src.js by build/icons.py.
(() => {
  const {createElement: h} = React;
  const RF = window.ReactFlow, {Handle, Position, MarkerType, Background} = RF;
  const ICONS = __ICONS__;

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
