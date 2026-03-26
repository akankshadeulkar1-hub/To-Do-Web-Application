// ── STATE ──────────────────────────────────────────────────────────────
    let notes   = load('nk_notes', []);
    let archive = load('nk_archive', []);
    let trash   = load('nk_trash', []);

    let view        = 'notes';   // notes | pinned | archive | trash
    let filterColor = '';
    let listMode    = false;
    let searchQ     = '';

    // composer state
    let cType  = 'text';
    let cColor = '';
    let cItems = [];   // [{text, done}]

    // modal state
    let editId   = null;
    let mColor   = '';
    let mItems   = [];  // [{text, done}]

    function load(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch(e){ return def; } }
    function save() {
        localStorage.setItem('nk_notes', JSON.stringify(notes));
    localStorage.setItem('nk_archive', JSON.stringify(archive));
    localStorage.setItem('nk_trash',   JSON.stringify(trash));
    updateCounts();
}
    function updateCounts() {
        document.getElementById('cnt-notes').textContent = notes.length;
  document.getElementById('cnt-pinned').textContent = notes.filter(n=>n.pinned).length;
}
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
    function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
}

// ── SIDEBAR ────────────────────────────────────────────────────────────
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');
document.getElementById('menu-btn').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('on');
});
overlay.addEventListener('click', closeSidebar);
function closeSidebar() { sidebar.classList.remove('open'); overlay.classList.remove('on'); }

function switchView(v, el) {
    view = v;
    document.querySelectorAll('.sb-item').forEach(i => i.classList.remove('active'));
    el.classList.add('active');
    closeSidebar();
    renderAll();
}

// ── VIEW TOGGLE ────────────────────────────────────────────────────────
document.getElementById('btn-grid').addEventListener('click', () => {
    listMode = false;
    document.getElementById('btn-grid').classList.add('active');
    document.getElementById('btn-list').classList.remove('active');
    renderAll();
});
document.getElementById('btn-list').addEventListener('click', () => {
    listMode = true;
    document.getElementById('btn-list').classList.add('active');
    document.getElementById('btn-grid').classList.remove('active');
    renderAll();
});

// ── SEARCH ─────────────────────────────────────────────────────────────
document.getElementById('search-input').addEventListener('input', e => {
    searchQ = e.target.value.toLowerCase();
    renderAll();
});
document.getElementById('clear-search').addEventListener('click', () => {
    searchQ = '';
    document.getElementById('search-input').value = '';
    renderAll();
});

// ── FILTER COLOR ───────────────────────────────────────────────────────
function setFilter(color, el) {
    filterColor = color;
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    renderAll();
}

// ── COMPOSER ───────────────────────────────────────────────────────────
const composer = document.getElementById('composer');
document.querySelectorAll('#composer input, #composer textarea').forEach(el => {
    el.addEventListener('click', (e) => e.stopPropagation());
});
composer.addEventListener('click', (e) => {
    if (!composer.classList.contains('open')) {
        openComposer();
    }
});

function openComposer() {
    composer.classList.add('open');
    cType = 'text';
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    const firstTypeBtn = document.querySelector('.type-btn');
    if (firstTypeBtn) firstTypeBtn.classList.add('active');
    document.getElementById('c-text-wrap').style.display = 'block';
    document.getElementById('c-list-wrap').style.display = 'none';
    setTimeout(() => document.getElementById('c-title').focus(), 50);
}

function closeComposer() {
    composer.classList.remove('open');
    document.getElementById('c-title').value = '';
    document.getElementById('c-body').value = '';
    document.getElementById('c-items').innerHTML = '';
    document.getElementById('c-new').value = '';
    cItems = []; cType = 'text'; cColor = '';
    document.getElementById('c-text-wrap').style.display = 'block';
    document.getElementById('c-list-wrap').style.display = 'none';
    document.querySelectorAll('#c-colors .cs').forEach(c => c.classList.remove('sel'));
    document.querySelector('#c-colors .cs.none').classList.add('sel');
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.type-btn')[0].classList.add('active');
}

