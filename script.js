/* ============================================================
   TAXCLIENT — SCRIPT
   ============================================================ */

// ============================================================
// DATA STORE
// ============================================================
const DB = {
  KEY_CLIENTS:  'tc_clients',
  KEY_LAYANAN:  'tc_layanan',

  getClients()  { return JSON.parse(localStorage.getItem(this.KEY_CLIENTS)  || '[]'); },
  getLayanan()  { return JSON.parse(localStorage.getItem(this.KEY_LAYANAN)  || '[]'); },

  saveClients(d)  { localStorage.setItem(this.KEY_CLIENTS,  JSON.stringify(d)); },
  saveLayanan(d)  { localStorage.setItem(this.KEY_LAYANAN,  JSON.stringify(d)); },

  getLayananByClient(clientId) {
    return this.getLayanan().filter(l => l.clientId === clientId);
  },

  deleteLayananByClient(clientId) {
    this.saveLayanan(this.getLayanan().filter(l => l.clientId !== clientId));
  }
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function nowStr() {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ============================================================
// NAVIGATION
// ============================================================
const PAGE_TITLES = {
  'dashboard':  'Dashboard',
  'clients':    'Data Client',
  'add-client': 'Tambah Client'
};

function goToPage(pageId) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Show target page
  const page = document.getElementById('page-' + pageId);
  if (page) page.classList.add('active');

  // Highlight nav
  const navItem = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');

  // Update topbar title
  document.getElementById('topbarTitle').textContent = PAGE_TITLES[pageId] || '';

  // Refresh content
  if (pageId === 'dashboard') renderDashboard();
  if (pageId === 'clients')   renderClientTable();
  if (pageId === 'add-client') {
    // If not editing, reset form
    if (!document.getElementById('editClientId').value) resetClientForm();
  }

  // Close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Nav click handlers
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    goToPage(item.dataset.page);
  });
});

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ============================================================
// DASHBOARD
// ============================================================
function renderDashboard() {
  const clients = DB.getClients();
  const layanan = DB.getLayanan();

  const proses  = layanan.filter(l => l.status === 'Proses').length;
  const selesai = layanan.filter(l => l.status === 'Selesai').length;

  document.getElementById('stat-total-client').textContent  = clients.length;
  document.getElementById('stat-layanan-proses').textContent = proses;
  document.getElementById('stat-layanan-selesai').textContent = selesai;
  document.getElementById('stat-total-layanan').textContent  = layanan.length;
  document.getElementById('badge-proses').textContent        = proses;

  renderRecentClients(clients);
  renderDistribution(clients);
  renderActiveServices(layanan, clients);
}

function renderRecentClients(clients) {
  const el = document.getElementById('recentClients');
  if (!clients.length) {
    el.innerHTML = '<div class="empty-dash">Belum ada data client</div>';
    return;
  }

  const recent = [...clients].reverse().slice(0, 5);
  el.innerHTML = recent.map(c => `
    <div class="recent-row">
      <div>
        <div class="recent-name">${esc(c.nama)}</div>
        <div class="recent-npwp">${esc(c.npwp)}</div>
      </div>
      <span class="jenis-badge jenis-${c.jenis.toLowerCase()}">${esc(c.jenis)}</span>
    </div>
  `).join('');
}

