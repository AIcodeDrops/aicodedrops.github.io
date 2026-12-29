const palette = [
  '#235842',
  '#af532e',
  '#327587',
  '#78518b',
  '#8b6615',
  '#b23555',
  '#536e21',
  '#415198',
];
const form = byId('editForm');
const editor = byId('editor');
let editing;

const fields = [
  ['name', 'Provider'],
  ['model', 'Model'],
  ['cutoff', 'Knowledge cutoff', 'date'],
  ['prev', 'Previous cutoff', 'date'],
  ['mauMillions', 'Monthly users (millions)', 'number', 1],
  ['contextWindowK', 'Context (thousands of tokens)', 'number', 32],
  ['accessType', 'Access', 'select'],
  ['color', 'Chart color', 'color'],
  ['velocityScore', 'Velocity out of 100', 'number', 1, 100],
  ['apiAdoptionPct', 'API adoption (%)', 'number', 0, 100],
];
for (const [key, label, type = 'text', min, max] of fields) {
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  const input = document.createElement(type === 'select' ? 'select' : 'input');
  if (type === 'select') {
    for (const value of ['Proprietary', 'Hybrid', 'Open weights'])
      input.add(new Option(value, value));
  } else {
    input.type = type;
  }
  input.name = key;
  input.required = true;
  if (min !== undefined) input.min = min;
  if (max !== undefined) input.max = max;
  if (type === 'text') input.pattern = '.*\\S.*';
  wrapper.append(input);
  byId('fields').append(wrapper);
}

function ink(actor) {
  const index = DEFAULT_ACTORS.findIndex((item) => item.id === actor.id);
  return index >= 0 && DEFAULT_ACTORS[index].color === actor.color ? palette[index] : actor.color;
}

function editModel(actor) {
  editing = actor;
  byId('editTitle').textContent = actor ? 'Edit ' + actor.model : 'Add model';
  const values = actor
    ? { ...actor, color: ink(actor) }
    : {
        accessType: 'Proprietary',
        color: '#82532e',
        velocityScore: 80,
        apiAdoptionPct: 50,
      };
  for (const [key] of fields) form.elements[key].value = values[key] ?? '';
  form.elements.cutoff.max = new Date(TODAY).toISOString().slice(0, 10);
  form.elements.prev.max = form.elements.cutoff.value;
  editor.showModal();
}
form.elements.cutoff.oninput = () => (form.elements.prev.max = form.elements.cutoff.value);
byId('cancel').onclick = () => editor.close();
byId('add').onclick = () => editModel(null);
form.onsubmit = (event) => {
  event.preventDefault();
  const updated = editing ? { ...editing } : { id: crypto.randomUUID(), growthPct: 25 };
  for (const [key] of fields) {
    const input = form.elements[key];
    updated[key] = input.type === 'number' ? input.valueAsNumber : input.value.trim();
  }
  actors = editing
    ? actors.map((item) => (item === editing ? updated : item))
    : [...actors, updated];
  try {
    localStorage.setItem(storageKey, JSON.stringify(actors));
    byId('message').textContent = updated.model + ' · Model saved on this device.';
  } catch {
    byId('message').textContent =
      'Storage unavailable. Export your local models to keep this change.';
  }
  editor.close();
  if (!editing) document.querySelector('[data-page="ranking"]').click();
  render();
};

let question = 0;
let correct = 0;
const answers = document.querySelectorAll('[data-answer]');
function showQuestion() {
  byId('question').textContent = QUIZ_QUESTIONS[question].q;
  byId('score').textContent = 'Question ' + (question + 1) + '/5 · Score ' + correct + '/5';
  byId('feedback').textContent = '';
  byId('next').hidden = true;
  answers.forEach((button) => (button.disabled = false));
}
answers.forEach(
  (button) =>
    (button.onclick = () => {
      const item = QUIZ_QUESTIONS[question];
      const success = item.answer === button.dataset.answer;
      if (success) correct++;
      answers.forEach((choice) => (choice.disabled = true));
      byId('feedback').textContent = (success ? 'Correct! ' : 'Not quite. ') + item.explain;
      byId('score').textContent = 'Score ' + correct + '/5';
      byId('next').textContent = question === 4 ? 'Replay' : 'Next question';
      byId('next').hidden = false;
      byId('next').focus();
    }),
);
byId('next').onclick = () => {
  question = (question + 1) % QUIZ_QUESTIONS.length;
  if (!question) correct = 0;
  showQuestion();
  answers[0].focus();
};
showQuestion();

