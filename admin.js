'use strict';

const $ = id => document.getElementById(id);
const KEY = '12a-token';
const API = `https://api.github.com/repos/${REPO.owner}/${REPO.name}/contents/sozdor.txt`;
const INPUTS = { word: 'f-word', mean: 'f-mean', ex: 'f-ex', pen: 'f-pen', pic: 'f-pic', kind: 'f-kind', by: 'f-by' };

let token = null, editing = null;

const store = {
  get() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY); } catch { return null; } },
  set(v, keep) { try { (keep ? localStorage : sessionStorage).setItem(KEY, v); } catch { /* сактай албаса, кийинки жолу кайра сурайт */ } },
  clear() { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* сакталган эмес */ } }
};

function say(text, bad = false) {
  $('msg').textContent = text;
  $('msg').hidden = !text;
  $('msg').classList.toggle('bad', bad);
  if (text) $('msg').scrollIntoView({ block: 'nearest' });
}

class ApiError extends Error {
  constructor(status, text) { super(text); this.status = status; }
}

async function api(method, body) {
  let r;
  try {
    r = await fetch(method === 'GET' ? `${API}?ref=${encodeURIComponent(REPO.branch)}` : API, {
      method,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: body && JSON.stringify(body)
    });
  } catch {
    throw new ApiError(0, 'GitHub менен байланыш жок. Интернетти текшерип, кайра аракет кыл.');
  }
  if (r.ok) return r.json();
  throw new ApiError(r.status, {
    401: 'Ачкыч туура эмес же мөөнөтү бүткөн. Жаңысын түзүп, кайра кир.',
    403: 'Бул ачкычтын жазууга укугу жок. Contents: Read and write уруксатын бер.',
    404: `Ачкыч ${REPO.owner}/${REPO.name} репозиторийин көрбөй жатат. Repository access тандоосун текшер.`,
    409: 'Файл азыр эле өзгөрдү. Кайра сактап көр.'
  }[r.status] || `GitHub ката кайтарды (${r.status}). Бир аздан кийин кайра аракет кыл.`);
}

const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
const encode = text => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''));

async function read() {
  const f = await api('GET');
  return { text: decode(f.content), sha: f.sha };
}

// Ар дайым эң акыркы файлды алып, ошого гана өзгөртүү киргизет: башканын сөзү жоголбойт.
async function change(message, edit) {
  for (let attempt = 0; ; attempt++) {
    const { text, sha } = await read();
    const next = edit(text);
    try {
      await api('PUT', { message, content: encode(next), sha, branch: REPO.branch });
      return next;
    } catch (e) {
      if (e.status !== 409 || attempt >= 2) throw e;
    }
  }
}

async function run(message, edit, done) {
  const controls = [...document.querySelectorAll('#panel button')];
  controls.forEach(b => { b.disabled = true; });
  say('Сакталып жатат…');
  try {
    render(await change(message, edit));
    say(done + ' Сайтта бир-эки мүнөттө көрүнөт.');
    return true;
  } catch (e) {
    say(e.message, true);
    return false;
  } finally {
    controls.forEach(b => { b.disabled = false; });
  }
}

// Өчүрүү эки басууну талап кылат.
function twoStep(button, ask, action) {
  const label = button.textContent;
  let armed = false;
  const reset = () => { armed = false; button.textContent = label; button.classList.remove('danger'); };
  button.addEventListener('click', () => {
    if (armed) { reset(); action(); return; }
    armed = true;
    button.textContent = ask;
    button.classList.add('danger');
  });
  button.addEventListener('blur', reset);
}

function render(text) {
  const words = parse(text);
  $('total').textContent = `Сөздүктө ${words.length} сөз бар`;
  $('drop-samples').hidden = !words.some(w => w.sample);
  $('words').replaceChildren(...words.map(w => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = w.word + (w.sample ? ' (үлгү)' : '');
    const edit = document.createElement('button');
    edit.type = 'button'; edit.className = 'btn'; edit.textContent = 'Оңдоо';
    edit.setAttribute('aria-label', 'Оңдоо: ' + w.word);
    edit.addEventListener('click', () => fill(w));
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn'; del.textContent = 'Өчүрүү';
    twoStep(del, 'Чын элеби?', async () => {
      if (await run('Сөз өчүрүлдү: ' + w.word, t => dropWord(t, w.word), `«${w.word}» өчүрүлдү.`) && editing === w.word) fill(null);
    });
    li.append(name, edit, del);
    return li;
  }));
}

function fill(w) {
  editing = w ? w.word : null;
  for (const [key, id] of Object.entries(INPUTS)) $(id).value = w?.[key] || '';
  $('form-title').textContent = w ? 'Сөздү оңдоо' : 'Жаңы сөз';
  $('cancel').hidden = !w;
  if (w) { say(''); $('f-word').focus(); }
}

async function enter() {
  say('Сөздөр жүктөлүп жатат…');
  try {
    const { text } = await read();
    render(text);
    say('');
    $('login').hidden = true;
    $('panel').hidden = $('logout').hidden = false;
    return true;
  } catch (e) {
    if (e.status === 401) store.clear();
    say(e.message, true);
    $('login').hidden = false;
    return false;
  }
}

$('repo-name').textContent = REPO.name;

$('login').addEventListener('submit', async e => {
  e.preventDefault();
  token = $('token').value.trim();
  if (await enter()) {
    store.set(token, $('remember').checked);
    $('token').value = '';
  }
});

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const w = Object.fromEntries(Object.entries(INPUTS).map(([key, id]) => [key, $(id).value.trim()]));
  if (!w.word || !w.mean) { say('Сөздү жана маанисин жаз.', true); return; }
  const old = editing;
  if (await run((old ? 'Сөз оңдолду: ' : 'Сөз кошулду: ') + w.word, t => putWord(t, old, w), `«${w.word}» сакталды.`)) {
    fill(null);
    $('f-word').focus();
  }
});

$('cancel').addEventListener('click', () => fill(null));
twoStep($('drop-samples'), 'Чын элеби? Баары өчөт', () => run('Үлгү сөздөр өчүрүлдү', dropSamples, 'Үлгү сөздөр өчүрүлдү.'));
$('logout').addEventListener('click', () => { store.clear(); location.reload(); });

token = store.get();
if (token) enter(); else $('login').hidden = false;