document.addEventListener('click', e => {
    if (!composer.contains(e.target) && composer.classList.contains('open')) {
        const t = document.getElementById('c-title').value.trim();
        const b = document.getElementById('c-body').value.trim();
        const hasMainContent = cType === 'list' ? cItems.length > 0 : b.length > 0;
        const shouldSave = hasMainContent || (cType === 'text' && t.length > 0 && b.length > 0) || (cType === 'list' && t.length > 0 && cItems.length > 0);
        if (shouldSave) saveNote(); else closeComposer();
    }
});

function cSetType(type, btn) {
    cType = type;
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('c-text-wrap').style.display = type === 'text' ? 'block' : 'none';
    document.getElementById('c-list-wrap').style.display = type === 'list' ? 'block' : 'none';
    if (type === 'list') document.getElementById('c-new').focus();
}

function cAddItem() {
    const inp = document.getElementById('c-new');
    const v = inp.value.trim();
    if (!v) return;
    cItems.push({ text: v, done: false });
    renderCItems();
    inp.value = ''; inp.focus();
}
document.getElementById('c-new').addEventListener('keydown', e => { if (e.key === 'Enter') cAddItem(); });

function renderCItems() {
    const ul = document.getElementById('c-items');
    ul.innerHTML = cItems.map((item, i) => `
    <li>
      <span style="color:var(--accent);font-size:.75rem">•</span>
      <input type="text" value="${esc(item.text)}" onchange="cItems[${i}].text=this.value">
      <button class="rm" onclick="cItems.splice(${i},1);renderCItems()" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:.75rem;padding:0;margin:0;">✕</button>
    </li>`).join('');
}

function pickColor(el, ctx) {
    const container = ctx === 'c' ? '#c-colors' : '#m-colors';
    document.querySelectorAll(`${container} .cs`).forEach(c => c.classList.remove('sel'));
    el.classList.add('sel');
    if (ctx === 'c') cColor = el.dataset.c;
    else mColor = el.dataset.c;
}

function saveNote() {
    const title = document.getElementById('c-title').value.trim();
    const body = document.getElementById('c-body').value.trim();
    if (cType === 'text' && !title && !body) { closeComposer(); return; }
    if (cType === 'list' && !title && !cItems.length) { closeComposer(); return; }
    notes.unshift({
        id: uid(),
        type: cType,
        title,
        content: cType === 'text' ? body : [...cItems],
        color: cColor,
        pinned: false,
        createdAt: Date.now()
    });
    save(); renderAll(); closeComposer();
    toast('Note saved ✓');
}

// ── RENDER ALL ─────────────────────────────────────────────────────────
function renderAll() {
    updateCounts();
    const gp = document.getElementById('grid-pinned');
    const gn = document.getElementById('grid-notes');
    const sp = document.getElementById('sec-pinned');
    const so = document.getElementById('sec-others');
    const fb = document.getElementById('filter-bar');
    const vn = document.getElementById('view-notice');
    const el = document.getElementById('empty-state');
    const ol = document.getElementById('others-label');
    const comp = document.getElementById('composer');

    gp.innerHTML = ''; gn.innerHTML = '';
    gp.className = 'notes-grid' + (listMode ? ' list' : '');
    gn.className = 'notes-grid' + (listMode ? ' list' : '');

    // composer & filter only in notes/pinned
    comp.style.display = (view === 'notes') ? '' : 'none';
    fb.style.display = (view === 'notes' || view === 'pinned') ? '' : 'none';

    // view notice
    vn.style.display = 'none';
    if (view === 'archive') { vn.style.display = 'flex'; vn.innerHTML = '<i class="fa-solid fa-box-archive"></i> <span>Archived notes — these won\'t appear in your main list.</span>'; }
    if (view === 'trash') { vn.style.display = 'flex'; vn.innerHTML = '<i class="fa-regular fa-trash-can"></i> <span>Deleted notes — restore or permanently delete them here.</span>'; }

    let pool = view === 'archive' ? [...archive] : view === 'trash' ? [...trash] : [...notes];

    // search filter
    if (searchQ) {
        pool = pool.filter(n => {
            const inTitle = n.title.toLowerCase().includes(searchQ);
            const inBody = n.type === 'text'
                ? String(n.content).toLowerCase().includes(searchQ)
                : n.content.some(i => i.text.toLowerCase().includes(searchQ));
            return inTitle || inBody;
        });
    }

    // color filter
    if (filterColor) pool = pool.filter(n => n.color === filterColor);

    // section visibility
    const isTrashOrArchive = view === 'archive' || view === 'trash';
    sp.style.display = (isTrashOrArchive || view === 'pinned') ? 'none' : '';
    so.style.display = '';
    ol.textContent = view === 'pinned' ? '📌 Pinned Notes' : view === 'archive' ? '🗄 Archive' : view === 'trash' ? '🗑 Trash' : 'Others';

    let anyCard = false;

    pool.forEach(note => {
        if (view === 'notes') {
            if (note.pinned) { gp.appendChild(buildCard(note)); anyCard = true; }
            else { gn.appendChild(buildCard(note)); anyCard = true; }
        } else {
            gn.appendChild(buildCard(note)); anyCard = true;
        }
    });

    // pinned section: hide header if empty
    sp.style.display = (view === 'notes' && gp.children.length) ? '' : 'none';

    el.style.display = anyCard ? 'none' : 'flex';
}

