import './style.css';
import { breakEven, compare, expectedFromHistory, RETENTION_CAP, type AgeGroup } from './engine';
import { loadCanton, loadPlaces, type AgeClass, type Place, type PremiumRow } from './data';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const plz = $<HTMLInputElement>('plz');
const placeWrap = $<HTMLLabelElement>('placeWrap');
const placeSel = $<HTMLSelectElement>('place');
const placeInfo = $<HTMLParagraphElement>('placeInfo');
const ageSel = $<HTMLSelectElement>('age');
const accSel = $<HTMLSelectElement>('accident');
const insSel = $<HTMLSelectElement>('insurer');
const prodSel = $<HTMLSelectElement>('product');
const curSel = $<HTMLSelectElement>('current');
const costs = $<HTMLInputElement>('costs');
const result = $<HTMLElement>('result');

const chf = new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF', maximumFractionDigits: 0 });
const chf2 = new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF', minimumFractionDigits: 2 });

let places: Record<string, Place[]> = {};
let place: Place | null = null;
let rows: PremiumRow[] = [];

const ageGroup = (a: AgeClass): AgeGroup => (a === 'AKL-KIN' ? 'child' : a === 'AKL-JUG' ? 'young' : 'adult');
const productKey = (r: PremiumRow) => `${r.tariff}|${r.ageSubgroup}`;
const MODEL: Record<string, string> = {
  Grundversicherung: 'standard model',
  FLEX: 'flexible model',
  PRAXIS: 'family doctor / HMO model',
  TEL_DIG: 'telemedicine / digital model',
};
const SUBGROUP: Record<string, string> = {
  'Ein Kind / Un enfant': 'one child',
  'Zwei Kinder / Deux enfants': 'two children',
  'Drei und mehr Kinder / Trois enfants et plus': 'three or more children',
  'ab 3. Kind / dès le 3ème enfant': 'from the 3rd child',
  'ab 2. Kind / dès le 2ème enfant': 'from the 2nd child',
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function fill(sel: HTMLSelectElement, opts: [string, string][], placeholder?: string) {
  sel.innerHTML = (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  sel.disabled = opts.length === 0;
}

function matching(): PremiumRow[] {
  if (!place) return [];
  const age = ageSel.value as AgeClass;
  const acc = accSel.value === '1';
  return rows.filter((r) => r.region === place!.region && r.ageClass === age && r.accident === acc);
}

function refreshInsurers() {
  const prev = insSel.value;
  const m = new Map<string, string>();
  for (const r of matching()) m.set(r.insurerId, r.insurer);
  // Alphabetical only: no ranking or promotion of any insurer.
  const opts = [...m].sort((a, b) => a[1].localeCompare(b[1], 'de')) as [string, string][];
  fill(insSel, opts, opts.length ? 'Choose your insurer' : 'No data for this selection');
  if (m.has(prev)) insSel.value = prev;
  refreshProducts();
}

function refreshProducts() {
  const prev = prodSel.value;
  const m = new Map<string, string>();
  for (const r of matching()) if (r.insurerId === insSel.value) {
    const sub = r.ageSubgroup ? `, ${SUBGROUP[r.ageSubgroup] ?? r.ageSubgroup}` : '';
    m.set(productKey(r), `${r.tariffName} (${MODEL[r.tariffType] ?? r.tariffType}${sub})`);
  }
  const opts = [...m].sort((a, b) => a[1].localeCompare(b[1], 'de')) as [string, string][];
  fill(prodSel, opts, opts.length ? 'Choose your product' : undefined);
  if (m.has(prev)) prodSel.value = prev;
  else if (opts.length === 1) prodSel.value = opts[0][0];
  refreshCurrent();
}

function productRows(): PremiumRow[] {
  return matching().filter((r) => r.insurerId === insSel.value && productKey(r) === prodSel.value);
}

function refreshCurrent() {
  const prev = curSel.value;
  const levels = [...new Set(productRows().map((r) => r.deductible))].sort((a, b) => a - b);
  fill(curSel, levels.map((d) => [String(d), chf.format(d)]));
  if (levels.map(String).includes(prev)) curSel.value = prev;
  render();
}

function expected(): number | null {
  const mode = (document.querySelector('input[name=mode]:checked') as HTMLInputElement).value;
  if (mode === 'direct') {
    const v = Number(costs.value);
    return costs.value !== '' && Number.isFinite(v) && v >= 0 ? v : null;
  }
  const vals = [...document.querySelectorAll<HTMLInputElement>('.hist')].map((i) => (i.value === '' ? null : Number(i.value)));
  return expectedFromHistory(vals);
}

function sourceRow(r: PremiumRow) {
  const age = r.ageClass === 'AKL-KIN' ? 'child' : r.ageClass === 'AKL-JUG' ? 'young adult' : 'adult';
  return `${esc(r.insurer)}, ${esc(r.tariffName)} (${esc(r.tariffType)}) · canton ${r.canton}, region ${r.region} · ${age}${r.ageSubgroup ? ', ' + esc(r.ageSubgroup) : ''} · deductible ${r.deductible} · accident ${r.accident ? 'included' : 'excluded'} · ${chf2.format(r.monthlyPremium)}/month · FOPH premium overview 2027, p.&nbsp;${r.page}`;
}

function render() {
  const pr = productRows();
  const exp = expected();
  if (!pr.length || exp === null || curSel.value === '') {
    result.innerHTML = '';
    return;
  }
  const cap = RETENTION_CAP[ageGroup(ageSel.value as AgeClass)];
  const byDed = new Map(pr.map((r) => [r.deductible, r]));
  const { rows: res, best } = compare(pr.map((r) => ({ deductible: r.deductible, monthlyPremium: r.monthlyPremium })), exp, cap);
  const cur = res.find((r) => r.deductible === Number(curSel.value))!;
  const curOpt = byDed.get(cur.deductible)!;
  const saving = cur.annualCost - best.annualCost;
  const canRaise = best.deductible > cur.deductible;

  let headline: string;
  if (best.deductible === cur.deductible) {
    headline = `With about ${chf.format(exp)} of medical bills, your current deductible of ${chf.format(cur.deductible)} is already the cheapest level for this product.`;
  } else if (canRaise) {
    headline = `With about ${chf.format(exp)} of medical bills, a deductible of <strong>${chf.format(best.deductible)}</strong> would cost you about <strong>${chf.format(saving)} less</strong> in 2027 than your current ${chf.format(cur.deductible)}.`;
  } else {
    headline = `With about ${chf.format(exp)} of medical bills, a lower deductible (${chf.format(best.deductible)}) would be cheaper by about ${chf.format(saving)}. But lowering it for 2027 is no longer possible (notice deadline was 30 November).`;
  }

  const worst = (d: number) => d + cap;
  const lines = res.map((r) => {
    const be = r.deductible === cur.deductible ? null
      : r.deductible > cur.deductible ? breakEven(curOpt, byDed.get(r.deductible)!, cap)
      : breakEven(byDed.get(r.deductible)!, curOpt, cap);
    let beTxt = '–';
    if (r.deductible === cur.deductible) beTxt = '–';
    else if (be === null) beTxt = r.deductible > cur.deductible ? 'never cheaper' : 'always cheaper';
    else if (be === Infinity) beTxt = r.deductible > cur.deductible ? 'cheaper at any spend' : 'never cheaper';
    else beTxt = r.deductible > cur.deductible ? `cheaper if bills stay below ${chf.format(be)}` : `cheaper if bills exceed ${chf.format(be)}`;
    const diff = r.annualCost - cur.annualCost;
    const cls = [r.deductible === best.deductible ? 'best' : '', r.deductible === cur.deductible ? 'cur' : ''].join(' ');
    return `<tr class="${cls}">
      <td data-label="Deductible"><strong>${chf.format(r.deductible)}</strong>${r.deductible === cur.deductible ? '<br><small>current</small>' : ''}${r.deductible === best.deductible ? '<br><small>cheapest</small>' : ''}</td>
      <td data-label="Premium / month">${chf2.format(r.monthlyPremium)}</td>
      <td data-label="Premiums / year">${chf.format(r.annualPremium)}</td>
      <td data-label="You pay for bills">${chf.format(r.outOfPocket)}</td>
      <td data-label="Total / year"><strong>${chf.format(r.annualCost)}</strong></td>
      <td data-label="vs current">${r.deductible === cur.deductible ? '–' : (diff < 0 ? '−' : '+') + chf.format(Math.abs(diff))}</td>
      <td data-label="Break-even vs current">${beTxt}</td>
      <td data-label="Worst case you pay yourself">${chf.format(worst(r.deductible))}</td>
    </tr>
    <tr class="src"><td colspan="8"><small>Source row: ${sourceRow(byDed.get(r.deductible)!)}</small></td></tr>`;
  });

  result.innerHTML = `
    <h2>Your 2027 comparison</h2>
    <p class="headline">${headline}</p>
    ${canRaise ? `<p class="todo">To switch: tell your insurer you want a ${chf.format(best.deductible)} deductible for 2027, <strong>before 31 December 2026</strong>. If your bills turn out higher, you could pay up to ${chf.format(worst(best.deductible))} yourself in 2027, instead of up to ${chf.format(worst(cur.deductible))} now.</p>` : ''}
    <div class="tablewrap"><table>
      <thead><tr><th>Deductible</th><th>Premium / month</th><th>Premiums / year</th><th>You pay for bills</th><th>Total / year</th><th>vs current</th><th>Break-even vs current</th><th>Worst case you pay yourself</th></tr></thead>
      <tbody>${lines.join('')}</tbody>
    </table></div>
    <p class="hint">Total = 12 × monthly premium + deductible used + 10% co-payment (max ${chf.format(cap)}). Premiums are as printed in the FOPH premium overview 2027, rounded to 10 centimes, so they can differ from your policy by a few centimes a month. Premium reductions (subsidies), discounts and supplementary insurance are not included. Each row can be checked on <a href="https://www.priminfo.admin.ch/de/praemien" rel="noopener">priminfo.admin.ch</a>.</p>
    <p class="disclaimer">General information only, not insurance advice. Figures from official FOPH (BAG) premium data 2027.</p>`;
}

function onPlz() {
  const v = plz.value.trim();
  const list = /^\d{4}$/.test(v) ? places[v] ?? [] : [];
  placeWrap.hidden = list.length <= 1;
  if (list.length > 1) fill(placeSel, list.map((p, i) => [String(i), `${p.municipality} (${p.locality}, ${p.canton})`]));
  placeInfo.textContent = /^\d{4}$/.test(v) && !list.length ? 'Postcode not found in the 2027 premium regions list.' : '';
  setPlace(list.length ? list[Number(placeSel.value) || 0] : null);
}

async function setPlace(p: Place | null) {
  place = p;
  if (!p) {
    rows = [];
    refreshInsurers();
    return;
  }
  placeInfo.textContent = `${p.municipality}, canton ${p.canton}, premium region ${p.region}`;
  try {
    rows = await loadCanton(p.canton);
  } catch {
    placeInfo.textContent = 'Could not load the premium data. Please try again.';
    rows = [];
  }
  if (place === p) refreshInsurers();
}

plz.addEventListener('input', onPlz);
placeSel.addEventListener('change', onPlz);
ageSel.addEventListener('change', refreshInsurers);
accSel.addEventListener('change', refreshInsurers);
insSel.addEventListener('change', refreshProducts);
prodSel.addEventListener('change', refreshCurrent);
curSel.addEventListener('change', render);
document.querySelectorAll('input[name=mode]').forEach((el) =>
  el.addEventListener('change', () => {
    const hist = (document.querySelector('input[name=mode]:checked') as HTMLInputElement).value === 'history';
    $('directWrap').hidden = hist;
    $('historyWrap').hidden = !hist;
    render();
  }),
);
costs.addEventListener('input', render);
document.querySelectorAll('.hist').forEach((el) => el.addEventListener('input', render));

loadPlaces().then((p) => {
  places = p;
  if (plz.value) onPlz();
}).catch(() => (placeInfo.textContent = 'Could not load the postcode list.'));

// Waitlist: separate, optional, explicit consent. Provider endpoint is set at build time.
const wl = $<HTMLFormElement>('wl');
wl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $<HTMLInputElement>('wlEmail');
  const consent = $<HTMLInputElement>('wlConsent');
  const msg = $<HTMLParagraphElement>('wlMsg');
  if (!email.checkValidity()) return void (msg.textContent = 'Please enter a valid email address.');
  if (!consent.checked) return void (msg.textContent = 'Please tick the consent box to join.');
  const endpoint = import.meta.env.VITE_WAITLIST_ENDPOINT as string | undefined;
  if (!endpoint) return void (msg.textContent = 'The waitlist is not open yet.');
  try {
    // Only the email address is sent. Nothing from the calculator.
    const body = new FormData();
    body.set('email', email.value);
    const r = await fetch(endpoint, { method: 'POST', body, mode: 'cors' });
    if (!r.ok) throw new Error();
    msg.textContent = 'Thanks! Please check your inbox and confirm your email address.';
    wl.reset();
  } catch {
    msg.textContent = 'Something went wrong. Please try again later.';
  }
});
