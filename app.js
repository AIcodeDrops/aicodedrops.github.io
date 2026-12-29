const DEFAULT_ACTORS = [
  {
    id: 'openai',
    name: 'OpenAI',
    model: 'GPT-5 / o3',
    cutoff: '2025-10-01',
    prev: '2024-10-01',
    color: '#00f0ff',
    mauMillions: 420,
    contextWindowK: 1000,
    accessType: 'Proprietary',
    velocityScore: 94,
    apiAdoptionPct: 88,
    growthPct: 24,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    model: 'Claude 4 / Sonnet',
    cutoff: '2025-07-01',
    prev: '2024-10-01',
    color: '#ffb000',
    mauMillions: 85,
    contextWindowK: 500,
    accessType: 'Proprietary',
    velocityScore: 86,
    apiAdoptionPct: 76,
    growthPct: 38,
  },
  {
    id: 'google',
    name: 'Google',
    model: 'Gemini 2.5 / 3',
    cutoff: '2025-11-01',
    prev: '2025-01-01',
    color: '#00ff9d',
    mauMillions: 650,
    contextWindowK: 2000,
    accessType: 'Hybrid',
    velocityScore: 92,
    apiAdoptionPct: 72,
    growthPct: 29,
  },
  {
    id: 'meta',
    name: 'Meta',
    model: 'Llama 4',
    cutoff: '2025-03-01',
    prev: '2024-03-01',
    color: '#ff55aa',
    mauMillions: 520,
    contextWindowK: 1000,
    accessType: 'Open weights',
    velocityScore: 81,
    apiAdoptionPct: 61,
    growthPct: 21,
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    model: 'Mistral Large 2+',
    cutoff: '2025-02-01',
    prev: '2024-07-01',
    color: '#a855f7',
    mauMillions: 28,
    contextWindowK: 256,
    accessType: 'Hybrid',
    velocityScore: 78,
    apiAdoptionPct: 47,
    growthPct: 31,
  },
  {
    id: 'xai',
    name: 'xAI',
    model: 'Grok 3',
    cutoff: '2025-09-01',
    prev: '2024-11-01',
    color: '#f97316',
    mauMillions: 140,
    contextWindowK: 1000,
    accessType: 'Hybrid',
    velocityScore: 89,
    apiAdoptionPct: 42,
    growthPct: 46,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    model: 'DeepSeek R1 / V3',
    cutoff: '2025-04-01',
    prev: '2024-07-01',
    color: '#38bdf8',
    mauMillions: 195,
    contextWindowK: 128,
    accessType: 'Open weights',
    velocityScore: 91,
    apiAdoptionPct: 68,
    growthPct: 54,
  },
  {
    id: 'qwen',
    name: 'Qwen',
    model: 'Qwen 2.5 / 3',
    cutoff: '2025-06-01',
    prev: '2024-09-01',
    color: '#facc15',
    mauMillions: 160,
    contextWindowK: 1000,
    accessType: 'Open weights',
    velocityScore: 88,
    apiAdoptionPct: 55,
    growthPct: 35,
  },
];

function computeCompositeScore(actor, lag) {
  const freshnessScore = Math.max(0, Math.min(100, 100 - lag / 7.3));
  const adoptionScore = Math.max(0, Math.min(100, (actor.mauMillions / 700) * 100));
  return Math.round(
    freshnessScore * 0.45 + adoptionScore * 0.35 + (actor.apiAdoptionPct ?? 50) * 0.2,
  );
}

function getSortedActors() {
  const enriched = actors.map((actor, index) => {
    const lag = diffDays(parseDate(actor.cutoff), TODAY);
    const gap = diffDays(parseDate(actor.prev), parseDate(actor.cutoff));
    const composite = computeCompositeScore(actor, lag);
    return { actor, index, lag, gap, composite };
  });
  if (currentSort === 'name')
    return enriched.sort((a, b) => a.actor.model.localeCompare(b.actor.model, 'en'));
  if (currentSort === 'newest') return enriched.sort((a, b) => a.lag - b.lag);
  if (currentSort === 'oldest') return enriched.sort((a, b) => b.lag - a.lag);
  if (currentSort === 'mau')
    return enriched.sort((a, b) => (b.actor.mauMillions || 0) - (a.actor.mauMillions || 0));
  if (currentSort === 'composite') return enriched.sort((a, b) => b.composite - a.composite);
  if (currentSort === 'api')
    return enriched.sort((a, b) => (b.actor.apiAdoptionPct || 0) - (a.actor.apiAdoptionPct || 0));
  return enriched.sort((a, b) => a.gap - b.gap);
}

