'use strict';
const metrics = {
  errorRate: { title: 'Hallucinations', source: 'vectara', direction: 1 },
  consistency: { title: 'Consistency', source: 'vectara', direction: -1 },
  answer: { title: 'Responses', source: 'vectara', direction: -1 },
  age: { title: 'Knowledge cutoff', source: 'openrouter', direction: 1 },
  context: { title: 'Context', source: 'openrouter', direction: -1 },
};
const providers = new Map([
  ['openai', 0],
  ['anthropic', 1],
  ['google', 2],
  ['meta-llama', 3],
  ['mistralai', 4],
  ['x-ai', 5],
  ['deepseek', 6],
  ['deepseek-ai', 6],
  ['qwen', 7],
]);
const criterion = byId('metric');
const visual = byId('visual');
const pageSize = 8;
let pageStart = 0;
let ranked = [];

function collectModels() {
  const models = new Map();
  const current = new Date();
  const today = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate());
  function get(id) {
    if (!models.has(id)) {
      const provider = id.split('/')[0].toLowerCase();
      const species =
        providers.get(provider) ??
        Array.from(provider).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 8;
      models.set(id, { id, species });
    }
    return models.get(id);
  }
  for (const [id, cutoff, context] of feeds.openrouter.data?.rows || []) {
    const age = cutoff ? diffDays(parseDate(cutoff), today) : null;
    Object.assign(get(id), { cutoff, context, age: age >= 0 ? age : null });
  }
  for (const [id, errorRate, consistency, answer] of feeds.vectara.data?.rows || []) {
    Object.assign(get(id), { errorRate, consistency, answer });
  }
  return Array.from(models.values());
}

function measure(item, key) {
  if (!Number.isFinite(item[key])) return '—';
  if (key === 'age') return formatDate(item.cutoff) + ' · ' + item.age + ' d';
  if (key === 'context') return formatNumber.format(item.context) + ' tokens';
  return formatNumber.format(item[key]) + ' %';
}

function sourceLine() {
  const line = byId('origin');
  line.replaceChildren();
  for (const key of feedKeys) {
    const source = feeds[key];
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = key === 'openrouter' ? 'OpenRouter' : 'Vectara · HHEM summaries';
    const date = source.data ? new Date(source.data.at).toLocaleString('en-GB') : 'unavailable';
    if (line.childNodes.length) line.append('  ·  ');
    line.append(link, ' · collected ' + date);
    if (source.error) line.append(' · ' + source.error);
    if (source.data && Date.now() - Date.parse(source.data.at) > expiry)
      line.append(' · refresh needed');
  }
}

function details(item) {
  byId('readout').textContent = [
    item.id,
    ...Object.keys(metrics)
      .filter((key) => Number.isFinite(item[key]))
      .map((key) => metrics[key].title + ' ' + measure(item, key)),
  ].join(' · ');
}

function isTimeline() {
  return ['30d', 'monthly', 'yearly'].includes(visual.value);
}

