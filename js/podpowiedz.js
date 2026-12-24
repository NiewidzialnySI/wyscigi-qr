// Podpowiedzi pod polem adresu: najpierw ulice i miejsca, po wybraniu ulicy numery domów.
import { loadAdresy, loadUlice, podpowiedzi } from './teleport.js';

export function podepnij(pole, miejsca = [], poWyborze = () => {}) {
  const box = document.createElement('div'); box.className = 'podp'; box.hidden = true; pole.after(box); pole.removeAttribute('list'); pole.autocomplete = 'off'; let ix = -1;
  const schowaj = () => { box.hidden = true; ix = -1; };
  const wybierz = q => { pole.value = q.dalej ? `${q.n} ` : q.n; pole.dispatchEvent(new Event('input', { bubbles: true })); if (q.dalej) { pole.focus(); rysuj(); } else { schowaj(); poWyborze(); } };
  function rysuj() { const l = podpowiedzi(pole.value, miejsca); box.replaceChildren(...l.map((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = q.nr ? 'pnr' : ''; b.textContent = q.nr ?? q.n; if (q.opis) { const s = document.createElement('small'); s.textContent = q.opis; b.append(s); } b.setAttribute('aria-label', q.n); b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', () => wybierz(q)); if (i === ix) b.classList.add('on'); return b; })); box.hidden = !l.length || document.activeElement !== pole; box.lista = l; }
  const wczytaj = () => { loadUlice().then(rysuj, e => console.warn(e)); loadAdresy().then(rysuj, e => console.warn(e)); };
  pole.addEventListener('focus', () => { wczytaj(); rysuj(); }); pole.addEventListener('input', () => { ix = -1; rysuj(); }); pole.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== pole) schowaj(); }, 120));
  pole.addEventListener('keydown', e => { const n = box.hidden ? 0 : box.lista.length; if (!n) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ix = (ix + (e.key === 'ArrowDown' ? 1 : n - (ix < 0 ? 0 : 1))) % n; rysuj(); } else if (e.key === 'Enter' && ix >= 0) { e.preventDefault(); const q = box.lista[ix]; ix = -1; wybierz(q); } else if (e.key === 'Escape') { e.stopPropagation(); schowaj(); } });
}
