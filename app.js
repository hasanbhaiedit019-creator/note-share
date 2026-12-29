const $ = id => document.getElementById(id);

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch { return null; }
}

const myNotes = () => {
  try { return JSON.parse(store('notes')) || []; } catch { return []; }
};

async function rpc(name, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function renderList() {
  const notes = myNotes().filter(n => n.expires > Date.now());
  $('mine').hidden = !notes.length;
  $('list').replaceChildren(...notes.map(n => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '#' + n.id;
    a.textContent = n.title;
    li.append(a);
    return li;
  }));
}

async function route() {
  const id = location.hash.slice(1);
  $('status').textContent = '';
  $('create').hidden = !!id;
  $('view').hidden = true;
  $('text').contentEditable = String(!id);
  $('toolbar').hidden = !!id;
  setContent(id ? '' : store('draft') || '');
  renderList();
  if (!id) return;

  $('status').textContent = 'Load hocche...';
  try {
    const [note] = await rpc('get_note', { p_id: id });
    if (id !== location.hash.slice(1)) return;
    if (!note) {
      $('status').textContent = 'Ei note ta nei, ba meyad shesh hoye geche.';
      return;
    }
    setContent(note.content);
    $('link').value = location.href;
    $('expiry').textContent = 'Meyad shesh: ' + new Date(note.expires_at).toLocaleString();
    $('view').hidden = false;
    $('status').textContent = '';
  } catch {
    $('status').textContent = 'Load kora jayni. Internet ar config.js check kore page reload din.';
  }
}

$('text').oninput = () => {
  if (!location.hash) store('draft', getContent());
};

$('save').onclick = async () => {
  const content = getContent();
  const days = Number($('days').value);
  if (isEmpty()) { $('status').textContent = 'Age kichu likhun.'; return; }
  if (content.length > 2000000) { $('status').textContent = 'Note ta onek boro. Kichu chobi komaye din.'; return; }
  $('save').disabled = true;
  try {
    const id = await rpc('create_note', { p_content: content, p_days: days });
    const note = { id, title: $('text').textContent.trim().slice(0, 40) || 'Chobi note', expires: Date.now() + days * 864e5 };
    store('notes', JSON.stringify([note, ...myNotes()]));
    store('draft', '');
    location.hash = id;
  } catch {
    $('status').textContent = 'Save hoyni. Internet ar config.js check kore abar chesta korun.';
  }
  $('save').disabled = false;
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('link').value);
    $('status').textContent = 'Link copy hoyeche.';
  } catch {
    $('link').select();
    $('status').textContent = 'Link ta select kora ache, nije copy korun.';
  }
};

$('again').onclick = () => { location.hash = ''; };
window.onhashchange = route;
route();
