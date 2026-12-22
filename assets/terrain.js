// A field of ASCII contours. Paint once at the display size, without an animation loop.
(() => {
  const glyphs = " .:-=+*x#%";
  const {sin, cos, exp, abs, PI} = Math;
  function paint(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    const mobile = w <= 740;
    const size = mobile ? 10 : 12;
    ctx.font = size + "px monospace";
    ctx.fillStyle = "#88eaca";
    const step = ctx.measureText("0").width;
    for (let x = 0; x < w; x += step) {
      const u = x / w;
      // Two ridges with a quiet valley behind the introduction.
      const ridge = mobile
        ? .64 + .112*sin(5.8*u - 1.2) + .035*sin(12*u)
        : .53 + .28*sin(5.5*u - .35) + .092*sin(13*u - 1.3) + .05*cos(20*u);
      for (let y = size; y < h; y += size) {
        const v = y / h;
        const depth = (v - ridge) / (mobile ? .22 : .34);
        if (abs(depth) > 1.55) continue;
        const z = depth + .11*sin(13*u + 2*depth) + .07*cos(21*u - 3*depth);
        const band = .5 + .5*cos(PI * (z * 6 + 1.1*sin(12*u + z)));
        const power = exp(-2.7 * depth * depth);
        const strength = (.25 + .75 * band ** 2) * Math.sqrt(power);
        const char = glyphs[Math.round(strength * (glyphs.length - 1))];
        if (char === " ") continue;
        const fade = Math.min(1, v*8, (1-v)*8);
        ctx.globalAlpha = fade * (.2 + .8 * power) * (.4 + .6 * band);
        ctx.fillText(char,x,y);
      }
    }
  }
  // Repaint once a resize settles, not on every frame of it.
  const timers = new Map();
  const observer = new ResizeObserver(entries => {
    for (const {target} of entries) {
      clearTimeout(timers.get(target));
      timers.set(target, setTimeout(paint, 120, target));
    }
  });
  document.querySelectorAll(".terrain").forEach(canvas => observer.observe(canvas));
})();
