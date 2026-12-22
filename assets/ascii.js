// ASCII background: raw symbols on the left settle into clean rows of binary on the right, along drifting contours.
// It flows around text, never under it. It moves on load, scroll and pointer movement, then rests within five seconds.
(() => {
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.className = "ascii";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const {floor, ceil, min, max, cos, exp, hypot, imul, round, PI} = Math;
  const FONT = '13px "OpenMono Kinky",monospace', ROW = 16, LEVELS = 5, RAW = "#%&?*;~^/\\<>{}$!+"; // no "=": the font joins it into arrows
  const still = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
  let cell, cols, rows, width, height, room, edge, heroEnd, contactStart, top = -1, clock = 6, woke = 0, last = 0, frame = 0, mx = -1e4, my = -1e4;

  const hash = (x, y) => {
    let n = imul(x, 374761393) + imul(y, 668265263);
    n = imul(n ^ n >>> 13, 1274126177);
    return ((n ^ n >>> 16) >>> 0) / 4294967296;
  };
  const ease = x => x * x * (3 - 2 * x), clamp = x => min(1, max(0, x));
  const noise = (x, y) => {
    const a = floor(x), b = floor(y), u = ease(x - a), v = ease(y - b);
    return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v;
  };

  // room: how much ink each cell may hold, 0 at text and graphics, rising to 1 a few cells away
  function measure() {
    width = root.clientWidth;
    const main = document.querySelector("main"), end = main.offsetTop + main.offsetHeight;
    ctx.font = FONT;
    cell = ctx.measureText("0").width;
    cols = ceil(width / cell);
    rows = floor(end / ROW);
    room = new Float32Array(cols * rows).fill(1);
    const y = e => (e.getBoundingClientRect().top + scrollY) / ROW;
    edge = main.querySelector(".shead").getBoundingClientRect().left;
    heroEnd = y(document.getElementById("about"));
    contactStart = y(document.getElementById("contact"));
    const boxes = [...main.querySelectorAll(".diagram,.btn,#demo-run,.stats svg")].map(e => e.getBoundingClientRect());
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) {
      if (!walk.currentNode.data.trim()) continue;
      range.selectNodeContents(walk.currentNode);
      boxes.push(...range.getClientRects());
    }
    for (const b of boxes) {
      const x0 = floor(b.left / cell), x1 = floor(b.right / cell), y0 = floor((b.top + scrollY) / ROW), y1 = floor((b.bottom + scrollY) / ROW);
      for (let r = max(0, y0 - 2); r <= min(rows - 1, y1 + 2); r++) for (let c = max(0, x0 - 5); c <= min(cols - 1, x1 + 5); c++) {
        const far = hypot(max(x0 - c, c - x1, 0) / 5, max(y0 - r, r - y1, 0) / 2), i = r * cols + c;
        room[i] = min(room[i], clamp((far - .3) / .7));
      }
    }
    // Cover a little more than the screen, so normal scrolling reveals finished art
    height = min(rows, ceil(innerHeight * 1.7 / ROW));
    const scale = min(devicePixelRatio || 1, 2);
    canvas.width = round(width * scale);
    canvas.height = round(height * ROW * scale);
    canvas.style.width = width + "px";
    canvas.style.height = height * ROW + "px";
    ctx.scale(scale, scale);
    ctx.font = FONT;
    ctx.textBaseline = "top";
    top = -1;
  }

  function paint() {
    const from = max(0, min(rows - height, floor((scrollY - innerHeight * .35) / ROW)));
    // Only re-anchor when the visible part would run out; between those the canvas scrolls with the page
    const moved = top < 0 || scrollY < top * ROW || scrollY + innerHeight > (top + height) * ROW;
    if (moved) {
      top = from;
      canvas.style.top = top * ROW + "px";
    }
    // Between moves, only the rows on screen need new ink
    const first = moved ? 0 : max(0, floor(scrollY / ROW) - top), until = moved ? height : min(height, ceil((scrollY + innerHeight) / ROW) - top);
    ctx.clearRect(0, first * ROW, width, (until - first) * ROW);
    ctx.fillStyle = getComputedStyle(root).getPropertyValue("--acc");
    const lines = Array(LEVELS), shift = floor(clock * 1.5), beat = floor(clock * 2);
    for (let r = first; r < until; r++) {
      const y = top + r, wander = .3 * (noise(y * .11, clock * .12) - .5);
      // Full strength in the hero and contact sections, a whisper between the columns people read
      const open = max(0, 1 - max(0, y - heroEnd) / 16, 1 - max(0, contactStart - y) / 16);
      for (let l = 0; l < LEVELS; l++) lines[l] = "";
      let any = false, ribbon = 0, sampled = -9;
      for (let x = 0; x < cols; x++) {
        const space = room[y * cols + x];
        let level = -1, char = " ";
        if (space) {
          const u = x * cell / 300, v = y * ROW / 300;
          const zone = max(open, x * cell < edge - 8 || x * cell > width - edge ? .8 : .42);
          const near = exp(-((x * cell - mx) ** 2 + (y * ROW - my) ** 2) / 16000);
          // The ribbons are wide, so sampling them every third cell looks the same and costs a third
          if (x - sampled > 2) {
            const land = noise(u + clock * .03, v) + .5 * noise(u * 2.1 - clock * .02, v * 2.1 + 9) + 1.2 * noise(u * .5, v * .5 + clock * .02);
            ribbon = (.5 + .5 * cos(land * PI * 5)) ** 2.4 * (.35 + .65 * noise(u * .7 + 5, v * .7 - clock * .05));
            sampled = x;
          }
          const clean = clamp((x / cols - .2 + wander) / .6 + near * 1.4) > hash(x >> 2, y);
          let ink = ribbon * space * zone;
          if (clean) {
            const slot = x - shift;
            ink = (slot % 6 + 6) % 6 < 4 && y % 2 === 0 ? ink * 1.1 + .1 * space * zone : 0;
            char = hash(slot, y) > .5 ? "1" : "0";
          } else {
            const pick = hash(x + (hash(x, y) > .7 ? beat : 0) * 31, y);
            if (pick < .16) ink = 0;
            char = RAW[floor(pick * 997) % RAW.length];
          }
          ink += near * .35 * (ink > 0) * space;
          if (ink > .09) level = min(LEVELS - 1, floor(ink * LEVELS));
        }
        if (level >= 0) any = true;
        for (let l = 0; l < LEVELS; l++) lines[l] += l === level ? char : " ";
      }
      if (any) for (let l = 0; l < LEVELS; l++) if (lines[l].trim()) {
        ctx.globalAlpha = .06 + .2 * l / (LEVELS - 1);
        ctx.fillText(lines[l], 0, r * ROW);
      }
    }
  }

  function tick(now) {
    frame = 0;
    const energy = still.matches ? 0 : clamp((4500 - (now - woke)) / 1500);
    if (now - last > 75) {
      clock += min(.15, (now - last) / 1000) * energy;
      last = now;
      paint();
    }
    if (energy && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const wake = () => { woke = performance.now(); frame ||= requestAnimationFrame(tick); };

  document.fonts.ready.then(() => {
    let wait;
    new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => { measure(); last = 0; wake(); canvas.classList.add("on"); }, 120); }).observe(document.body);
    addEventListener("scroll", wake, {passive: true});
    document.addEventListener("visibilitychange", wake);
    new MutationObserver(() => { last = 0; wake(); }).observe(root, {attributeFilter: ["data-mode"]});
    if (matchMedia("(hover:hover) and (pointer:fine)").matches) addEventListener("pointermove", e => {
      if (still.matches) return;
      mx = e.pageX; my = e.pageY; wake();
    }, {passive: true});
  });
})();
