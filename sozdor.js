'use strict';

/* sozdor.txt файлын окуу жана жазуу. Сайт да, админ панель да ушуну колдонот. */

const ALPHABET = 'абвгдеёжзийклмнңоөпрстуүфхцчшщъыьэюя';

// Издөөдө ө/ү/ң ордуна о/у/н жазса да табылсын.
const fold = s => s.toLowerCase().replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ң/g, 'н').replace(/ё/g, 'е');

const FIELDS = { түрү: 'kind', сүрөт: 'pic', маани: 'mean', мисал: 'ex', мугалим: 'pen', автор: 'by' };
const FOLDED = Object.fromEntries(Object.entries(FIELDS).map(([k, v]) => [fold(k), v]));

function fieldOf(line) {
  const m = line.match(/^([^\s:]+)\s*:\s*(.*)$/);
  const key = m && FOLDED[fold(m[1])];
  return key ? [key, m[2]] : null;
}

// Файлды баш жагына жана ар бир сөздүн бөлүгүнө ажыратат.
function split(text) {
  const parts = [[]];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim().startsWith('=')) parts.push([]);
    parts[parts.length - 1].push(line);
  }
  const [head, ...blocks] = parts.map(p => p.join('\n').trim());
  return { head, blocks };
}

function parseBlock(block) {
  const [first, ...rest] = block.split('\n');
  const w = { word: first.trim().replace(/^=+\s*/, '') };
  let field = null;
  for (const raw of rest) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) { w.sample = true; continue; }
    const f = fieldOf(line);
    if (f) { field = f[0]; w[field] = f[1]; }
    else if (field) w[field] += '\n' + line;
  }
  return w;
}

function parse(text) {
  return split(text).blocks.map(parseBlock).filter(w => w.word).sort((a, b) => compare(a.word, b.word));
}

function compare(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = ALPHABET.indexOf(a[i]) - ALPHABET.indexOf(b[i]);
    if (d) return d;
  }
  return a.length - b.length;
}

function writeBlock(w) {
  const out = ['= ' + w.word.replace(/\s+/g, ' ').trim()];
  for (const [label, key] of Object.entries(FIELDS)) {
    const lines = (w[key] || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) continue;
    out.push(label + ': ' + lines[0]);
    // Белги менен башталган сапты файл башкача окубасын.
    for (const l of lines.slice(1)) out.push(/^[=#@]/.test(l) || fieldOf(l) ? '— ' + l : l);
  }
  return out.join('\n');
}

const sameWord = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const join = (head, blocks) => [head, ...blocks].filter(Boolean).join('\n\n') + '\n';

// oldWord бош болсо, жаңы сөз кошулат.
function putWord(text, oldWord, w) {
  const { head, blocks } = split(text);
  const at = name => blocks.findIndex(b => sameWord(parseBlock(b).word, name));
  const i = oldWord ? at(oldWord) : -1;
  if (oldWord && i < 0) throw new Error('Бул сөздү башка бирөө өчүрүп же атын өзгөртүп салыптыр. Тизмени жаңырт.');
  const clash = at(w.word);
  if (clash >= 0 && clash !== i) throw new Error('Мындай сөз сөздүктө бар. Ошону оңдосоң болот.');
  if (i < 0) blocks.push(writeBlock(w)); else blocks[i] = writeBlock(w);
  return join(head, blocks);
}

function dropWord(text, word) {
  const { head, blocks } = split(text);
  return join(head, blocks.filter(b => !sameWord(parseBlock(b).word, word)));
}

function dropSamples(text) {
  const { head, blocks } = split(text);
  return join(head, blocks.filter(b => !parseBlock(b).sample));
}