function renderDistribution(clients) {
  const el = document.getElementById('clientDistribution');
  if (!clients.length) {
    el.innerHTML = '<div class="empty-dash">Belum ada data</div>';
    return;
  }

  const total = clients.length;
  const counts = { Pribadi: 0, UMKM: 0, Perusahaan: 0 };
  clients.forEach(c => { if (counts[c.jenis] !== undefined) counts[c.jenis]++; });

  el.innerHTML = Object.entries(counts).map(([jenis, count]) => {
    const pct = total ? Math.round((count / total) * 100) : 0;
    return `
      <div class="dist-row">
        <div class="dist-label">
          <span>${jenis}</span>
          <span>${count} (${pct}%)</span>
        </div>
        <div class="dist-bar-bg">
          <div class="dist-bar ${jenis.toLowerCase()}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderActiveServices(layanan, clients) {
  const el = document.getElementById('activeServices');
  const active = layanan.filter(l => l.status === 'Proses').slice(0, 6);

  if (!active.length) {
    el.innerHTML = '<div class="empty-dash">Tidak ada layanan yang sedang diproses</div>';
    return;
  }

  el.innerHTML = active.map(l => {
    const client = clients.find(c => c.id === l.clientId);
    return `
      <div class="service-row">
        <div>
          <div class="service-client">${client ? esc(client.nama) : 'Client tidak ditemukan'}</div>
          <div class="service-kategori">${esc(l.kategori)}</div>
        </div>
        <span class="status-badge status-proses">Proses</span>
      </div>
    `;
  }).join('');
}

// ============================================================
// CLIENT TABLE
// ============================================================
function renderClientTable() {
  const clients = DB.getClients();
  const layanan = DB.getLayanan();
  const query   = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const filter  = document.getElementById('filterJenis')?.value || '';

  const filtered = clients.filter(c => {
    const matchSearch = !query ||
      c.nama.toLowerCase().includes(query) ||
      c.npwp.toLowerCase().includes(query) ||
      c.nik.toLowerCase().includes(query);
    const matchFilter = !filter || c.jenis === filter;
    return matchSearch && matchFilter;
  });

  const tbody = document.getElementById('clientTableBody');

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">${
      query || filter ? 'Tidak ada hasil yang cocok' : 'Belum ada data client'
    }</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((c, i) => {
    const clientLayanan = layanan.filter(l => l.clientId === c.id);
    const chips = clientLayanan.length
      ? clientLayanan.slice(0, 3).map(l =>
          `<span class="chip chip-${l.status.toLowerCase()}">${esc(l.kategori)}</span>`
        ).join('') + (clientLayanan.length > 3 ? `<span class="chip" style="background:var(--gray-100);color:var(--gray-600)">+${clientLayanan.length - 3}</span>` : '')
      : '<span style="color:var(--gray-400);font-size:.78rem">—</span>';

    return `
      <tr onclick="showClientDetail('${c.id}')">
        <td>${i + 1}</td>
        <td><strong>${esc(c.nama)}</strong></td>
        <td style="font-family:monospace;font-size:.82rem">${esc(c.npwp)}</td>
        <td style="font-family:monospace;font-size:.82rem">${esc(c.nik)}</td>
        <td><span class="jenis-badge jenis-${c.jenis.toLowerCase()}">${esc(c.jenis)}</span></td>
        <td><div class="layanan-chips">${chips}</div></td>
        <td onclick="event.stopPropagation()">
          <div class="action-btns">
            <button class="btn-sm btn-sm-edit"   onclick="editClient('${c.id}')">✏️ Edit</button>
            <button class="btn-sm btn-sm-delete" onclick="deleteClient('${c.id}')">🗑️ Hapus</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================
// TEMP LAYANAN (for form)
// ============================================================
let tempLayanan = []; // layanan sementara sebelum disimpan

function renderTempLayanan() {
  const el = document.getElementById('layananList');
  if (!tempLayanan.length) {
    el.innerHTML = '<div class="empty-layanan">Belum ada layanan ditambahkan</div>';
    return;
  }

  el.innerHTML = tempLayanan.map((l, i) => `
    <div class="layanan-item">
      <div class="layanan-item-info">
        <div class="layanan-item-kategori">${esc(l.kategori)}</div>
        <div class="layanan-item-meta">
          <span class="status-badge status-${l.status.toLowerCase()}">${l.status}</span>
          ${l.media    ? ` · ${esc(l.media)}`    : ''}
          ${l.jenisData ? ` · ${esc(l.jenisData)}` : ''}
          ${l.catatan  ? ` · ${esc(l.catatan)}`  : ''}
        </div>
      </div>
      <button class="layanan-item-remove" onclick="removeTempLayanan(${i})" title="Hapus">✕</button>
    </div>
  `).join('');
}

function addLayanan() {
  const kategori     = document.getElementById('fKategori').value;
  const status       = document.getElementById('fStatus').value;
  const waktu        = document.getElementById('fWaktu').value;
  const lama         = document.getElementById('fLama').value;
  const media        = document.getElementById('fMedia').value;
  const jenisData    = document.getElementById('fJenisData').value;
  const potensi      = document.getElementById('fPotensi').value;
  const uraian       = document.getElementById('fUraian').value.trim();
  const pajakDibayar = document.getElementById('fPajakDibayar').value;
  const benefit      = document.getElementById('fBenefit').value;
  const catatan      = document.getElementById('fCatatan').value.trim();

  if (!kategori) {
    showToast('Pilih jenis layanan terlebih dahulu', 'error');
    return;
  }

  tempLayanan.push({ kategori, status, waktu, lama, media, jenisData, potensi, uraian, pajakDibayar, benefit, catatan });
  renderTempLayanan();

  // Reset layanan fields
  document.getElementById('fKategori').value    = '';
  document.getElementById('fStatus').value      = 'Proses';
  document.getElementById('fWaktu').value       = '';
  document.getElementById('fLama').value        = '';
  document.getElementById('fMedia').value       = '';
  document.getElementById('fJenisData').value   = '';
  document.getElementById('fPotensi').value     = '';
  document.getElementById('fUraian').value      = '';
  document.getElementById('fPajakDibayar').value= '';
  document.getElementById('fBenefit').value     = '';
  document.getElementById('fCatatan').value     = '';
}

function removeTempLayanan(index) {
  tempLayanan.splice(index, 1);
  renderTempLayanan();
}

// ============================================================
// SUBMIT CLIENT
// ============================================================
function submitClient() {
  const editId = document.getElementById('editClientId').value;
  const nama   = document.getElementById('fNama').value.trim();
  const npwp   = document.getElementById('fNpwp').value.trim();
  const nik    = document.getElementById('fNik').value.trim();
  const jenis  = document.getElementById('fJenis').value;

  // Validation
  if (!nama || !npwp || !nik || !jenis) {
    showToast('Lengkapi semua field identitas yang wajib diisi', 'error');
    return;
  }

  const clients = DB.getClients();

  if (editId) {
    // UPDATE
    const idx = clients.findIndex(c => c.id === editId);
    if (idx !== -1) {
      clients[idx] = { ...clients[idx], nama, npwp, nik, jenis, updatedAt: nowStr() };
    }

    // Replace layanan for this client
    const otherLayanan = DB.getLayanan().filter(l => l.clientId !== editId);
    const newLayanan   = tempLayanan.map(l => ({ ...l, id: uid(), clientId: editId, createdAt: nowStr() }));
    DB.saveLayanan([...otherLayanan, ...newLayanan]);
    DB.saveClients(clients);

    showToast('✅ Data client berhasil diperbarui', 'success');
  } else {
    // CREATE
    const newClient = { id: uid(), nama, npwp, nik, jenis, createdAt: nowStr() };
    clients.push(newClient);
    DB.saveClients(clients);

    const existingLayanan = DB.getLayanan();
    const newLayanan = tempLayanan.map(l => ({ ...l, id: uid(), clientId: newClient.id, createdAt: nowStr() }));
    DB.saveLayanan([...existingLayanan, ...newLayanan]);

    showToast('✅ Client baru berhasil ditambahkan', 'success');
  }

  resetClientForm();
  goToPage('clients');
}

// ============================================================
// EDIT CLIENT
// ============================================================
function editClient(id) {
  const clients = DB.getClients();
  const c = clients.find(x => x.id === id);
  if (!c) return;

  document.getElementById('editClientId').value = c.id;
  document.getElementById('fNama').value  = c.nama;
  document.getElementById('fNpwp').value  = c.npwp;
  document.getElementById('fNik').value   = c.nik;
  document.getElementById('fJenis').value = c.jenis;

  // Load existing layanan into temp
  tempLayanan = DB.getLayananByClient(id).map(l => ({
    kategori:     l.kategori,
    status:       l.status,
    waktu:        l.waktu        || '',
    lama:         l.lama         || '',
    media:        l.media        || '',
    jenisData:    l.jenisData    || '',
    potensi:      l.potensi      || '',
    uraian:       l.uraian       || '',
    pajakDibayar: l.pajakDibayar || '',
    benefit:      l.benefit      || '',
    catatan:      l.catatan      || ''
  }));
  renderTempLayanan();

  document.getElementById('formPageTitle').textContent = '✏️ Edit Data Client';
  document.getElementById('formPageSub').textContent   = 'Perbarui data identitas dan layanan client';

  goToPage('add-client');
}

// ============================================================
// DELETE CLIENT
// ============================================================
function deleteClient(id) {
  const clients = DB.getClients();
  const c = clients.find(x => x.id === id);
  if (!c) return;

  if (!confirm(`Hapus client "${c.nama}"?\n\nSemua data layanan client ini juga akan dihapus.`)) return;

  DB.saveClients(clients.filter(x => x.id !== id));
  DB.deleteLayananByClient(id);
  renderClientTable();
  showToast('🗑️ Client berhasil dihapus', 'error');
}

// ============================================================
// RESET FORM
// ============================================================
function resetClientForm() {
  document.getElementById('clientForm').reset();
  document.getElementById('editClientId').value = '';
  document.getElementById('formPageTitle').textContent = 'Tambah Client Baru';
  document.getElementById('formPageSub').textContent   = 'Isi data identitas dan layanan client';
  tempLayanan = [];
  renderTempLayanan();
}

// ============================================================
// DETAIL MODAL
// ============================================================
function showClientDetail(id) {
  const clients = DB.getClients();
  const c = clients.find(x => x.id === id);
  if (!c) return;

  const layanan = DB.getLayananByClient(id);

  document.getElementById('modalClientName').textContent = c.nama;
  document.getElementById('modalClientJenis').textContent = c.jenis;
  document.getElementById('modalClientJenis').className =
    `modal-badge jenis-badge jenis-${c.jenis.toLowerCase()}`;

  const layananRows = layanan.length
    ? layanan.map(l => `
        <tr>
          <td>${esc(l.kategori)}</td>
          <td><span class="status-badge status-${l.status.toLowerCase()}">${l.status}</span></td>
          <td>${l.media     ? esc(l.media)     : '—'}</td>
          <td>${l.lama      ? esc(l.lama)      : '—'}</td>
          <td>${l.waktu     ? formatDt(l.waktu): '—'}</td>
          <td>${l.jenisData ? esc(l.jenisData) : '—'}</td>
          <td>${l.potensi   ? 'Rp ' + Number(l.potensi).toLocaleString('id-ID') : '—'}</td>
          <td>${l.pajakDibayar ? 'Rp ' + Number(l.pajakDibayar).toLocaleString('id-ID') : '—'}</td>
          <td>${l.benefit   ? 'Rp ' + Number(l.benefit).toLocaleString('id-ID') : '—'}</td>
        </tr>
      `).join('')
    : `<tr><td colspan="9" style="text-align:center;color:var(--gray-400);padding:16px">Belum ada layanan</td></tr>`;

  document.getElementById('modalBody').innerHTML = `
    <div class="modal-section">
      <div class="modal-section-title">Identitas Client</div>
      <div class="info-grid">
        <div class="info-item full">
          <span class="info-label">Nama Lengkap</span>
          <span class="info-value">${esc(c.nama)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">NPWP</span>
          <span class="info-value" style="font-family:monospace">${esc(c.npwp)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">NIK</span>
          <span class="info-value" style="font-family:monospace">${esc(c.nik)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Jenis Klien</span>
          <span class="info-value">${esc(c.jenis)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Ditambahkan</span>
          <span class="info-value">${c.createdAt || '—'}</span>
        </div>
      </div>
    </div>

    <div class="modal-section">
      <div class="modal-section-title">Layanan (${layanan.length})</div>
      <div style="overflow-x:auto">
        <table class="layanan-table">
          <thead>
            <tr>
              <th>Jenis Layanan</th>
              <th>Status</th>
              <th>Media</th>
              <th>Lama</th>
              <th>Waktu</th>
              <th>Jenis Data</th>
              <th>Potensi Pajak</th>
              <th>Pajak Dibayar</th>
              <th>Benefit</th>
            </tr>
          </thead>
          <tbody>${layananRows}</tbody>
        </table>
      </div>
      ${layanan.some(l => l.uraian || l.catatan) ? `
        <div style="margin-top:12px">
          ${layanan.filter(l => l.uraian || l.catatan).map(l => `
            <div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:6px;padding:10px 12px;margin-bottom:8px;font-size:.82rem">
              <strong>${esc(l.kategori)}</strong>
              ${l.uraian  ? `<div style="margin-top:4px;color:var(--gray-600)">📂 Uraian: ${esc(l.uraian)}</div>`  : ''}
              ${l.catatan ? `<div style="margin-top:2px;color:var(--gray-600)">📝 Catatan: ${esc(l.catatan)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <div style="display:flex;gap:8px;margin-top:16px">
      <button class="btn btn-primary" style="flex:1" onclick="closeModal();editClient('${c.id}')">✏️ Edit Client</button>
      <button class="btn btn-ghost" onclick="closeModal()">Tutup</button>
    </div>
  `;

  document.getElementById('modalOverlay').classList.add('active');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// ============================================================
// TOAST
// ============================================================
let toastTimer;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => t.classList.add('show'));
  });
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

// ============================================================
// HELPERS
// ============================================================
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDt(val) {
  if (!val) return '';
  const d = new Date(val);
  return d.toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ============================================================
// TOPBAR DATE
// ============================================================
function updateDate() {
  const el = document.getElementById('topbarDate');
  if (el) {
    el.textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }
}

// ============================================================
// INIT
// ============================================================
updateDate();
renderDashboard();
