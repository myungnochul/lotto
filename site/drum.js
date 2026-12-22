
export const BALL_COLORS = ['#f5b81f', '#3d8fdd', '#e2514c', '#8b91a1', '#5aa83c'];
export const ballColor = (n) => BALL_COLORS[Math.min(4, Math.floor((n - 1) / 10))];

/** 공이 섞이는 추첨통. 장식일 뿐이며 번호는 암호학적 난수로 정해진다. */
export function createDrum(canvas) {
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = 150;
  const r = 15;
  let mixing = false;
  let visible = true;
  let last = 0;
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = canvas.height = R * 2 * scale;

  const balls = Array.from({ length: 45 }, (_, i) => {
    const a = i * 2.4;
    const d = Math.sqrt(i / 45) * (R - r - 4);
    return { n: i + 1, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, out: false };
  });

  function step(dt) {
    const live = balls.filter((b) => !b.out);
    for (const b of live) {
      b.vy += 900 * dt;
      if (mixing) {
        // 아래에서 바람이 올라오는 효과
        b.vy -= (b.y > 0 ? 3200 : 700) * dt * Math.random() * 1.6;
        b.vx += (Math.random() - 0.5) * 4200 * dt;
      } else {
        b.vx *= 0.985;
      }
      b.vx = Math.max(-620, Math.min(620, b.vx));
      b.vy = Math.max(-620, Math.min(620, b.vy));
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const [a, b] = [live[i], live[j]];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= r * 2) continue;
        const [nx, ny, push] = [dx / d, dy / d, (r * 2 - d) / 2];
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const k = rel * 0.85;
          a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny;
        }
      }
    }
    for (const b of live) {
      const d = Math.hypot(b.x, b.y);
      const max = R - r - 3;
      if (d <= max) continue;
      const [nx, ny] = [b.x / d, b.y / d];
      b.x = nx * max; b.y = ny * max;
      const out = b.vx * nx + b.vy * ny;
      if (out > 0) { b.vx -= 1.6 * out * nx; b.vy -= 1.6 * out * ny; }
    }
  }

  function draw() {
    ctx.setTransform(scale, 0, 0, scale, R * scale, R * scale);
    ctx.clearRect(-R, -R, R * 2, R * 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px system-ui, sans-serif';
    for (const b of balls) {
      if (b.out) continue;
      ctx.fillStyle = ballColor(b.n);
      ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 9.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#1b2236';
      ctx.fillText(b.n, b.x, b.y + 0.5);
    }
  }

  function frame(t) {
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    if (visible) { step(dt / 2); step(dt / 2); draw(); }
    requestAnimationFrame(frame);
  }
  if (still) {
    draw();
  } else {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    requestAnimationFrame(frame);
  }

  return {
    still,
    mix(on) { mixing = on; },
    take(n) { balls[n - 1].out = true; if (still) draw(); },
    refill() {
      for (const b of balls) if (b.out) Object.assign(b, { out: false, x: (Math.random() - 0.5) * 80, y: -90, vx: 0, vy: 0 });
      if (still) draw();
    },
  };
}
