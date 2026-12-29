'use strict';
const feeds = {
  openrouter: {
    url: 'https://openrouter.ai/api/v1/models',
    columns: ['Model', 'Knowledge cutoff', 'Context (tokens)'],
    sorts: ['Latest knowledge cutoff', 'Largest context window', 'Name A–Z'],
    parse(text) {
      return {
        rows: JSON.parse(text).data.map((m) => [
          m.id,
          m.knowledge_cutoff || null,
          m.context_length ?? null,
        ]),
      };
    },
  },
  vectara: {
    url: 'https://raw.githubusercontent.com/vectara/hallucination-leaderboard/main/README.md',
    columns: ['Model', 'Hallucinations', 'Factual consistency', 'Responses'],
    sorts: ['Lowest hallucination rate', 'Highest response rate', 'Name A–Z'],
    parse(text) {
      const table = text
        .split('<!-- LEADERBOARD_START -->')[1]
        .split('<!-- LEADERBOARD_END -->')[0];
      if (!table.includes('|Model|Hallucination Rate|Factual Consistency Rate|Answer Rate|'))
        throw Error('Unknown format');
      const published = table.match(/Last updated on ([^\r\n]+)/)[1];
      const rows = table
        .split('\n')
        .filter((line) => line.startsWith('|') && line.includes('%'))
        .map((line) => {
          const [, id, ...cells] = line.split('|');
          return [
            id.trim(),
            ...cells.slice(0, 3).map((value) => Number(value.replace('%', '').trim())),
          ];
        });
      return { rows, published };
    },
  },
};

function validFeed(key, data) {
  if (
    !data ||
    !Array.isArray(data.rows) ||
    data.rows.length < 10 ||
    !Number.isFinite(Date.parse(data.at))
  )
    return false;
  if (key === 'openrouter' && !data.rows.some((row) => row?.[1])) return false;
  return data.rows.every((row) => {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || !row[0].trim()) return false;
    if (key === 'vectara')
      return (
        row.length === 4 && row.slice(1).every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
      );
    return (
      (row[1] === null ||
        (/^\d{4}-\d\d-\d\d$/.test(row[1]) && Number.isFinite(Date.parse(row[1])))) &&
      (row[2] === null || (Number.isSafeInteger(row[2]) && row[2] >= 0))
    );
  });
}

const feedKeys = Object.keys(feeds);
const feedMenu = byId('feed');
const sortMenu = byId('sourceSort');
const searchBox = byId('searchFeed');
const refreshButton = byId('refresh');
const expiry = 26 * 3600000;
const formatNumber = new Intl.NumberFormat('en-GB');

function showStatus(key) {
  const { data, error, loading } = feeds[key];
  const label = byId(key + 'Status');
  const stale = !data || Date.now() - Date.parse(data.at) > expiry;
  label.classList.toggle('stale', Boolean(error || stale));
  const status = loading
    ? 'Fetching data… '
    : error
      ? error + ' '
      : stale
        ? 'Refresh needed. '
        : '';
  const publication = data?.published
    ? ' · Benchmark updated ' + new Date(data.published).toLocaleDateString('en-GB')
    : '';
  label.textContent =
    status +
    (data
      ? data.rows.length +
        ' models · Collected ' +
        new Date(data.at).toLocaleString('en-GB') +
        publication
      : 'No snapshot available.');
}

function displayFeed() {
  const key = feedMenu.value;
  const source = feeds[key];
  const catalog = key === 'openrouter';
  const term = searchBox.value.toLowerCase().trim();
  const matches = (source.data?.rows || []).filter((row) => row[0].toLowerCase().includes(term));
  const alphabetical = (a, b) => a[0].localeCompare(b[0], 'en');
  const latest = (a, b) => (b[1] || '').localeCompare(a[1] || '');
  const fewest = (a, b) => a[1] - b[1];
  const high = (a, b) => (catalog ? b[2] - a[2] : b[3] - a[3]);
  const compare = [catalog ? latest : fewest, high, alphabetical][sortMenu.selectedIndex];
  matches.sort((a, b) => compare(a, b) || alphabetical(a, b));
  const detail = catalog
    ? matches.filter((row) => row[1]).length + ' known cutoffs'
    : 'Document summarization · HHEM benchmark results';
  byId('coverage').textContent = matches.length + ' results · ' + detail;
  byId('feedHead').replaceChildren(
    ...source.columns.map((title) => {
      const th = document.createElement('th');
      th.textContent = title;
      return th;
    }),
  );
  const body = byId('feedBody');
  body.replaceChildren();
  for (const [id, ...values] of matches) {
    const row = body.insertRow();
    row.insertCell().textContent = id;
    for (const [i, value] of values.entries()) {
      const cell = row.insertCell();
      if (value === null) cell.textContent = 'Not published';
      else if (!catalog) cell.textContent = formatNumber.format(value) + ' %';
      else cell.textContent = i === 0 ? formatDate(value) : formatNumber.format(value);
    }
  }
  body.closest('.scroll').scrollTop = 0;
}

function switchFeed() {
  sortMenu.replaceChildren(...feeds[feedMenu.value].sorts.map((label) => new Option(label)));
  displayFeed();
}

async function fetchFeed(key) {
  const source = feeds[key];
  source.loading = true;
  source.error = '';
  showStatus(key);
  try {
    const response = await fetch(source.url, {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw Error('Source unavailable');
    const data = { ...source.parse(await response.text()), at: new Date().toISOString() };
    if (!validFeed(key, data)) throw Error('Incomplete data');
    source.data = data;
    try {
      localStorage.setItem('pip.feed.' + key, JSON.stringify(data));
    } catch {
      source.error = 'Browser storage unavailable.';
    }
  } catch {
    source.error = 'Refresh failed.';
  } finally {
    source.loading = false;
    showStatus(key);
    if (feedMenu.value === key) displayFeed();
  }
}

function dueForUpdate(data) {
  if (!data) return true;
  const daily = new Date();
  daily.setHours(8, 0, 0, 0);
  if (daily.getTime() > Date.now()) daily.setDate(daily.getDate() - 1);
  return Date.parse(data.at) < daily.getTime();
}

async function refreshFeeds(force = false) {
  if (refreshButton.disabled) return;
  refreshButton.disabled = true;
  byId('liveRefresh').disabled = true;
  byId('liveRefresh').textContent = 'Refreshing…';
  const due = feedKeys.filter((key) => force || dueForUpdate(feeds[key].data));
  await Promise.allSettled(due.map(fetchFeed));
  refreshButton.disabled = false;
  byId('liveRefresh').disabled = false;
  byId('liveRefresh').textContent = 'Refresh';
  if (due.length) document.dispatchEvent(new Event('pip-refresh'));
}

for (const key of feedKeys) {
  const snapshot = window['pip_' + key];
  if (validFeed(key, snapshot)) feeds[key].data = snapshot;
  try {
    const cached = JSON.parse(localStorage.getItem('pip.feed.' + key));
    if (
      validFeed(key, cached) &&
      (!feeds[key].data || Date.parse(cached.at) > Date.parse(feeds[key].data.at))
    )
      feeds[key].data = cached;
  } catch {
    feeds[key].error = 'Browser cache unavailable.';
  }
  showStatus(key);
}
feedMenu.onchange = switchFeed;
sortMenu.onchange = displayFeed;
searchBox.oninput = displayFeed;
refreshButton.onclick = () => refreshFeeds(true);
switchFeed();
refreshFeeds(true);
setInterval(() => refreshFeeds(), 3600000);
window.addEventListener('online', () => refreshFeeds(true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshFeeds();
});
