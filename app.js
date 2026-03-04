// ── API helpers ──────────────────────────────────────────────
const API = {
  auth:       'api/auth.php',
  profile:    'api/profile.php',
  files:      'api/files.php',
  projects:   'api/projects.php',
  skills:     'api/skills.php',
  experience: 'api/experience.php',
};

async function apiGet(url) {
  const r = await fetch(url, { credentials: 'same-origin' });
  return r.json();
}

async function apiPost(url, data) {
  const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(data),
  });
  return r.json();
}

// ── App state ────────────────────────────────────────────────
let currentUser = null;

// ── On page load: check session ──────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  const res = await apiGet(`${API.auth}?action=session`);
  if (res.ok) {
      currentUser = res.user;
      enterDashboard();
  }

  // Drag-and-drop on upload zone
  const zone = document.getElementById('upload-zone');
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', ()  => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      handleFileUpload(e.dataTransfer.files);
  });
  zone.addEventListener('click', () => document.getElementById('file-upload-input').click());
});

// ═════════════════════ AUTH ══════════════════════════════════

function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((t, i) =>
      t.classList.toggle('active', (i === 0) === (tab === 'login')));
  document.getElementById('login-form').classList.toggle('active',  tab === 'login');
  document.getElementById('signup-form').classList.toggle('active', tab === 'signup');
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  const msg   = document.getElementById('login-msg');
  msg.textContent = '';

  if (!email || !pass) { msg.textContent = 'Please fill in all fields.'; return; }

  const res = await apiPost(`${API.auth}?action=login`, { email, password: pass });
  if (!res.ok) { msg.textContent = res.msg; return; }

  currentUser = res.user;
  enterDashboard();
}

async function doSignup() {
  const name  = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass  = document.getElementById('signup-pass').value;
  const role  = document.getElementById('signup-role').value.trim();
  const msg   = document.getElementById('signup-msg');
  msg.textContent = '';

  if (!name || !email || !pass) { msg.textContent = 'Please fill in all fields.'; return; }

  const res = await apiPost(`${API.auth}?action=signup`, { full_name: name, email, password: pass, role_title: role });
  if (!res.ok) { msg.textContent = res.msg; return; }

  currentUser = res.user;
  enterDashboard();
}

async function doLogout() {
  await apiPost(`${API.auth}?action=logout`, {});
  currentUser = null;
  document.getElementById('auth-page').classList.add('active');
  document.getElementById('dashboard-page').classList.remove('active');
}

// ═════════════════════ DASHBOARD ═════════════════════════════

function enterDashboard() {
  document.getElementById('auth-page').classList.remove('active');
  document.getElementById('dashboard-page').classList.add('active');
  applyUserToUI();
  loadAll();
  showSection('overview');
}

function applyUserToUI() {
  const u = currentUser;
  if (!u) return;
  const initial = (u.full_name || 'U')[0].toUpperCase();
  document.getElementById('nav-avatar').textContent        = initial;
  document.getElementById('hero-avatar-large').textContent = initial;
  document.getElementById('hero-name-text').textContent    = u.full_name  || 'Your Name';
  document.getElementById('hero-role-text').textContent    = '// ' + (u.role_title  || 'Developer');
  document.getElementById('hero-bio-text').textContent     = u.bio        || 'Click Edit Profile to add a bio.';
  document.getElementById('contact-email-val').textContent  = u.email     || '—';
  document.getElementById('contact-github-val').textContent = u.github    || 'Add GitHub';
  document.getElementById('contact-linkedin-val').textContent = u.linkedin || 'Add LinkedIn';
  document.getElementById('contact-website-val').textContent  = u.website  || 'Add Website';
  document.getElementById('stat-files').textContent    = u.total_files    || 0;
  document.getElementById('stat-projects').textContent = u.total_projects || 0;
  document.getElementById('stat-skills').textContent   = u.total_skills   || 0;
}

async function loadAll() {
  await Promise.all([loadFiles(), loadProjects(), loadSkills(), loadExperience()]);
  refreshStats();
}

// ── Section switching ────────────────────────────────────────
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.getElementById('section-' + name).classList.add('active');
  document.querySelectorAll('.nav-link').forEach(l => {
      if (l.getAttribute('onclick')?.includes(name)) l.classList.add('active');
  });
}

