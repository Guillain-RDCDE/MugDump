import { countDeleted } from '../core/photo-index.js';
import { state } from '../app/state.js';

// ── "Include deleted photos" option ──────────────────────────────────────────
// The same checkbox sits in the grid (above the deleted photos) and in the export
// panel, so every .include-deleted-check mirrors state.includeDeleted.

/** Reflect the option in every checkbox, and show the export panel's only when it matters. */
export function syncIncludeDeletedUI() {
  document.querySelectorAll('.include-deleted-check').forEach((cb) => {
    cb.checked = state.includeDeleted;
  });
  const n = countDeleted(state.photos);
  const row = document.getElementById('include-deleted-row');
  if (row) row.classList.toggle('hidden', n === 0);
  const btn = document.getElementById('btn-export-all');
  if (btn) {
    btn.textContent = n > 0 && !state.includeDeleted ? 'Export Album Photos' : 'Export All Photos';
  }
}

export function setIncludeDeleted(on) {
  state.includeDeleted = on;
  syncIncludeDeletedUI();
}

/** Listen on the document: the grid's checkbox is rebuilt with the grid. */
export function setupIncludeDeleted() {
  document.addEventListener('change', (e) => {
    if (e.target.classList?.contains('include-deleted-check')) setIncludeDeleted(e.target.checked);
  });
}
