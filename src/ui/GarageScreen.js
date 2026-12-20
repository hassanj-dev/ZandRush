// GarageScreen.js - Garage (Phase 9.7). DOM only; data from garageLogic.createGarageData. The 3D car is the live scene (GaragePreview).
import { icon } from './icons.js';
import { buyState, cycle } from './garageLogic.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABS = [['paint', 'Paint'], ['wheels', 'Wheels'], ['trail', 'Trail']];

export function createGarageScreen({ ui, data, onBack, onOpen, onClose, onPurchase, onSelect, id = 'garage' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'garage'; el.dataset.transition = 'slide-left'; el.setAttribute('aria-label', 'Garage');
  el.innerHTML = '<header class="gar__head"><button type="button" class="btn btn--ghost btn--icon" data-act="back" aria-label="Back">' + icon('arrow-left') + '</button>' +
    '<h2 class="screen__title">Garage</h2><span class="pill pill--warning pill--lg gar__coins"></span></header>' +
    '<div class="gar__body"><div class="gar__stage" data-no-steer></div><aside class="card gar__panel"></aside></div>';
  document.body.appendChild(el);
  const panel = el.querySelector('.gar__panel'), coins = el.querySelector('.gar__coins');
  let idx = 0, tab = 'paint', msg = '';

  function render() {
    const focusKey = document.activeElement && el.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    const v = data.list[idx], wallet = data.wallet();
    coins.innerHTML = icon('coin') + ' ' + Math.round(wallet).toLocaleString('en-US');
    if (!v) { panel.innerHTML = '<p class="card__meta">No vehicles found in the vehicle config.</p>'; return; }
    const owned = data.owned(v.id), selected = data.selectedId() === v.id, unlocked = data.unlocked(v.id);
    const st = buyState({ owned, selected, unlocked, price: v.price, wallet });
    const status = selected ? '<span class="pill pill--success">' + icon('check') + ' Equipped</span>' : owned ? '<span class="pill">Owned</span>'
      : !unlocked ? '<span class="pill pill--warning">' + icon('lock') + ' Locked</span>'
      : '<span class="pill pill--warning">' + icon('coin') + ' ' + v.price.toLocaleString('en-US') + '</span>';
    const bars = data.bars[idx].map(b => `<li><span>${esc(b.label)}</span><div class="bar bar--sm" style="--value:${Math.round(b.frac * 100)}" role="img" aria-label="${esc(b.label)} ${Math.round(b.frac * 100)} percent"><div class="bar__fill"></div></div></li>`).join('');
    const action = st.kind === 'equipped' ? `<button type="button" class="btn btn--lg btn--block" disabled data-k="act">${icon('check')}<span>Equipped</span></button>`
      : st.kind === 'equip' ? `<button type="button" class="btn btn--lg btn--block" data-act="equip" data-k="act">${icon('car')}<span>Equip</span></button>`
      : st.kind === 'buy' ? `<button type="button" class="btn btn--lg btn--block btn--success" data-act="buy" data-k="act">${icon('coin')}<span>Buy for ${v.price.toLocaleString('en-US')}</span></button>`
      : st.kind === 'locked' ? `<button type="button" class="btn btn--lg btn--block" disabled data-k="act">${icon('lock')}<span>Locked</span></button>`
      : `<button type="button" class="btn btn--lg btn--block" disabled data-k="act">${icon('lock')}<span>Need ${Math.ceil(st.need).toLocaleString('en-US')} more</span></button>`;
    const tabs = TABS.filter(t => data.cosmetics[t[0]].length);
    if (tabs.length && !tabs.some(t => t[0] === tab)) tab = tabs[0][0];
    const canPaint = owned && selected;
    const savedCosmetic = data.cosmeticValue(tab, v.id);
    const opts = tabs.length ? data.cosmetics[tab].map(c => {
      const chosenValue = tab === 'paint' ? c.hex : c.id;
      const on = savedCosmetic !== null && savedCosmetic === chosenValue ? ' is-on' : '', dis = canPaint ? '' : ' disabled';
      const pressed = on ? 'true' : 'false';
      return tab === 'paint' && c.hex ? `<button type="button" class="gar__sw${on}" style="--sw:${esc(c.hex)}" data-cos="${tab}:${esc(c.id)}" data-k="cos-${esc(c.id)}" aria-label="${esc(c.name)}" aria-pressed="${pressed}"${dis}></button>`
        : `<button type="button" class="gar__chip${on}" data-cos="${tab}:${esc(c.id)}" data-k="cos-${esc(c.id)}" aria-pressed="${pressed}"${dis}>${esc(c.name)}</button>`;
    }).join('') : '';
    panel.innerHTML =
      `<div class="gar__nav"><button type="button" class="btn btn--secondary btn--icon" data-act="prev" data-k="prev" aria-label="Previous vehicle">${icon('chevron-left')}</button>` +
      `<div class="gar__title"><h3>${esc(v.name)}</h3>${status}</div>` +
      `<button type="button" class="btn btn--secondary btn--icon" data-act="next" data-k="next" aria-label="Next vehicle">${icon('chevron-right')}</button></div>` +
      `<ul class="gar__stats">${bars}</ul>${action}` +
      (tabs.length ? `<div class="gar__tabs" role="tablist">${tabs.map(t => `<button type="button" role="tab" class="gar__tab" aria-selected="${t[0] === tab}" data-tab="${t[0]}" data-k="tab-${t[0]}">${t[1]}</button>`).join('')}</div><div class="gar__opts">${opts}</div>` : '') +
      (tabs.length && !canPaint ? '<p class="card__meta">Equip this vehicle to customise it.</p>' : '') +
      `<p class="gar__msg" aria-live="polite">${esc(msg)}</p>`;
    if (focusKey) { const f = panel.querySelector('[data-k="' + focusKey + '"]'); if (f && !f.disabled) f.focus({ preventScroll: true }); }
  }
  const move = d => { idx = cycle(idx, data.list.length, d); msg = ''; if (data.list[idx]) { data.preview(data.list[idx].id); if (onSelect) onSelect(); } render(); };

  el.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const a = t.closest('[data-act]'), tb = t.closest('[data-tab]'), co = t.closest('[data-cos]');
    if (tb) { tab = tb.dataset.tab; render(); return; }
    if (co && !co.disabled) {
      const [kind, cid] = co.dataset.cos.split(':'), item = data.cosmetics[kind].find(c => String(c.id) === cid);
      if (item) {
        const r = data.setCosmetic(kind, item);
        msg = r && r.ok === false ? (r.reason || r.message || 'Could not apply this customisation.') : '';
        render();
      }
      return;
    }
    if (!a) return;
    const v = data.list[idx];
    if (a.dataset.act === 'back') { if (ui.canBack()) ui.back(); else if (onBack) onBack(); }
    else if (a.dataset.act === 'prev') move(-1); else if (a.dataset.act === 'next') move(1);
    else if (a.dataset.act === 'buy' && v) { const r = data.buy(v.id); msg = r.ok ? 'Purchased! Equip it to drive it.' : r.msg; if (r.ok && onPurchase) onPurchase(); render(); }
    else if (a.dataset.act === 'equip' && v) { const r = data.select(v.id); msg = r.ok ? '' : r.msg || 'Could not equip'; if (r.ok && onSelect) onSelect(); render(); }
  });
  el.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } });

  ui.register({ id, el,
    onShow: () => { if (onOpen) onOpen(); },
    onHide: () => { data.restore(); if (onClose) onClose(); },                 // leaving the garage puts the equipped car back
    onBack: () => { if (ui.canBack()) return; if (onBack) onBack(); return false; } });
  return {
    el, refresh: render,
    open() { idx = Math.max(0, data.list.findIndex(v => v.id === data.selectedId())); msg = ''; render(); ui.show(id); },
    openHome() { idx = Math.max(0, data.list.findIndex(v => v.id === data.selectedId())); msg = ''; render(); ui.home(id); }
  };
}