// ── Stats ────────────────────────────────────────────────────
function refreshStats() {
  if (!currentUser) return;
  apiGet(`${API.profile}?action=get`).then(res => {
      if (!res.ok) return;
      currentUser = { ...currentUser, ...res.user };
      document.getElementById('stat-files').textContent    = res.user.total_files    || 0;
      document.getElementById('stat-projects').textContent = res.user.total_projects || 0;
      document.getElementById('stat-skills').textContent   = res.user.total_skills   || 0;
  });
}

// ═════════════════════ FILES ═════════════════════════════════

let allFiles = [];

async function loadFiles() {
  const res = await apiGet(`${API.files}?action=list`);
  allFiles  = res.ok ? res.files : [];
  renderFiles();
  renderRecentFiles();
}

function renderFiles() {
  const grid = document.getElementById('files-grid');
  if (!allFiles.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-icon">📁</div><p>No files uploaded yet.</p></div>`;
      return;
  }
  grid.innerHTML = allFiles.map(f => fileCard(f)).join('');
}

function renderRecentFiles() {
  const grid   = document.getElementById('recent-files-grid');
  const recent = allFiles.slice(0, 4);
  if (!recent.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:2rem;">
          <div class="empty-icon">📂</div><p>No files yet.</p>
          <button class="btn-add" onclick="showSection('files')">+ Upload File</button></div>`;
      return;
  }
  grid.innerHTML = recent.map(f => fileCard(f)).join('');
}

function fileCard(f) {
  const icons = { js:'🟨',ts:'🔷',py:'🐍',html:'🌐',css:'🎨',php:'🐘',java:'☕',cpp:'⚙️',c:'⚙️',
                  cs:'💎',go:'🐹',rs:'🦀',rb:'💎',swift:'🦅',kt:'📱',sh:'🖥️',json:'📋',
                  xml:'📄',md:'📝',txt:'📄' };
  const icon = icons[f.file_ext] || '📄';
  const size = f.file_size > 1024 ? (f.file_size/1024).toFixed(1)+' KB' : f.file_size+' B';
  return `<div class="card">
      <div class="card-icon">${icon}</div>
      <div class="card-name">${esc(f.file_name)}</div>
      <div class="card-meta">.${f.file_ext} · ${size}</div>
      <div class="card-actions">
          <button class="btn-sm" onclick="viewFile(${f.id})">View</button>
          <button class="btn-sm btn-danger" onclick="deleteFile(${f.id})">Delete</button>
      </div>
  </div>`;
}

async function handleFileUpload(fileList) {
  if (!fileList?.length) return;
  const fd = new FormData();
  Array.from(fileList).forEach(f => fd.append('files[]', f));

  const r = await fetch(`${API.files}?action=upload`, {
      method: 'POST', body: fd, credentials: 'same-origin'
  });
  const res = await r.json();

  if (res.errors?.length) toast('⚠️ ' + res.errors.join(', '));
  if (res.saved?.length)  toast(`✅ ${res.saved.length} file(s) uploaded!`);

  await loadFiles();
  refreshStats();
  document.getElementById('file-upload-input').value = '';
}

async function viewFile(id) {
  const res = await apiGet(`${API.files}?action=view&id=${id}`);
  if (!res.ok) { toast('❌ Could not load file.'); return; }
  document.getElementById('file-modal-title').textContent  = res.file.file_name;
  document.getElementById('file-modal-content').textContent = res.file.content;
  openModal('file-modal');
}

async function deleteFile(id) {
  if (!confirm('Delete this file?')) return;
  const res = await apiPost(`${API.files}?action=delete`, { id });
  if (res.ok) { toast('🗑️ File deleted.'); await loadFiles(); refreshStats(); }
  else toast('❌ ' + res.msg);
}

// ═════════════════════ PROJECTS ══════════════════════════════

let allProjects = [];

async function loadProjects() {
  const res  = await apiGet(API.projects);
  allProjects = res.ok ? res.projects : [];
  renderProjects();
}

function renderProjects() {
  const grid = document.getElementById('projects-grid');
  if (!allProjects.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-icon">🚀</div><p>No projects added yet.</p>
          <button class="btn-add" onclick="openAddProject()">+ Add Project</button></div>`;
      return;
  }
  grid.innerHTML = allProjects.map(p => `
      <div class="card">
          <div class="card-icon">🚀</div>
          <div class="card-name">${esc(p.name)}</div>
          <div class="card-meta">${esc(p.description || '')}</div>
          ${p.tech_stack ? `<div class="tech-tags">${p.tech_stack.split(',').map(t=>`<span class="tag">${esc(t.trim())}</span>`).join('')}</div>` : ''}
          <div class="card-actions">
              ${p.github_url ? `<a class="btn-sm" href="${esc(p.github_url)}" target="_blank">GitHub</a>` : ''}
              ${p.live_url   ? `<a class="btn-sm" href="${esc(p.live_url)}"   target="_blank">Live</a>`   : ''}
              <button class="btn-sm btn-danger" onclick="deleteProject(${p.id})">Delete</button>
          </div>
      </div>`).join('');
}

