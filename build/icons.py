# Builds assets/flow.js from build/flow.src.js by inlining the Lucide icons it uses.
# Run: python3 build/icons.py <path to lucide-static/icons>   (npm pack lucide-static, then untar)
import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "build/flow.src.js").read_text()
rules = src[src.index("const RULES = ["):src.index("];", src.index("const RULES = ["))]
names = sorted(set(re.findall(r'/, "([a-z-]+)"\]', rules)) | {"triangle-alert", "circle-dot"})
icons = {}
for n in names:
    s = (pathlib.Path(sys.argv[1]) / f"{n}.svg").read_text()
    icons[n] = re.sub(r"\s+", " ", re.search(r">\s*(.*)</svg>", s, re.S).group(1)).replace(" />", "/>").strip()
(root / "assets/flow.js").write_text(src.replace("__ICONS__", json.dumps(icons, separators=(",", ":"))))
print(f"{len(icons)} icons -> assets/flow.js")
