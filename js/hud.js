const el = (id) => document.getElementById(id);

export function createHud() {
  let biomeTimer = 0;
  let lastBiome = '';

  function pop(text) {
    const box = el('pops');
    if (!box) return;
    const n = document.createElement('div');
    n.className = 'pop';
    n.textContent = text;
    box.appendChild(n);
    setTimeout(() => n.remove(), 1200);
  }

  return {
    pop,
    showBiome(name) {
      if (!name || name === lastBiome) return;
      lastBiome = name;
      const node = el('biomeName');
      node.textContent = name;
      node.style.opacity = '1';
      biomeTimer = 2.2;
    },
    update(s, dt) {
      el('score').textContent = Math.floor(s.score).toLocaleString();
      el('combo').textContent = s.combo > 1 ? `x${s.combo.toFixed(1)}` : '';
      el('dist').textContent = `${Math.floor(s.distance)} m`;
      el('alt').textContent = `${Math.floor(s.altitude).toLocaleString()} m`;
      el('speed').innerHTML = `${Math.floor(s.kmh)} <small>KM/H</small>`;
      el('yetiDist').textContent = `Yeti ${Math.max(0, Math.round(s.yetiGap))} m`;
      el('power').textContent = s.powerLabel || '';
      if (biomeTimer > 0) {
        biomeTimer -= dt;
        if (biomeTimer <= 0) el('biomeName').style.opacity = '0';
      }
    },
    setBest(best) {
      const line = el('bestLine');
      if (line) line.textContent = `Best score ${Math.floor(best).toLocaleString()}`;
    },
    showOver(s) {
      el('over').classList.remove('hidden');
      el('overTitle').textContent = s.caught ? 'SCOOPED!' : 'NICE RUN!';
      el('overStats').innerHTML =
        `Distance ${Math.floor(s.distance)} m<br>Points ${Math.floor(s.score).toLocaleString()}<br>Best ${Math.floor(s.best).toLocaleString()}`;
    },
    hideOver() {
      el('over').classList.add('hidden');
    },
  };
}
