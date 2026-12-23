const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createFx() {
  const canvas = document.getElementById('speedlines');
  const ctx = canvas.getContext('2d');
  const veil = document.getElementById('blurveil');
  let lastEgg = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    draw(kmh) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (reduced || kmh < 90) {
        veil.style.opacity = '0';
        return;
      }
      const intensity = Math.min(1, (kmh - 90) / 50);
      veil.style.opacity = String(intensity * 0.55);
      ctx.strokeStyle = `rgba(255,255,255,${0.18 * intensity})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 18; i++) {
        const edge = i < 9 ? Math.random() * canvas.width * 0.18 : canvas.width * (0.82 + Math.random() * 0.18);
        const y = Math.random() * canvas.height;
        ctx.beginPath();
        ctx.moveTo(edge, y);
        ctx.lineTo(edge, y + 18 + intensity * 28);
        ctx.stroke();
      }
    },
    egg(text) {
      const now = performance.now();
      if (now - lastEgg < 8000) return;
      lastEgg = now;
      const node = document.createElement('div');
      node.className = 'egg';
      node.textContent = text;
      node.style.left = `${20 + Math.random() * 60}%`;
      node.style.top = '30%';
      node.style.transition = 'transform 900ms ease, opacity 900ms ease';
      document.getElementById('eggs').appendChild(node);
      requestAnimationFrame(() => {
        node.style.opacity = '1';
        node.style.transform = 'translateY(-24px)';
      });
      setTimeout(() => {
        node.style.opacity = '0';
        setTimeout(() => node.remove(), 900);
      }, 900);
    },
  };
}