function openAddProject() { openModal('project-modal'); }

async function saveProject() {
  const data = {
      name:        document.getElementById('proj-name').value.trim(),
      description: document.getElementById('proj-desc').value.trim(),
      tech_stack:  document.getElementById('proj-tech').value.trim(),
      github_url:  document.getElementById('proj-github').value.trim(),
      live_url:    document.getElementById('proj-live').value.trim(),
  };
  if (!data.name) { toast('❌ Project name required.'); return; }
  const res = await apiPost(`${API.projects}?action=add`, data);
  if (res.ok) { toast('✅ Project saved!'); closeModal('project-modal'); clearProjectForm(); await loadProjects(); refreshStats(); }
  else toast('❌ ' + res.msg);
}

async function deleteProject(id) {
  if (!confirm('Delete this project?')) return;
  const res = await apiPost(`${API.projects}?action=delete`, { id });
  if (res.ok) { toast('🗑️ Deleted.'); await loadProjects(); refreshStats(); }
}

function clearProjectForm() {
  ['proj-name','proj-desc','proj-tech','proj-github','proj-live'].forEach(id => {
      document.getElementById(id).value = '';
  });
}

// ═════════════════════ SKILLS ════════════════════════════════

let allSkills = [];

async function loadSkills() {
  const res = await apiGet(API.skills);
  allSkills  = res.ok ? res.skills : [];
  renderSkills();
}

function renderSkills() {
  const bars = document.getElementById('skills-bars');
  const tags = document.getElementById('skills-tags');

  if (!allSkills.length) {
      bars.innerHTML = '<p style="color:var(--text-dim)">No skills added yet.</p>';
      tags.innerHTML = '';
      return;
  }

  bars.innerHTML = allSkills.map(s => `
      <div class="skill-bar-wrap">
          <div class="skill-bar-label">
              <span>${esc(s.skill_name)}</span>
              <span style="color:var(--accent)">${s.level}%</span>
          </div>
          <div class="skill-bar-bg">
              <div class="skill-bar-fill" style="width:${s.level}%"></div>
          </div>
      </div>`).join('');

  tags.innerHTML = allSkills.map(s => `
      <div class="skill-tag">
          ${esc(s.skill_name)}
          <span class="tag-del" onclick="deleteSkill(${s.id})">×</span>
      </div>`).join('');
}

function openAddSkill() { openModal('skill-modal'); }

async function saveSkill() {
  const name  = document.getElementById('skill-name').value.trim();
  const level = parseInt(document.getElementById('skill-level').value) || 80;
  if (!name) { toast('❌ Skill name required.'); return; }
  const res = await apiPost(`${API.skills}?action=add`, { skill_name: name, level });
  if (res.ok) { toast('✅ Skill added!'); closeModal('skill-modal'); document.getElementById('skill-name').value=''; await loadSkills(); refreshStats(); }
  else toast('❌ ' + res.msg);
}

async function deleteSkill(id) {
  const res = await apiPost(`${API.skills}?action=delete`, { id });
  if (res.ok) { await loadSkills(); refreshStats(); }
}

// ═════════════════════ EXPERIENCE ════════════════════════════

let allExp = [];

async function loadExperience() {
  const res = await apiGet(API.experience);
  allExp     = res.ok ? res.experience : [];
  renderExperience();
}