function buildCard(note) {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.dataset.color = note.color || '';

    const inTrash = view === 'trash';
    const inArchive = view === 'archive';

    card.innerHTML = `
    <div class="color-top"></div>
    ${note.pinned ? '<i class="fa-solid fa-thumbtack pin-icon"></i>' : ''}
    ${note.title ? `<div class="note-title">${esc(note.title)}</div>` : ''}
    <div class="note-body">
      ${note.type === 'text'
            ? esc(note.content)
            : `<ul class="note-list">${note.content.map(i => `<li class="${i.done ? 'done-item' : ''}">${esc(i.text)}</li>`).join('')}</ul>`
        }
    </div>
    <div class="note-date">${fmtDate(note.createdAt)}</div>
    <div class="card-actions">
      ${inTrash ? `
        <button class="ca-btn" title="Restore" onclick="event.stopPropagation();restoreNote('${note.id}')"><i class="fa-solid fa-rotate-left"></i></button>
        <button class="ca-btn del" title="Delete forever" onclick="event.stopPropagation();deleteForever('${note.id}')"><i class="fa-solid fa-trash"></i></button>
      ` : inArchive ? `
        <button class="ca-btn" title="Unarchive" onclick="event.stopPropagation();unarchiveNote('${note.id}')"><i class="fa-solid fa-rotate-left"></i></button>
        <button class="ca-btn del" title="Delete" onclick="event.stopPropagation();archiveToTrash('${note.id}')"><i class="fa-regular fa-trash-can"></i></button>
      ` : `
        <button class="ca-btn pin" title="${note.pinned ? 'Unpin' : 'Pin'}" onclick="event.stopPropagation();togglePin('${note.id}')">
          <i class="fa-solid fa-thumbtack" style="${note.pinned ? 'color:var(--accent)' : ''}"></i>
        </button>
        <button class="ca-btn arch" title="Archive" onclick="event.stopPropagation();archiveNote('${note.id}')"><i class="fa-solid fa-box-archive"></i></button>
        <button class="ca-btn del" title="Delete" onclick="event.stopPropagation();deleteNote('${note.id}')"><i class="fa-regular fa-trash-can"></i></button>
      `}
    </div>`;

    if (!inTrash) card.addEventListener('click', () => openModal(note.id));
    return card;
}

function fmtDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── NOTE ACTIONS ───────────────────────────────────────────────────────
function togglePin(id) {
    const n = notes.find(n => n.id === id);
    if (!n) return;
    n.pinned = !n.pinned;
    save(); renderAll();
    toast(n.pinned ? 'Note pinned 📌' : 'Note unpinned');
}

function deleteNote(id) {
    const idx = notes.findIndex(n => n.id === id);
    if (idx === -1) return;
    trash.unshift(notes.splice(idx, 1)[0]);
    save(); renderAll();
    toast('Moved to trash');
}

function archiveNote(id) {
    const idx = notes.findIndex(n => n.id === id);
    if (idx === -1) return;
    archive.unshift(notes.splice(idx, 1)[0]);
    save(); renderAll();
    toast('Note archived');
}

