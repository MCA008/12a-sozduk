'use strict';

const $ = id => document.getElementById(id);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

function fillPic(node, w) {
  node.replaceChildren();
  node.hidden = !w.pic;
  if (!w.pic) return node;
  if (/\.(jpe?g|png|gif|webp|svg)$/i.test(w.pic)) {
    const img = el('img');
    img.src = w.pic;
    img.alt = w.word;
    node.append(img);
  } else {
    node.textContent = w.pic;
    node.setAttribute('aria-hidden', 'true');
  }
  return node;
}

const meaning = w => w.mean || 'Мааниси али жазыла элек.';
const letterOf = w => w.word[0].toUpperCase();

function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* Күндүн сөзү: ар күнү кийинки сөз */
function renderToday(words) {
  const d = new Date();
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const w = words[day % words.length];
  $('today').replaceChildren(
    el('h2', '', 'Бүгүнкү сөз'),
    fillPic(el('p', 'pic'), w),
    el('p', 'word', w.word),
    el('p', 'mean', meaning(w)),
    ...(w.pen ? [el('p', 'pen', w.pen)] : [])
  );
}

/* Сөздөрдүн тизмеси */
function renderList(words) {
  const q = fold($('q').value.trim());
  const found = !q ? words : words
    .filter(w => fold([w.word, w.mean, w.ex].join(' ')).includes(q))
    .sort((a, b) => fold(b.word).includes(q) - fold(a.word).includes(q));

  const seen = new Set();
  $('list').replaceChildren(...found.map(w => {
    const row = el('article', 'entry');
    const letter = letterOf(w);
    if (!seen.has(letter)) {
      seen.add(letter);
      row.id = 'tamga-' + (ALPHABET.indexOf(letter.toLowerCase()) + 1);
    }
    const side = el('div', 'side');
    side.append(fillPic(el('p', 'pic'), w), el('h3', '', w.word));
    if (w.kind) side.append(el('p', 'kind', w.kind));
    const main = el('div', 'main');
    main.append(el('p', 'mean', meaning(w)));
    if (w.ex) {
      const ex = el('div', 'ex');
      ex.append(...w.ex.split('\n').map(t => el('p', '', t)));
      main.append(ex);
    }
    if (w.pen) main.append(el('p', 'pen', w.pen));
    if (w.by) main.append(el('p', 'by', 'Сөздүн автору: ' + w.by));
    row.append(side, main);
    return row;
  }));
  if (!found.length) $('list').append(el('p', 'empty', 'Мындай сөз жок. Башкача жазып көр же классташтарыңдан сура.'));

  $('letters').hidden = !!q;
  $('letters').replaceChildren(...[...seen].map(l => {
    const a = el('a', '', l);
    a.href = '#tamga-' + (ALPHABET.indexOf(l.toLowerCase()) + 1);
    return a;
  }));
}

/* Текшерүү иши */
const GRADES = {
  5: 'Азаматсың! Чыныгы 12-«А» экенсиң.',
  4: 'Жакшы. Тыныгууда дагы бир кайтала.',
  3: 'Үч. Бирок көзүң окуп жаткандай көрүндү.',
  2: 'Эртең ата-энең менен кел.'
};