function renderExperience() {
  const list = document.getElementById('experience-list');
  if (!allExp.length) {
      list.innerHTML = `<div class="empty-state">
          <div class="empty-icon">💼</div><p>No experience added yet.</p>
          <button class="btn-add" onclick="openAddExp()">+ Add Experience</button></div>`;
      return;
  }
  list.innerHTML = allExp.map(e => `
      <div class="exp-item">
          <div class="exp-dot"></div>
          <div class="exp-body">
              <div class="exp-title">${esc(e.job_title)} <span class="exp-company">@ ${esc(e.company)}</span></div>
              <div class="exp-duration">${esc(e.duration)}</div>
              <div class="exp-desc">${esc(e.description || '')}</div>
              <button class="btn-sm btn-danger" style="margin-top:0.5rem" onclick="deleteExp(${e.id})">Delete</button>
          </div>
      </div>`).join('');
}

function openAddExp() { openModal('exp-modal'); }

async function saveExp() {
  const data = {
      job_title:   document.getElementById('exp-title').value.trim(),
      company:     document.getElementById('exp-company').value.trim(),
      duration:    document.getElementById('exp-duration').value.trim(),
      description: document.getElementById('exp-desc').value.trim(),
  };
  if (!data.job_title || !data.company) { toast('❌ Title and company required.'); return; }
  const res = await apiPost(`${API.experience}?action=add`, data);
  if (res.ok) { toast('✅ Experience saved!'); closeModal('exp-modal'); clearExpForm(); await loadExperience(); refreshStats(); }
  else toast('❌ ' + res.msg);
}

async function deleteExp(id) {
  if (!confirm('Delete this entry?')) return;
  const res = await apiPost(`${API.experience}?action=delete`, { id });
  if (res.ok) { toast('🗑️ Deleted.'); await loadExperience(); }
}

function clearExpForm() {
  ['exp-title','exp-company','exp-duration','exp-desc'].forEach(id => {
      document.getElementById(id).value = '';
  });
}

// ═════════════════════ PROFILE ═══════════════════════════════

function openEditProfile() {
  const u = currentUser || {};
  document.getElementById('edit-name').value   = u.full_name   || '';
  document.getElementById('edit-role').value   = u.role_title  || '';
  document.getElementById('edit-bio').value    = u.bio         || '';
  document.getElementById('edit-status').value = u.status_text || '';
  openModal('profile-modal');
}

async function saveProfile() {
  const data = {
      full_name:   document.getElementById('edit-name').value.trim(),
      role_title:  document.getElementById('edit-role').value.trim(),
      bio:         document.getElementById('edit-bio').value.trim(),
      status_text: document.getElementById('edit-status').value.trim(),
  };
  const res = await apiPost(`${API.profile}?action=update`, data);
  if (res.ok) {
      currentUser = { ...currentUser, ...data };
      applyUserToUI();
      toast('✅ Profile updated!');
      closeModal('profile-modal');
  } else toast('❌ ' + res.msg);
}

// ═════════════════════ CONTACT ═══════════════════════════════

function openContactEdit() {
  const u = currentUser || {};
  document.getElementById('edit-github').value   = u.github   || '';
  document.getElementById('edit-linkedin').value = u.linkedin || '';
  document.getElementById('edit-website').value  = u.website  || '';
  openModal('contact-modal');
}

async function saveContact() {
  const data = {
      github:   document.getElementById('edit-github').value.trim(),
      linkedin: document.getElementById('edit-linkedin').value.trim(),
      website:  document.getElementById('edit-website').value.trim(),
  };
  const res = await apiPost(`${API.profile}?action=contact`, data);
  if (res.ok) {
      currentUser = { ...currentUser, ...data };
      applyUserToUI();
      toast('✅ Contact info saved!');
      closeModal('contact-modal');
  } else toast('❌ ' + res.msg);
}

// ═════════════════════ UI UTILS ══════════════════════════════

function openModal(id)  { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }

// Close modal on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
      e.target.classList.remove('active');
  }
});

function toast(msg, duration = 3000) {
  const t   = document.getElementById('toast');
  const ico = document.getElementById('toast-icon');
  const txt = document.getElementById('toast-msg');
  const isErr = msg.startsWith('❌') || msg.startsWith('⚠️');
  t.style.background = isErr ? '#ff4d4f' : '';
  ico.textContent = msg.substring(0, 2);
  txt.textContent = msg.substring(2).trim();
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

// Escape HTML to prevent XSS
function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}