const QUIZ_QUESTIONS = [
  {
    q: 'You want the final score of last night’s Champions League match.',
    answer: 'rag',
    explain: 'Check a current sports source for the result.',
  },
  {
    q: 'You want a funny poem about an astronaut cat who loves pizza.',
    answer: 'gpt',
    explain: 'The model can invent a poem from your prompt.',
  },
  {
    q: 'Your next math test is listed in a PDF on your school portal. When is it?',
    answer: 'rag',
    explain: 'The model needs access to the PDF to find the test date.',
  },
  {
    q: 'You want to translate a sentence into French or summarize text you just pasted.',
    answer: 'gpt',
    explain: 'Your prompt already contains the text the model needs.',
  },
  {
    q: 'A doctor needs the exact dosage listed in an official drug leaflet published this month.',
    answer: 'rag',
    explain: 'Retrieve the latest official leaflet and verify the relevant passage.',
  },
];
const byId = (id) => document.getElementById(id);
const scene = byId('scene');
const sceneToggle = byId('sceneToggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sceneAnimations = [];
const sceneDuration = 8200;

// Each column contains four successive poses. Blend only the moving parts.
function animatePart(part, cues) {
  const position = (pose) => (pose < 4 ? '0%' : '100%') + ' ' + ((pose % 4) * 100) / 3 + '%';
  const base = document.createElement('span');
  base.className = 'pose ' + part;
  const overlay = base.cloneNode();
  scene.append(base, overlay);
  const frames = [];
  const fades = [];
  let previous = 0;
  for (const [time, pose, blend] of cues) {
    const offset = time / sceneDuration;
    const end = (time + blend) / sceneDuration;
    frames.push({ offset, backgroundPosition: position(previous), easing: 'steps(1,end)' });
    fades.push({ offset, backgroundPosition: position(pose), opacity: 0 });
    fades.push({ offset: end, backgroundPosition: position(pose), opacity: 1 });
    frames.push({ offset: end, backgroundPosition: position(pose), easing: 'steps(1,end)' });
    fades.push({ offset: end, backgroundPosition: position(pose), opacity: 0 });
    previous = pose;
  }
  const options = { duration: sceneDuration, iterations: Infinity };
  sceneAnimations.push(base.animate(frames, options), overlay.animate(fades, options));
}

animatePart('wolf', [
  [0, 0, 1],
  [940, 1, 65],
  [1210, 0, 75],
  [1600, 1, 65],
  [1880, 2, 70],
  [2110, 3, 90],
  [2250, 4, 65],
  [2380, 5, 85],
  [2500, 6, 75],
  [3060, 7, 130],
  [4170, 6, 125],
  [4780, 5, 75],
  [4910, 4, 75],
  [5030, 3, 80],
  [5190, 2, 90],
  [5580, 1, 75],
  [5800, 0, 80],
]);
function hideAndPeek(part, hide, peek) {
  animatePart(part, [
    [0, 0, 1],
    [hide, 2, 55],
    [hide + 85, 4, 55],
    [hide + 160, 5, 45],
    [hide + 235, 6, 45],
    [peek, 5, 80],
    [peek + 280, 4, 90],
    [peek + 640, 2, 95],
    [peek + 950, 0, 95],
  ]);
}
hideAndPeek('rabbit', 2030, 5980);
hideAndPeek('squirrel', 2140, 6430);

function playScene(playing) {
  for (const animation of sceneAnimations) {
    if (playing) animation.play();
    else animation.pause();
  }
  sceneToggle.textContent = playing ? 'Pause' : 'Play';
  sceneToggle.setAttribute('aria-label', playing ? 'Pause banner' : 'Play banner');
}
sceneToggle.onclick = () => playScene(sceneAnimations[0].playState !== 'running');
reducedMotion.onchange = () => playScene(!reducedMotion.matches);
playScene(!reducedMotion.matches);

const guide = byId('guide');
let resumeScene = false;
byId('askPip').onclick = () => {
  resumeScene = sceneAnimations[0].playState === 'running';
  playScene(false);
  guide.showModal();
};
guide.onclose = () => {
  if (resumeScene) playScene(true);
  byId('askPip').focus({ preventScroll: true });
};

const storageKey = 'pip.models.v1';
let actors = DEFAULT_ACTORS;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved) && saved.length) {
    const legacyAccess = new Map([
      ['Propriétaire', 'Proprietary'],
      ['Hybride', 'Hybrid'],
      ['Open-Weights', 'Open weights'],
    ]);
    actors = saved.map((item) => ({
      ...item,
      accessType: legacyAccess.get(item.accessType) ?? item.accessType,
    }));
  }
} catch {
  byId('message').textContent = 'Local storage unavailable. Export your models to keep a copy.';
}
const sort = document.querySelector('#sort');
const rows = document.querySelector('#rows');
const sheet = document.querySelector('#sheet');
const now = new Date();
const TODAY = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const parseDate = (value) => Date.parse(value);
const diffDays = (start, end) => Math.round((end - start) / 86400000);
const formatDate = (value) => new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC' });
let currentSort = 'newest';

