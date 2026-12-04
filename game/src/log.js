// log.js — one job: the discovery log and the HUD numbers. It keeps the
// list of what the player found and writes it into the page.

export function createLog() {
  return { entries: [] };
}

export function currentSol(time, solSeconds) {
  return time / solSeconds;
}

export function addLog(log, text, time, solSeconds, kind = 'info') {
  const sol = currentSol(time, solSeconds);
  const entry = { sol: sol.toFixed(1), text, kind };
  log.entries.push(entry);
  if (log.entries.length > 40) log.entries.shift();
  return entry;
}

// Rebuild the log panel from the entries. Newest first.
export function renderLog(log, panel) {
  const html = log.entries
    .slice()
    .reverse()
    .map((e) => {
      const cls = e.kind === 'relic' ? 'log-relic' : e.kind === 'warn' ? 'log-warn' : '';
      return `<div class="log-line ${cls}"><span class="log-sol">SOL ${e.sol}</span> ${escapeHtml(e.text)}</div>`;
    })
    .join('');
  panel.innerHTML = html || '<div class="log-line log-dim">No discoveries yet. Fly out and scan.</div>';
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Write the resource figures into the HUD: fuel bar, survey data, relics,
// mission clock and survey percentage.
export function renderHud(state, els) {
  const fuelPct = Math.max(0, Math.min(100, state.ship.fuel));
  els.fuelBar.style.width = `${fuelPct}%`;
  els.fuelBar.classList.toggle('low', fuelPct < 25);
  els.fuelText.textContent = `${Math.round(fuelPct)}% He-3`;
  els.dataText.textContent = `${state.data}`;
  els.relicText.textContent = `${state.relics} / ${state.totalRelics}`;
  const sol = currentSol(state.time, state.solSeconds);
  els.solText.textContent = `SOL ${sol.toFixed(1)} / ${state.solLimit}`;
  els.solText.classList.toggle('low', sol > state.solLimit - 2);
  const pct = Math.round((state.collected.size / state.totalFindings) * 100);
  els.surveyText.textContent = `${pct}% surveyed`;
  els.speedText.textContent = `${Math.round(state.speed)} u/s`;
  els.objectiveText.textContent = state.complete
    ? 'Survey complete — the Reach is mapped.'
    : state.ship.fuel <= 0
      ? 'Out of fuel — press R to call the rescue tug.'
      : state.nextHint;
}