function restoreNote(id) {
    const idx = trash.findIndex(n => n.id === id);
    if (idx === -1) return;
    notes.unshift(trash.splice(idx, 1)[0]);
    save(); renderAll();
    toast('Note restored ✓');
}

function deleteForever(id) {
    const idx = trash.findIndex(n => n.id === id);
    if (idx === -1) return;
    trash.splice(idx, 1);
    save(); renderAll();
    toast('Permanently deleted');
}

function unarchiveNote(id) {
    const idx = archive.findIndex(n => n.id === id);
    if (idx === -1) return;
    notes.unshift(archive.splice(idx, 1)[0]);
    save(); renderAll();
    toast('Note restored ✓');
}

function archiveToTrash(id) {
    const idx = archive.findIndex(n => n.id === id);
    if (idx === -1) return;
    trash.unshift(archive.splice(idx, 1)[0]);
    save(); renderAll();
    toast('Moved to trash');
}

// ── MODAL ──────────────────────────────────────────────────────────────
function openModal(id) {
    const note = notes.find(n => n.id === id);
    if (!note) return;
    editId = id;
    mColor = note.color || '';
    mItems = note.type === 'list' ? note.content.map(i => ({ ...i })) : [];

    document.getElementById('m-title').value = note.title || '';

    // set color dots
    document.querySelectorAll('#m-colors .cs').forEach(c => c.classList.remove('sel'));
    const selDot = document.querySelector(`#m-colors .cs[data-c="${mColor}"]`)
        || document.querySelector('#m-colors .cs.none');
    selDot.classList.add('sel');

    // build content area
    const wrap = document.getElementById('m-content');
    if (note.type === 'text') {
        wrap.innerHTML = `<textarea class="m-body" id="m-body" rows="5">${esc(note.content)}</textarea>`;
    } else {
        renderMItems(note.content);
    }

    document.getElementById('modal-bg').classList.add('open');
}

function renderMItems(items) {
    mItems = items ? items.map(i => ({ ...i })) : mItems;
    const wrap = document.getElementById('m-content');
    wrap.innerHTML = `
    <ul class="m-list" id="m-list">
      ${mItems.map((item, i) => `
        <li>
          <input type="checkbox" ${item.done ? 'checked' : ''} onchange="mItems[${i}].done=this.checked">
          <input type="text" value="${esc(item.text)}" onchange="mItems[${i}].text=this.value" class="${item.done ? 'done-item' : ''}">
          <button class="mrm" onclick="mItems.splice(${i},1);renderMItems()" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:.75rem;padding:0;margin:0;">✕</button>
        </li>`).join('')}
    </ul>
    <div class="m-add">
      <input type="text" id="m-new-item" placeholder="Add item…">
      <button onclick="mAddItem()">+ Add</button>
    </div>`;
    const inp = document.getElementById('m-new-item');
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') mAddItem(); });
}

function mAddItem() {
    const inp = document.getElementById('m-new-item');
    const v = inp ? inp.value.trim() : '';
    if (!v) return;
    mItems.push({ text: v, done: false });
    renderMItems();
    const ni = document.getElementById('m-new-item');
    if (ni) { ni.value = ''; ni.focus(); }
}

function closeModal() {
    document.getElementById('modal-bg').classList.remove('open');
    editId = null;
}

function saveModal() {
    const note = notes.find(n => n.id === editId);
    if (!note) return;
    note.title = document.getElementById('m-title').value.trim();
    note.color = mColor;
    if (note.type === 'text') {
        const b = document.getElementById('m-body');
        note.content = b ? b.value.trim() : note.content;
    } else {
        note.content = [...mItems];
    }
    save(); renderAll(); closeModal();
    toast('Note updated ✓');
}

function deleteFromModal() {
    deleteNote(editId);
    closeModal();
}

function archiveFromModal() {
    archiveNote(editId);
    closeModal();
}

document.getElementById('modal-bg').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-bg')) closeModal();
});

// ── KEYBOARD ───────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if (document.getElementById('modal-bg').classList.contains('open')) closeModal();
        else if (composer.classList.contains('open')) closeComposer();
    }
});

// ── INIT ───────────────────────────────────────────────────────────────
renderAll();