function inspect({ actor, lag }) {
  byId('correct').onclick = () => {
    sheet.close();
    editModel(actor);
  };
  document.querySelector('#sheetTitle').textContent = actor.model;
  const message =
    lag > 550
      ? 'Pip spotted an old cutoff. Check the provider for a newer date.'
      : 'This cutoff is within the 550-day threshold.';
  document.querySelector('#reason').textContent =
    'Knowledge cutoff ' + formatDate(actor.cutoff) + ' (' + lag + ' days). ' + message;
  document.querySelector('#details').textContent =
    actor.name +
    ' · ' +
    actor.accessType +
    ' · Context window of ' +
    actor.contextWindowK +
    'K tokens. Previous cutoff was ' +
    formatDate(actor.prev) +
    '.';
  sheet.showModal();
}

function render() {
  currentSort = sort.value;
  const sorted = getSortedActors();
  rows.replaceChildren();
  sorted.forEach((item, index) => {
    const { actor, lag, gap, composite } = item;
    const row = rows.insertRow();
    const edit = document.createElement('button');
    edit.textContent = 'Edit';
    edit.setAttribute('aria-label', 'Edit ' + actor.model);
    edit.onclick = () => editModel(actor);
    row.insertCell().append(edit);
    row.insertCell().textContent = String(index + 1).padStart(2, '0');
    const model = row.insertCell();
    model.textContent = actor.model;
    const publisher = document.createElement('small');
    publisher.textContent = actor.name;
    model.append(publisher);
    row.insertCell().textContent = formatDate(actor.cutoff);
    const button = document.createElement('button');
    if (lag > 550) {
      button.className = 'warn';
      button.innerHTML =
        '<svg class="drop" viewBox="0 0 20 26" aria-hidden="true"><path d="M10 1C9 7 2 14 2 18a8 8 0 0 0 16 0c0-5-7-12-8-17Z"/></svg>';
    }
    button.append(lag + ' d ›');
    button.setAttribute('aria-label', actor.model + ', ' + lag + ' days, open model details');
    button.addEventListener('click', () => inspect(item));
    row.insertCell().append(button);
    row.insertCell().textContent = actor.mauMillions + ' M';
    row.insertCell().textContent = actor.apiAdoptionPct + ' %';
    row.insertCell().textContent = gap + ' d';
    row.insertCell().textContent = composite + '/100';
  });
  const alerts = sorted.filter((item) => item.lag > 550).length;
  document.querySelector('#status').textContent =
    sorted.length + ' models · ' + alerts + ' to review · ' + sort.selectedOptions[0].textContent;
}

document.querySelector('#export').addEventListener('click', () => {
  const data = getSortedActors().map(({ actor, lag, gap, composite }) => ({
    ...actor,
    lag,
    gap,
    composite,
  }));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  link.download = 'pip-local-models.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
sort.addEventListener('change', render);
render();