function setupQuiz(words) {
  const box = $('quiz');
  const pool = words.filter(w => w.mean);
  if (pool.length < 4) {
    box.replaceChildren(el('p', 'lead', 'Текшерүү иши үчүн сөздүктө кеминде төрт сөз болушу керек.'));
    return;
  }
  const button = (text, fn) => {
    const b = el('button', 'btn', text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };

  function start() {
    const items = shuffle(pool).slice(0, 5);
    let i = 0, right = 0;
    const ask = () => {
      const w = items[i];
      const opts = shuffle([w, ...shuffle(pool.filter(x => x !== w)).slice(0, 3)]);
      const grid = el('div', 'opts');
      const note = el('div');
      note.setAttribute('aria-live', 'polite');
      const question = el('p', 'ask', w.mean);
      question.tabIndex = -1;
      grid.append(...opts.map(o => {
        const b = el('button', '', o.word);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (o === w) right++;
          [...grid.children].forEach((c, n) => {
            c.disabled = true;
            if (opts[n] === w) c.classList.add('right');
          });
          if (o !== w) b.classList.add('wrong');
          i++;
          const next = button(i < items.length ? 'Кийинки суроо' : 'Бааны көрүү', i < items.length ? ask : finish);
          note.append(el('p', 'step', o === w ? 'Туура!' : 'Жок, туура жообу: ' + w.word), next);
          next.focus();
        });
        return b;
      }));
      box.replaceChildren(el('p', 'step', `${i + 1}-суроо, баары ${items.length}`), question, grid, note);
      question.focus({ preventScroll: true });
    };
    const finish = () => {
      const share = right / items.length;
      const grade = share === 1 ? 5 : share >= .75 ? 4 : share >= .5 ? 3 : 2;
      const card = el('div', 'result');
      card.append(el('span', 'grade', String(grade)), el('p', '', `Туура жооп: ${right}, баары ${items.length}`), el('p', 'pen', GRADES[grade]));
      const again = button('Кайра тапшыруу', start);
      const row = el('div');
      row.append(again);
      box.replaceChildren(card, row);
      again.focus({ preventScroll: true });
    };
    ask();
  }

  box.replaceChildren(
    el('p', 'lead', 'Мааниси берилет, сөзүн табасың. Көчүрүүгө болбойт, бирок мугалим көрбөй калышы мүмкүн.'),
    button('Ишти баштоо', start)
  );
}

/* Экран режими: адегенде сөз, анан мааниси. Доскада же телевизордо көрсөтүүгө. */
function setupShow(words) {
  const THINK = 4000, READ = 9000;
  const dlg = $('show');
  let order = [], i = 0, open = false, paused = false, timer;

  const wait = () => {
    clearTimeout(timer);
    if (!paused) timer = setTimeout(open ? next : reveal, open ? READ : THINK);
  };
  const draw = () => {
    const w = order[i];
    fillPic($('s-pic'), w);
    $('s-word').textContent = w.word;
    $('s-word').classList.toggle('long', w.word.length > 11);
    $('s-mean').textContent = meaning(w);
    $('s-pen').textContent = w.pen || '';
    $('s-answer').hidden = !open;
    $('s-ask').hidden = open;
    wait();
  };
  const reveal = () => { open = true; draw(); };
  const next = () => {
    if (!open) return reveal();
    i = (i + 1) % order.length; open = false; draw();
  };
  const prev = () => { i = (i - 1 + order.length) % order.length; open = false; draw(); };
  const setPaused = v => {
    paused = v;
    $('s-pause').textContent = v ? 'Улантуу' : 'Токтотуу';
    wait();
  };

  $('open-show').addEventListener('click', () => {
    order = shuffle(words); i = 0; open = false;
    dlg.showModal();
    setPaused(false);
    draw();
    $('s-next').focus();
    document.documentElement.requestFullscreen?.().catch(() => {});
  });
  $('s-next').addEventListener('click', next);
  $('s-prev').addEventListener('click', prev);
  $('s-pause').addEventListener('click', () => setPaused(!paused));
  $('s-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => {
    clearTimeout(timer);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  });
}

async function loadText() {
  const inline = $('sozdor-text');
  if (inline) return inline.textContent;
  const r = await fetch('sozdor.txt', { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.text();
}

loadText().then(text => {
  const words = parse(text);
  if (!words.length) {
    for (const id of ['today', 'test', 'open-show']) $(id).hidden = true;
    $('list').replaceChildren(el('p', 'empty', 'Сөздүк азырынча бош. Биринчи сөз жакында кошулат.'));
    return;
  }
  $('sample').hidden = !words.some(w => w.sample);
  $('count').textContent = `Сөздүктө азыр ${words.length} сөз бар.`;
  renderToday(words);
  renderList(words);
  $('q').addEventListener('input', () => renderList(words));
  setupQuiz(words);
  setupShow(words);
}).catch(err => {
  console.error(err);
  $('today').hidden = true;
  $('test').hidden = true;
  $('open-show').hidden = true;
  $('list').replaceChildren(el('p', 'empty', 'Сөздөр жүктөлгөн жок. Баракты жаңыртып көр. Кайталанса, sozdor.txt файлын текшер.'));
});
