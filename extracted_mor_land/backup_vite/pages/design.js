// Design Studio — visual identity: colors, fonts, themes, and previews.
// Changes are saved to site_settings/app_settings and previewed live.

import { el, escapeHtml, toast } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { sectionHeader, card } from '../components/ui.js';
import { select, insertFlexible, updateFlexible } from '../core/api.js';
import { logActivity } from '../core/activity.js';

const PRESETS = [
  { name: 'Emerald Dark', primary: '#0f9d6e', bg: '#07130f', accent: '#e8f5ef' },
  { name: 'Charcoal', primary: '#10b981', bg: '#0b0e0d', accent: '#f0fdf4' },
  { name: 'Light Premium', primary: '#0e8a63', bg: '#f7faf9', accent: '#0b1a14' }
];

export function renderDesign() {
  const root = el(`<div class="page design-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('design.title'),
    subtitle: t('design.subtitle'),
    actions: [{ label: t('design.save'), variant: 'btn-primary', onClick: save }]
  }));

  const grid = el('<div class="design-grid"></div>');
  root.appendChild(grid);

  // Theme presets
  const presetCard = card({ title: t('design.presets'), body: el('<div class="preset-list"></div>') });
  const presetList = presetCard.querySelector('.preset-list');
  PRESETS.forEach(p => {
    const btn = el(`<button class="preset-item">
      <span class="preset-swatch" style="background:${p.primary}"></span>
      <span>${escapeHtml(p.name)}</span>
    </button>`);
    btn.onclick = () => applyPreset(p);
    presetList.appendChild(btn);
  });

  // Live editor
  const editorCard = card({ title: t('design.editor'), body: el(`<div class="form-grid" style="--cols:1">
    <label class="form-row"><span>${escapeHtml(t('design.primary'))}</span><input type="color" name="primary" value="#0f9d6e"></label>
    <label class="form-row"><span>${escapeHtml(t('design.background'))}</span><input type="color" name="bg" value="#07130f"></label>
    <label class="form-row"><span>${escapeHtml(t('design.font'))}</span><select name="font">
      <option value="Alexandria">Alexandria</option><option value="Manrope">Manrope</option>
      <option value="Inter">Inter</option><option value="Cairo">Cairo</option>
    </select></label>
    <label class="form-row"><span>${escapeHtml(t('design.radius'))}</span><input type="range" name="radius" min="0" max="24" value="14"></label>
  </div>`) });

  // Phone preview
  const previewCard = card({ title: t('design.preview'), className: 'design-preview-card', body: el(`<div class="phone-preview">
    <div class="phone-screen">
      <div class="phone-topbar"><span class="phone-dot"></span><span>DMOR LAND</span></div>
      <div class="phone-hero"><h4>Your Own Little Universe</h4><p>One Control. One Connected World.</p></div>
      <div class="phone-card"></div>
      <div class="phone-card"></div>
    </div>
  </div>`) });

  grid.appendChild(presetCard);
  grid.appendChild(editorCard);
  grid.appendChild(previewCard);

  function applyPreset(p) {
    const inputs = editorCard.querySelectorAll('[name]');
    inputs.forEach(i => {
      if (i.name === 'primary') i.value = p.primary;
      if (i.name === 'bg') i.value = p.bg;
      if (i.name === 'font') i.value = 'Alexandria';
    });
    updatePreview();
  }

  function updatePreview() {
    const primary = editorCard.querySelector('[name=primary]').value;
    const bg = editorCard.querySelector('[name=bg]').value;
    const radius = editorCard.querySelector('[name=radius]').value;
    const screen = previewCard.querySelector('.phone-screen');
    screen.style.background = bg;
    screen.style.setProperty('--primary', primary);
    screen.style.setProperty('--radius', `${radius}px`);
    const cards = previewCard.querySelectorAll('.phone-card');
    cards.forEach(c => { c.style.background = primary; c.style.borderRadius = `${radius}px`; });
  }

  editorCard.querySelectorAll('[name]').forEach(i => i.addEventListener('input', updatePreview));
  updatePreview();

  async function save() {
    const primary = editorCard.querySelector('[name=primary]').value;
    const bg = editorCard.querySelector('[name=bg]').value;
    const font = editorCard.querySelector('[name=font]').value;
    const radius = editorCard.querySelector('[name=radius]').value;
    const kvs = {
      site_primary_color: primary,
      site_background: bg,
      site_font: font,
      site_radius: radius
    };
    for (const [k, v] of Object.entries(kvs)) {
      const existing = (await select('site_settings', { eq: { setting_key: k }, maybeSingle: true })).data;
      if (existing) await updateFlexible('site_settings', existing.id, { setting_value: v });
      else await insertFlexible('site_settings', { setting_key: k, setting_value: v });
    }
    // Apply to the current UI
    document.documentElement.style.setProperty('--primary', primary);
    document.documentElement.style.setProperty('--bg', bg);
    await logActivity({ action: 'design.save', details: kvs });
    toast(t('design.saved'), 'success');
  }

  return root;
}