const plot = byId('plot');
function mark(tag, attributes, text, parent = plot) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

const wildlife = [
  ['Fox', 'paw'],
  ['Owl', 'bird'],
  ['Deer', 'hoof'],
  ['Bear', 'bear'],
  ['Hare', 'hare'],
  ['Squirrel', 'hare'],
  ['Badger', 'bear'],
  ['Wolf', 'paw'],
];
function animal(actor) {
  const index = actor.species;
  const [name, track] = wildlife[index % wildlife.length];
  return { name, track, index: index % wildlife.length };
}
const prints = {
  paw: 'M-3 3 Q0 -4 3 3 Q5 7 0 6 Q-5 7 -3 3 M-6 -1a1.3 2 0 1 0 2.6 0a1.3 2 0 1 0 -2.6 0 M-3 -4a1.3 2 0 1 0 2.6 0a1.3 2 0 1 0 -2.6 0 M0 -4a1.3 2 0 1 0 2.6 0a1.3 2 0 1 0 -2.6 0 M3 -1a1.3 2 0 1 0 2.6 0a1.3 2 0 1 0 -2.6 0',
  bird: 'M-1 6V1L-7 -4L-6 -5L-1 -2V-7H1V-2L6 -5L7 -4L1 1V6Z',
  hoof: 'M-1 -6Q-10 5 -2 6Z M1 -6Q10 5 2 6Z',
  bear: 'M-5 1Q0 -3 5 1L4 6H-4Z M-6 0v-4h2v4 M-3 -2v-4h2v4 M0 -2v-5h2v5 M3 -1v-4h2v4 M6 1v-3h2v3',
  hare: 'M-4 -7Q-9 4 -3 1Q0 -3 -4 -7 M4 -7Q9 4 3 1Q0 -3 4 -7 M-3 3h2v4h-2Z M1 2h2v4H1Z',
};
function footprint(parent, actor, x, y, color, size, step) {
  const turn = step % 2 ? 78 : 102;
  mark(
    'path',
    {
      d: prints[animal(actor).track],
      fill: color,
      transform: 'translate(' + x + ' ' + y + ') rotate(' + turn + ') scale(' + size + ')',
      'pointer-events': 'none',
    },
    null,
    parent,
  );
}

const navigation = document.querySelectorAll('[data-page]');
navigation.forEach(
  (button) =>
    (button.onclick = () => {
      for (const tab of navigation) {
        tab.setAttribute('aria-pressed', String(tab === button));
        byId(tab.dataset.page).hidden = tab !== button;
      }
      chartMotion.reset();
      if (!byId('live').hidden) renderLive();
    }),
);
function portrait(actor) {
  const { index, name } = animal(actor);
  const image = document.createElement('span');
  image.className = 'critter';
  image.title = name;
  image.style.backgroundPosition =
    ((index % 4) * 100) / 3 + '% ' + Math.floor(index / 4) * 100 + '%';
  return image;
}

function sprite(parent, actor, x, y, size) {
  const { index, name } = animal(actor);
  const frame = mark(
    'svg',
    {
      x: x - size / 2,
      y: y - size / 2,
      width: size,
      height: size,
      overflow: 'hidden',
      viewBox: [index % 4, Math.floor(index / 4), 1, 1].join(' '),
      'pointer-events': 'none',
      'aria-label': name,
    },
    undefined,
    parent,
  );
  mark('image', { href: 'animals.png', width: 4, height: 2 }, undefined, frame);
  return frame;
}

// One row per species in wildlife order.
const gaits = [
  { cycles: 19, lift: 0.045, poses: [1, 0, 3, 2] }, // fox trot
  { cycles: 12, lift: 0.15, poses: [0, 1, 2, 3], flight: true },
  { cycles: 13, lift: 0.16, poses: [1, 0, 3, 2], leap: true },
  { cycles: 9, lift: 0.025, poses: [1, 0, 3, 2] },
  { cycles: 11, lift: 0.25, poses: [1, 0, 2, 3], leap: true },
  { cycles: 23, lift: 0.085, poses: [1, 0, 3, 2] },
  { cycles: 14, lift: 0.03, poses: [1, 0, 3, 2] },
  { cycles: 16, lift: 0.055, poses: [1, 0, 3, 2] },
];

