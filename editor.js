const ed = document.getElementById('text');
const bar = document.getElementById('toolbar');
const MARK = '<!--html-->';
const STYLES = ['color','background-color','font-family','font-size','font-weight','font-style','text-decoration','text-decoration-line','text-align','line-height','margin-left'];

// Onner lekha HTML dekhanor age porishkar kora (XSS theke bachte)
function clean(html) {
  const box = DOMPurify.sanitize(html, { RETURN_DOM: true, FORBID_TAGS: ['style','form','input','button','textarea','select'] });
  box.querySelectorAll('[style]').forEach(el => {
    const keep = STYLES.map(p => [p, el.style.getPropertyValue(p)]).filter(x => x[1]);
    el.removeAttribute('style');
    keep.forEach(([p, v]) => el.style.setProperty(p, v));
  });
  box.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
  return box.innerHTML;
}
const getContent = () => MARK + ed.innerHTML;
const setContent = s => {
  if (s.startsWith(MARK)) ed.innerHTML = clean(s.slice(MARK.length));
  else ed.textContent = s;
};
const isEmpty = () => !ed.textContent.trim() && !ed.querySelector('img,hr');

let saved;
document.addEventListener('selectionchange', () => {
  const s = getSelection();
  if (s.rangeCount && ed.contains(s.anchorNode)) { saved = s.getRangeAt(0).cloneRange(); mark(); }
});
function restore() {
  ed.focus();
  if (saved) { getSelection().removeAllRanges(); getSelection().addRange(saved); }
}
function run(cmd, value = null, css = false) {
  restore();
  document.execCommand('styleWithCSS', false, css);
  document.execCommand(cmd, false, value);
  changed();
}
const changed = () => ed.dispatchEvent(new Event('input'));
function mark() {
  bar.querySelectorAll('[data-cmd]').forEach(b => {
    if (!['undo','redo','indent','outdent','removeFormat','insertHorizontalRule'].includes(b.dataset.cmd))
      b.classList.toggle('on', document.queryCommandState(b.dataset.cmd));
  });
}
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

const actions = {
  code() { restore(); const t = String(getSelection()); run('insertHTML', `<code>${esc(t || 'code')}</code>&nbsp;`); },
  check() {
    run('insertUnorderedList');
    const n = getSelection().anchorNode;
    const ul = (n.nodeType === 1 ? n : n.parentElement).closest('ul');
    if (ul && ed.contains(ul)) { ul.classList.toggle('check'); changed(); }
  },
  quote() { run('formatBlock', 'blockquote'); },
  link() {
    let url = prompt('Link din', 'https://');
    if (!url || url === 'https://') return;
    if (!/^(https?:|mailto:)/i.test(url)) url = 'https://' + url;
    restore();
    if (getSelection().isCollapsed) run('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`);
    else run('createLink', url);
  },
  image() { document.getElementById('file').click(); }
};

bar.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
bar.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.act) actions[b.dataset.act](); else run(b.dataset.cmd);
  mark();
});

document.getElementById('font').onchange = e => run('fontName', e.target.value, true);
document.getElementById('block').onchange = e => run('formatBlock', e.target.value);
document.getElementById('color').oninput = e => run('foreColor', e.target.value, true);
document.getElementById('hilite').oninput = e => run('hiliteColor', e.target.value, true);
document.getElementById('size').onchange = e => {
  run('fontSize', 7);
  ed.querySelectorAll('font[size="7"]').forEach(f => {
    f.removeAttribute('size');
    f.style.fontSize = e.target.value + 'px';
  });
  changed();
};
document.getElementById('spacing').onchange = e => {
  restore();
  if (!saved) return;
  if ([...ed.childNodes].some(n => n.nodeType === 3 && saved.intersectsNode(n))) run('formatBlock', 'div');
  const range = getSelection().getRangeAt(0);
  [...ed.children].filter(el => range.intersectsNode(el)).forEach(el => el.style.lineHeight = e.target.value);
  e.target.selectedIndex = 0;
  changed();
};

// Chobi choto kore note er bhitorei rakha hoy
document.getElementById('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, 1000 / img.width);
    const c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    run('insertImage', c.toDataURL('image/jpeg', 0.7));
  } catch { alert('Ei chobi ta add kora jayni.'); }
};

ed.addEventListener('paste', e => {
  const html = e.clipboardData.getData('text/html');
  if (!html) return;
  e.preventDefault();
  run('insertHTML', clean(html));
});
ed.addEventListener('click', e => {
  const li = e.target.closest('ul.check > li');
  if (li && ed.isContentEditable && e.clientX < li.getBoundingClientRect().left) {
    li.toggleAttribute('data-done');
    changed();
  }
});