function drawTimeline(items) {
  const current = new Date();
  const year = current.getFullYear();
  const today = Date.UTC(year, current.getMonth(), current.getDate());
  const daily = visual.value === '30d';
  const monthly = visual.value === 'monthly';
  const length = daily ? 30 : monthly ? 12 : year - 2020;
  const dates = Array.from({ length }, (_, index) => {
    const back = length - index - 1;
    if (daily || !back) return today - back * 86400000;
    if (monthly) return Date.UTC(year, current.getMonth() - back + 1, 0);
    return Date.UTC(year - back, 11, 31);
  });
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.cutoff)) groups.set(item.cutoff, []);
    groups.get(item.cutoff).push(item);
  }
  const max = Math.max(5, Math.ceil(Math.max(...items.map((item) => item.age)) / 5) * 5);
  const x = (index) => 72 + (index * 790) / (length - 1);
  const y = (age) => 354 - (age / max) * 296;
  plot.setAttribute('viewBox', '0 0 920 420');
  byId('hint').textContent =
    'Each point shows the age in days of the current OpenRouter cutoff. Models with matching dates share a trail on this page.';
  byId('readout').textContent = 'Select a footprint to see the date and models.';
  for (let i = 0; i <= 5; i++) {
    const level = (max * i) / 5;
    mark('line', { x1: 72, x2: 862, y1: y(level), y2: y(level), stroke: '#d6d3bc' });
    mark('text', { x: 58, y: y(level) + 4, 'text-anchor': 'end' }, level);
  }
  dates.forEach((date, i) => {
    if (daily && i % 5 && i !== length - 1) return;
    const label = daily || monthly ? formatDate(date).slice(0, 5) : new Date(date).getUTCFullYear();
    mark('text', { x: x(i), y: 390, 'text-anchor': 'middle' }, label);
  });
  for (const [cutoff, group] of groups) {
    const item = group[0];
    const color = palette[item.species];
    const path = [];
    const ids = group.map((model) => model.id).join(', ');
    dates.forEach((date, i) => {
      const age = diffDays(parseDate(cutoff), date);
      if (age < 0) return;
      path.push([x(i), y(age)]);
      const info = formatDate(date) + ' · ' + age + ' d · ' + ids;
      const dot = mark('circle', {
        cx: x(i),
        cy: y(age),
        r: 8,
        fill: 'transparent',
        tabindex: 0,
        class: 'point',
        'aria-label': info,
      });
      dot.onfocus = dot.onmouseenter = dot.onclick = () => (byId('readout').textContent = info);
    });
    if (!path.length) continue;
    const trail = chartMotion.track(item, path, 36, () => (byId('readout').textContent = ids));
    mark(
      'polyline',
      {
        points: path.map((pair) => pair.join(',')).join(' '),
        stroke: color,
        fill: 'none',
        opacity: 0.6,
      },
      undefined,
      trail,
    );
    path.forEach(([px, py], step) => footprint(trail, item, px, py, color, 0.8, step));
    mark('text', { x: 886, y: y(item.age) + 4, fill: color }, '#' + item.rank);
  }
  chartMotion.play();
}

function drawModels(items, key) {
  chartMotion.reset();
  plot.replaceChildren();
  const cross = visual.value === 'cross';
  byId('drawing').hidden = !items.length || visual.value === 'table';
  if (byId('drawing').hidden) return;
  if (isTimeline()) return drawTimeline(items);
  byId('readout').textContent = 'Select an animal to see its measurements.';
  const lower = metrics[key].direction === 1;
  byId('hint').textContent = cross
    ? 'Cutoff age in days (horizontal) and hallucination rate in % (vertical). Only exact model IDs shared by both sources appear.'
    : metrics[key].title +
      ' · ' +
      (lower ? 'The shortest trail ranks first.' : 'The longest trail ranks first.');
  const values = items.map((item) => (cross ? item.age : item[key]));
  const peak = Math.max(1, ...values);
  const unit = 10 ** (Math.floor(Math.log10(peak)) - 1);
  const maximum = Math.ceil(peak / (4 * unit)) * 4 * unit;
  byId('hint').textContent += ' Scale adjusted to this page.';
  const maxY = Math.max(
    5,
    Math.ceil(Math.max(...items.map((item) => item.errorRate || 0)) / 5) * 5,
  );
  const left = cross ? 64 : 306;
  const axisEnd = cross ? 864 : 776;
  const x = (value) => left + ((axisEnd - left) * value) / maximum;
  const y = (value) => 354 - (310 * value) / maxY;
  const bottom = cross ? 365 : 10 + items.length * 47;
  plot.setAttribute('viewBox', '0 0 920 ' + (bottom + 32));
  for (let i = 0; i <= 4; i++) {
    const value = (maximum * i) / 4;
    mark('line', { x1: x(value), x2: x(value), y1: 12, y2: bottom, stroke: '#e2dac7' });
    mark(
      'text',
      { x: x(value), y: bottom + 21, 'text-anchor': 'middle' },
      formatNumber.format(value),
    );
    if (cross) {
      const level = (maxY * i) / 4;
      mark('line', { x1: left, x2: axisEnd, y1: y(level), y2: y(level), stroke: '#d4d7c8' });
      mark('text', { x: 50, y: y(level) + 4, 'text-anchor': 'end' }, formatNumber.format(level));
    }
  }
  items.forEach((item, index) => {
    const color = palette[item.species];
    const group = mark('g', {
      tabindex: 0,
      role: 'button',
      'aria-label': item.id + ' ' + measure(item, key),
      cursor: 'pointer',
    });
    group.onfocus = group.onmouseenter = group.onclick = () => details(item);
    group.onkeydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        details(item);
      }
    };
    if (cross) {
      const cx = x(item.age);
      const cy = y(item.errorRate);
      mark(
        'circle',
        { cx, cy, r: 18, fill: color, 'fill-opacity': 0.14, stroke: color },
        undefined,
        group,
      );
      sprite(group, item, cx, cy, 34);
      mark('text', { x: cx, y: cy - 21, 'text-anchor': 'middle' }, '#' + item.rank, group);
      return;
    }
    const baseline = 35 + index * 47;
    const end = x(item[key]);
    mark(
      'rect',
      { x: 0, y: baseline - 21, width: 915, height: 43, fill: 'transparent' },
      undefined,
      group,
    );
    const label = '#' + item.rank + '  ' + item.id;
    const text = mark('text', { x: 4, y: baseline + 4, 'font-weight': 600 }, label, group);
    while (text.getComputedTextLength() > 270 && text.textContent.length > 5) {
      text.textContent = text.textContent.slice(0, -2) + '…';
    }
    mark(
      'rect',
      {
        x: left,
        y: baseline - 12,
        width: end - left,
        height: 24,
        rx: 10,
        fill: color,
        'fill-opacity': 0.1,
      },
      undefined,
      group,
    );
    const trail = chartMotion.track(
      item,
      [
        [left, baseline],
        [end, baseline],
      ],
      42,
      group.onclick,
    );
    for (let step = 0; left + 10 + step * 17 < end - 5; step++) {
      footprint(
        trail,
        item,
        left + 10 + step * 17,
        baseline + (step % 2 ? 3 : -3),
        color,
        0.88,
        step,
      );
    }
    mark(
      'text',
      { x: 910, y: baseline + 5, 'text-anchor': 'end', 'font-weight': 700 },
      key === 'age' ? item.age + ' d' : measure(item, key),
      group,
    );
  });
  chartMotion.play();
}