function stride(track, progress) {
  const { gait, figure, species, size } = track;
  const time = progress * gait.cycles;
  const phase = time - Math.floor(time);
  const pose = gait.poses[Math.floor(phase * 4)];
  figure.setAttribute('viewBox', [pose, species % 4, 1, 1].join(' '));
  if (gait.leap) {
    // Start on the ground, then push off and land.
    const airborne = Math.max(0, (phase - 0.18) / 0.82);
    return {
      distance: (Math.floor(time) + airborne) / gait.cycles,
      height: 4 * airborne * (1 - airborne) * size * gait.lift,
    };
  }
  const angle = phase * Math.PI * (gait.flight ? 1 : 2);
  return { distance: progress, height: size * gait.lift * Math.sin(angle) ** 2 };
}

function motionControls(canvas) {
  const controls = document.createElement('div');
  controls.className = 'motion';
  controls.hidden = true;
  const toggle = document.createElement('button');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.max = 1000;
  slider.setAttribute('aria-label', 'Animal progress');
  const finish = document.createElement('button');
  finish.textContent = 'Show all';
  controls.append(toggle, slider, finish);
  canvas.parentElement.before(controls);
  const tracks = [];
  let frame = 0;
  let progress = 0;
  const duration = 8500;

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    toggle.textContent = progress === 1 ? 'Replay' : 'Resume';
  }

  function position(value) {
    progress = value;
    slider.value = Math.round(progress * 1000);
    for (const track of tracks) {
      const { path, mask, walker, size } = track;
      const { distance, height } = stride(track, progress);
      const last = path[path.length - 1];
      const x = path[0][0] + (last[0] - path[0][0]) * distance;
      const right = path.findIndex((point) => point[0] >= x);
      let y = last[1];
      if (right === 0) y = path[0][1];
      if (right > 0) {
        const [x0, y0] = path[right - 1];
        const [x1, y1] = path[right];
        y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
      mask.setAttribute('width', progress === 1 ? 920 : x);
      const offset = 0;
      walker.setAttribute('transform', 'translate(' + x + ' ' + (y - offset - height) + ')');
    }
  }

  function start() {
    if (progress === 1) position(0);
    const startTime = performance.now() - progress * duration;
    toggle.textContent = 'Pause';
    function tick(time) {
      position(Math.max(0, Math.min(1, (time - startTime) / duration)));
      if (progress === 1) pause();
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  toggle.onclick = () => (frame ? pause() : start());
  slider.oninput = () => {
    position(slider.valueAsNumber / 1000);
    pause();
  };
  finish.onclick = () => {
    position(1);
    pause();
  };

  return {
    reset() {
      pause();
      tracks.length = 0;
      controls.hidden = true;
    },
    track(actor, path, size, onSelect) {
      const id = canvas.id + '-trail-' + tracks.length;
      const clip = mark('clipPath', { id }, undefined, canvas);
      const mask = mark('rect', { width: 0, height: 420 }, undefined, clip);
      const trail = mark(
        'g',
        { 'clip-path': 'url(#' + id + ')', 'pointer-events': 'none' },
        undefined,
        canvas,
      );
      const walker = mark('g', { 'pointer-events': 'none' }, undefined, canvas);
      const species = animal(actor).index;
      const figure = mark(
        'svg',
        {
          x: -size / 2,
          y: -size / 2,
          width: size,
          height: size,
          overflow: 'hidden',
          viewBox: [0, species % 4, 1, 1].join(' '),
        },
        undefined,
        walker,
      );
      mark(
        'image',
        { href: species < 4 ? 'gaits-1.png' : 'gaits-2.png', width: 4, height: 4 },
        undefined,
        figure,
      );
      if (onSelect) {
        mark(
          'rect',
          {
            x: -size / 2,
            y: -size / 2,
            width: size,
            height: size,
            fill: 'transparent',
            'pointer-events': 'all',
            cursor: 'pointer',
          },
          undefined,
          walker,
        );
        walker.onclick = onSelect;
      }
      tracks.push({ path, mask, walker, size, figure, species, gait: gaits[species] });
      return trail;
    },
    play() {
      if (!tracks.length) return;
      controls.hidden = false;
      for (const { walker } of tracks) canvas.append(walker);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish.click();
      else {
        position(0);
        start();
      }
    },
  };
}
const chartMotion = motionControls(plot);
