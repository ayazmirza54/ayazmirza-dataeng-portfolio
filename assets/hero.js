// Brings the hero illustration to life. pipeline.svg is split into its layers, which float, pass records down and light up.
// The still image stays in place for reduced motion, without JavaScript, or if anything here fails.
(async () => {
  const picture = document.querySelector(".pipeline"), box = picture.parentElement, run = document.getElementById("demo-run");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  if (still.matches || !CSS.supports("width", "1cqw")) return;

  const art = new DOMParser().parseFromString(await (await fetch(picture.src)).text(), "image/svg+xml");
  const defs = art.querySelector("defs").outerHTML, u = n => n / 6.4 + "cqw"; // drawing units (640 wide) to the box's own width
  const image = async (body, view = "0 0 640 500") => {
    const el = new Image();
    el.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" fill="none" stroke-linejoin="round">${defs}${body}</svg>`);
    await el.decode();
    return el;
  };
  const names = ["base", "load", "transform", "extract"];
  const [cube, ...sheets] = await Promise.all([image('<use href="#cube"/>', "-18 -10 36 40"), ...names.map(n => image(art.getElementById(n).outerHTML))]);

  const moves = [], stage = document.createElement("div"), tiers = {};
  const move = (el, frames, duration, delay = 0, more) => moves.push(el.animate(frames, {duration, delay, iterations: Infinity, ...more}));
  const float = (el, by, duration, delay, unit = u) => move(el, [{transform: `translateY(${unit(by)})`}, {transform: `translateY(${unit(-by)})`}], duration, delay, {direction: "alternate", easing: "ease-in-out"});
  const place = (tier, el, x, y, w, h) => {
    Object.assign(el.style, {left: u(x - w / 2), top: u(y - h / 2), width: u(w), height: u(h)});
    tiers[tier].append(el);
    return el;
  };
  stage.className = "stage";
  stage.setAttribute("aria-hidden", "true");
  for (const [i, name] of [...names, "cubes"].entries()) {
    const tier = tiers[name] = document.createElement("div");
    tier.className = "tier " + name;
    tier.style.setProperty("--depth", [-5, 2, 5, 9, 13][i]);
    if (sheets[i]) tier.append(sheets[i]);
    stage.append(tier);
  }

  // Plates breathe a little out of step, and each callout rides with its plate
  const callouts = [...box.querySelectorAll(".pulse-map g")];
  for (const [i, [name, by, delay]] of [["extract", 5, 0], ["transform", 3.5, -900], ["load", 2, -1800]].entries()) {
    float(tiers[name].firstChild, by, 3400, delay);
    float(callouts[i], by, 3400, delay, n => n + "px");
    callouts[i].style.setProperty("--depth", [9, 5, 2][i]);
  }

  // The records over the top plate bob in a wave; the loose ones drift further
  for (const [i, use] of [...art.querySelectorAll("#cubes use")].entries()) {
    const at = use.getAttribute("transform")?.match(/[\d.]+/g).map(Number) ?? [+use.getAttribute("x"), +use.getAttribute("y"), 1];
    const el = place("cubes", cube.cloneNode(), at[0], at[1] + 10 * at[2], 36 * at[2], 40 * at[2]);
    at[2] === 1 ? float(el, 5, 1900, -(at[0] + at[1] * 2) * 9) : float(el, 11, 2600 + i * 170, -i * 700);
  }

  // Records drop from plate to plate: blue out of extract, green out of transform
  for (const [tier, floor, columns] of [["transform", 253, [-130, -55, 14, 96]], ["load", 351, [-96, -14, 55, 130]]])
    for (const [i, x] of columns.entries()) {
      const end = floor + 71 - Math.abs(x) / 2, el = place(tier, cube.cloneNode(), 320 + x, end, 13, 14);
      el.classList.add("record");
      move(el, [
        {transform: `translateY(${u(-72)})`, opacity: 0},
        {transform: `translateY(${u(-58)})`, opacity: 1, offset: .15},
        {transform: "translateY(0)", opacity: 1, offset: .55, easing: "ease-out"},
        {transform: "translateY(0) scale(2.2)", opacity: 0, offset: .72},
        {transform: "translateY(0) scale(2.2)", opacity: 0}
      ], 2600 + i * 230, -i * 830 - (tier === "load" ? 1300 : 0));
    }

  // Light runs in along the upper traces and out along the lower ones. Same geometry as build/illustration.py.
  const sparks = tiers.sparks = document.createElement("div");
  sparks.className = "sparks";
  tiers.base.append(sparks);
  for (const side of [1, -1]) for (const i of [0, 3, 6]) {
    const x = 120 + 13 * i, y = 340 + 9 * i;
    const upper = [[50, 180 - i * 8], [x, 180 - i * 8 - (x - 50) / 2], [x + 59, 180 - i * 8 - (x - 50) / 2], [x + 209, 105 - i * 8 - (x - 50) / 2]].reverse();
    const lower = [[60, y], [x, y + (x - 60) / 2], [x + 58, y + (x - 60) / 2], [x + 180, y + 61 + (x - 60) / 2]];
    for (const [k, path] of [upper, lower].entries()) {
      const steps = path.map(([a, b], n) => n ? Math.hypot(a - path[n - 1][0], b - path[n - 1][1]) : 0), whole = steps.reduce((a, b) => a + b);
      let gone = 0;
      const el = place("sparks", document.createElement("i"), 320, 0, 13, 13);
      el.className = k ? "spark out" : "spark";
      move(el, path.map(([a, b], n) => ({transform: `translate(${u(a * side)},${u(b)})`, offset: Math.min(1, (gone += steps[n]) / whole), opacity: n && n < 3 ? 1 : 0})),
        3600 + i * 260, -i * 900 - (side + 1) * 700 - k * 500);
    }
  }
  const core = place("transform", document.createElement("i"), 320, 253, 150, 78);
  core.className = "core";
  move(core, [{opacity: .1, transform: "scale(.8)"}, {opacity: .9, transform: "scale(1.1)"}], 1700, 0, {direction: "alternate", easing: "ease-in-out"});

  // Motion that never ends needs an off switch. It also stops when the graphic is off screen.
  const button = document.createElement("button");
  let paused = false, visible = true;
  try { paused = localStorage.getItem("motion") === "off"; } catch {}
  const apply = () => {
    const go = visible && !paused && !still.matches;
    moves.forEach(m => go ? m.play() : m.pause());
    button.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${paused ? "M4 2v12l10-6Z" : "M4 3h3v10H4zM9 3h3v10H9z"}"/></svg>`;
  };
  button.id = "motion";
  button.type = "button";
  button.onclick = () => {
    paused = !paused;
    try { localStorage.setItem("motion", paused ? "off" : "on"); } catch {}
    apply();
  };
  still.addEventListener("change", apply);
  picture.after(stage);
  box.append(button);
  box.classList.add("alive");
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; apply(); }).observe(box);

  // Running the sample pipeline hurries the records along
  let calm;
  run.addEventListener("click", () => {
    if (calm) return;
    moves.forEach(m => m.updatePlaybackRate(2.4));
    calm = setTimeout(() => { calm = 0; moves.forEach(m => m.updatePlaybackRate(1)); }, 2550);
  });
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) document.querySelector(".hero").addEventListener("pointermove", e => {
    if (paused || still.matches) return;
    const r = box.getBoundingClientRect();
    box.style.setProperty("--x", ((e.clientX - r.left) / r.width - .5).toFixed(3));
    box.style.setProperty("--y", ((e.clientY - r.top) / r.height - .5).toFixed(3));
  }, {passive: true});
})().catch(() => {});