function renderLive() {
  if (byId('live').hidden) return;
  sourceLine();
  if (isTimeline()) criterion.value = 'age';
  const key = criterion.value;
  const term = byId('query').value.trim().toLowerCase();
  ranked = collectModels().filter(
    (item) =>
      Number.isFinite(item[key]) &&
      item.id.toLowerCase().includes(term) &&
      (visual.value !== 'cross' || (Number.isFinite(item.age) && Number.isFinite(item.errorRate))),
  );
  ranked.sort(
    (a, b) => metrics[key].direction * (a[key] - b[key]) || a.id.localeCompare(b.id, 'en'),
  );
  ranked.forEach((item, index) => {
    item.rank = index && item[key] === ranked[index - 1][key] ? ranked[index - 1].rank : index + 1;
  });
  if (pageStart >= ranked.length) pageStart = 0;
  const items = ranked.slice(pageStart, pageStart + pageSize);
  const keys = [key, ...Object.keys(metrics).filter((k) => k !== key)];
  byId('columns').replaceChildren(
    ...['Rank', 'Model', ...keys.map((k) => metrics[k].title)].map((title) => {
      const header = document.createElement('th');
      header.textContent = title;
      return header;
    }),
  );
  const body = byId('results');
  body.replaceChildren();
  for (const item of items) {
    const row = body.insertRow();
    row.insertCell().textContent = item.rank;
    row.insertCell().append(portrait(item), item.id);
    keys.forEach((k) => (row.insertCell().textContent = measure(item, k)));
  }
  byId('count').textContent = ranked.length
    ? pageStart + 1 + '–' + (pageStart + items.length) + ' of ' + ranked.length + ' models'
    : 'No measurements match this selection.';
  byId('back').disabled = pageStart === 0;
  byId('more').disabled = pageStart + pageSize >= ranked.length;
  byId('download').disabled = !ranked.length;
  drawModels(items, key);
}

function resetPage() {
  pageStart = 0;
  renderLive();
}
criterion.onchange = () => {
  if (isTimeline() && criterion.value !== 'age') visual.value = 'tracks';
  resetPage();
};
visual.onchange = byId('query').oninput = resetPage;
byId('back').onclick = () => {
  pageStart -= pageSize;
  renderLive();
};
byId('more').onclick = () => {
  pageStart += pageSize;
  renderLive();
};
byId('liveRefresh').onclick = () => refreshFeeds(true);
document.addEventListener('pip-refresh', renderLive);
byId('download').onclick = () => {
  const sources = {};
  for (const key of feedKeys) {
    const { url, data } = feeds[key];
    sources[key] = { url, collectedAt: data?.at, published: data?.published };
  }
  const payload = { sources, metrics, order: criterion.value, models: ranked };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
  );
  link.download = 'pip-rankings.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
renderLive();
