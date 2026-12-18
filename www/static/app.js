let currentScanData = null;
let activeFilter = 'all';
let darkgptHistory = [];

document.addEventListener('DOMContentLoaded', () => {
  loadInitialReport();
  loadIOCDatabase();

  const phoneInput = document.getElementById('phone-input');
  if (phoneInput) {
    phoneInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') performPhoneScan();
    });
  }
});

async function loadInitialReport() {
  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/report');
    const data = await res.json();
    renderReport(data);
  } catch (err) {
    console.error('Failed to load initial report:', err);
  }
}

async function triggerScan() {
  const btn = document.getElementById('btn-scan');
  const scanText = document.getElementById('scan-text');
  const banner = document.getElementById('scan-progress-banner');
  
  btn.disabled = true;
  scanText.textContent = 'Memindai...';
  banner.classList.remove('hidden');

  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/scan', { method: 'POST' });
    const result = await res.json();
    if (result.success && result.data) {
      renderReport(result.data);
    }
  } catch (err) {
    alert('Gagal menjalankan pemindaian: ' + err.message);
  } finally {
    btn.disabled = false;
    scanText.textContent = 'Pindai Ulang';
    banner.classList.add('hidden');
  }
}

function renderReport(data) {
  currentScanData = data;

  const scoreElem = document.getElementById('security-score');
  const circleElem = document.getElementById('score-circle');
  const pillElem = document.getElementById('status-pill');
  const headlineElem = document.getElementById('status-headline');
  const descElem = document.getElementById('status-desc');
  const metaTime = document.getElementById('meta-time');
  const metaDuration = document.getElementById('meta-duration');

  scoreElem.textContent = data.security_score;
  metaTime.textContent = data.timestamp;
  metaDuration.textContent = data.duration_seconds;
  descElem.textContent = data.status_desc;

  circleElem.className = 'score-circle';
  pillElem.className = 'hero-status-pill';

  if (data.status === 'HEALTHY') {
    circleElem.classList.add('status-healthy');
    pillElem.classList.add('pill-healthy');
    pillElem.textContent = 'STATUS: BERSIH & AMAN';
    headlineElem.textContent = 'Perangkat Bersih dari Spyware & Penyadapan';
  } else if (data.status === 'MODERATE') {
    circleElem.classList.add('status-moderate');
    pillElem.classList.add('pill-moderate');
    pillElem.textContent = 'STATUS: MODERAT';
    headlineElem.textContent = 'Izin Normal Berjalan, Tidak Ditemukan Penyadapan';
  } else if (data.status === 'WARNING') {
    circleElem.classList.add('status-warning');
    pillElem.classList.add('pill-warning');
    pillElem.textContent = 'STATUS: PERLU TINJAUAN';
    headlineElem.textContent = 'Terdeteksi Aplikasi dengan Izin Sensitif Tinggi';
  } else {
    circleElem.classList.add('status-critical');
    pillElem.classList.add('pill-critical');
    pillElem.textContent = 'STATUS: BAHAYA TINGGI';
    headlineElem.textContent = 'Peringatan: Potensi Artefak Spyware Ditemukan!';
  }

  document.getElementById('val-total-apps').textContent = data.stats.total_apps_scanned;
  document.getElementById('val-critical').textContent = data.stats.critical_threats;
  document.getElementById('val-medium').textContent = data.stats.medium_risk_threats;
  document.getElementById('val-storage').textContent = data.storage.scanned_files + ' file';
  document.getElementById('tab-app-count').textContent = data.stats.total_apps_scanned;

  const recomContainer = document.getElementById('recom-list');
  recomContainer.innerHTML = '';
  data.recommendations.forEach(r => {
    const div = document.createElement('div');
    div.className = 'recom-item';
    div.innerHTML = `<span>🛡️</span><span>${escapeHtml(r)}</span>`;
    recomContainer.appendChild(div);
  });

  renderApps(data.apps);
  renderStorage(data.storage);
  if (data.system_forensics) {
    renderSystemForensics(data.system_forensics);
  }
}

function renderApps(apps) {
  const container = document.getElementById('apps-container');
  container.innerHTML = '';

  const searchVal = (document.getElementById('app-search')?.value || '').toLowerCase();

  const filtered = apps.filter(app => {
    const matchSearch = app.label.toLowerCase().includes(searchVal) || app.package.toLowerCase().includes(searchVal);
    if (!matchSearch) return false;

    if (activeFilter === 'threats') {
      return app.risk_level === 'CRITICAL' || app.risk_level === 'HIGH' || app.risk_level === 'MEDIUM';
    } else if (activeFilter === 'clean') {
      return app.risk_level === 'LOW' || app.risk_level === 'CLEAN';
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = '<div class="card-panel" style="text-align:center; color: var(--text-muted);">Tidak ada aplikasi yang cocok dengan kriteria filter.</div>';
    return;
  }

  filtered.forEach(app => {
    const item = document.createElement('div');
    item.className = `app-item risk-${app.risk_level.toLowerCase()}`;

    let riskBadgeClass = 'badge-clean';
    if (app.risk_level === 'CRITICAL') riskBadgeClass = 'badge-critical';
    else if (app.risk_level === 'HIGH') riskBadgeClass = 'badge-high';
    else if (app.risk_level === 'MEDIUM') riskBadgeClass = 'badge-medium';

    let launcherInfo = app.has_launcher ? '• Ikon Menu: Ada' : '• <span style="color:#f97316">Ikon Menu: Tidak Ada (Stealth)</span>';
    let sideloadInfo = app.is_sideloaded
      ? `• <span style="color:var(--amber); font-weight:600;">Sideloaded (${escapeHtml(app.installer)})</span>`
      : `• <span style="color:var(--emerald);">Sumber: ${escapeHtml(app.installer || 'Play Store')}</span>`;
    let sdkInfo = app.target_sdk ? `• targetSDK ${app.target_sdk}` : '';

    let permBadges = '';
    if (app.high_risk_permissions && app.high_risk_permissions.length > 0) {
      permBadges = app.high_risk_permissions.map(p => {
        let tagClass = p.weight >= 15 ? 'perm-danger' : 'perm-warn';
        let simpleName = p.permission.replace('android.permission.', '');
        return `<span class="perm-tag ${tagClass}" title="${escapeHtml(p.desc)}">${simpleName}</span>`;
      }).join(' ');
    }

    let findingsHtml = '';
    if (app.findings && app.findings.length > 0) {
      findingsHtml = `<div class="app-findings-box"><strong>Temuan:</strong> ${app.findings.map(f => escapeHtml(f)).join('<br>')}</div>`;
    }

    item.innerHTML = `
      <div class="app-item-header">
        <div class="app-title-group">
          <div>
            <div class="app-name">${escapeHtml(app.label)} <span class="app-pkg">(${escapeHtml(app.package)})</span></div>
            <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 2px;">
              v${escapeHtml(app.version)} ${launcherInfo} ${sideloadInfo} ${sdkInfo} • Skor Risiko: ${app.risk_score}
            </div>
          </div>
        </div>
        <div class="badge-risk ${riskBadgeClass}">${app.risk_level}</div>
      </div>
      ${findingsHtml}
      ${permBadges ? `<div class="app-perms-summary">${permBadges}</div>` : ''}
    `;

    container.appendChild(item);
  });
}

function renderStorage(storage) {
  const container = document.getElementById('storage-container');
  if (!storage || storage.findings.length === 0) {
    container.innerHTML = `
      <div style="padding: 16px; background: rgba(16, 185, 129, 0.08); border-radius: 8px; border: 1px solid rgba(16, 185, 129, 0.2);">
        <p style="color: var(--emerald); font-weight: 600;">✓ Tidak ditemukan berkas berbahaya atau payload tersembunyi</p>
        <p style="font-size: 0.78rem; color: var(--text-muted); margin-top: 4px;">Telah memindai ${storage.scanned_files} berkas di penyimpanan internal (/sdcard). Tidak ada biner ELF, DEX asing, atau staged droppers.</p>
      </div>
    `;
    return;
  }

  let html = `<div style="display:flex; flex-direction:column; gap:10px;">`;
  storage.findings.forEach(f => {
    html += `
      <div class="app-item risk-high">
        <div style="font-weight:700; font-size:0.88rem; color:var(--amber);">${escapeHtml(f.file)}</div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(f.detail)}</div>
      </div>
    `;
  });
  html += `</div>`;
  container.innerHTML = html;
}

/* Phone Forensics Lookup */
async function performPhoneScan() {
  const numInput = document.getElementById('phone-input').value.trim();
  const card = document.getElementById('phone-result-card');
  if (!numInput) return;

  card.classList.remove('hidden');
  card.innerHTML = '<div style="color:var(--text-muted); text-align:center; padding:16px;">🔍 Menghubungi database HLR & menjalankan analisis forensik nomor...</div>';

  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/phone-lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number: numInput })
    });
    const d = await res.json();

    if (d.error || (!d.is_valid && !d.is_possible)) {
      card.innerHTML = `
        <div style="padding:14px; background:var(--crimson-bg); border:1px solid var(--crimson); border-radius:8px;">
          <strong style="color:var(--crimson);">Format Nomor Tidak Valid</strong>
          <p style="font-size:0.8rem; margin-top:4px; color:var(--text-muted);">Pastikan nomor yang Anda masukkan menyertakan awalan 08xxx atau format internasional +62xxx.</p>
        </div>
      `;
      return;
    }

    let spamBadgeClass = 'badge-clean';
    if (d.spam_level === 'CRITICAL') spamBadgeClass = 'badge-critical';
    else if (d.spam_level === 'SUSPICIOUS') spamBadgeClass = 'badge-medium';

    let indicatorsHtml = '';
    if (d.spam_indicators && d.spam_indicators.length > 0) {
      indicatorsHtml = `
        <div style="margin-top:12px; background:rgba(239,68,68,0.1); border-left:3px solid var(--crimson); padding:10px; border-radius:4px;">
          <strong style="color:var(--crimson); font-size:0.8rem;">⚠️ Indikasi Ancaman / Anomali Ditemukan:</strong>
          <ul style="font-size:0.78rem; margin-left:18px; margin-top:4px; color:#fca5a5;">
            ${d.spam_indicators.map(i => `<li>${escapeHtml(i)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="phone-header-row">
        <div>
          <div class="phone-primary-number">${escapeHtml(d.international_format || d.e164_format)}</div>
          <div class="phone-format-sub">Format Nasional: ${escapeHtml(d.national_format)} • E.164: ${escapeHtml(d.e164_format)}</div>
        </div>
        <div class="badge-risk ${spamBadgeClass}">RISIKO SPAM: ${d.spam_level} (${d.spam_risk_score}/100)</div>
      </div>

      <div class="phone-grid-details">
        <div class="detail-block">
          <div class="detail-label">Operator / Provider HLR</div>
          <div class="detail-val" style="color:var(--cyan);">${escapeHtml(d.carrier)}</div>
        </div>
        <div class="detail-block">
          <div class="detail-label">Tipe Saluran</div>
          <div class="detail-val">${escapeHtml(d.line_type)}</div>
        </div>
        <div class="detail-block">
          <div class="detail-label">Negara / Zona Waktu</div>
          <div class="detail-val">${escapeHtml(d.country_name)} (${escapeHtml(d.timezones.join(', '))})</div>
        </div>
        <div class="detail-block">
          <div class="detail-label">Wilayah Alokasi Registrasi</div>
          <div class="detail-val" style="color:var(--amber);">${escapeHtml(d.location.city || d.location.description)}</div>
        </div>
      </div>

      ${indicatorsHtml}

      <div class="map-card-section">
        <div class="map-header">
          <div class="map-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            <span>Estimasi Wilayah Alokasi HLR (Google Maps)</span>
          </div>
          <a href="${d.location.google_maps_url}" target="_blank" rel="noopener noreferrer" class="btn-maps">
            Buka di Google Maps ↗
          </a>
        </div>
        <div style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-muted);">
          Koordinat Wilayah: ${d.location.latitude}, ${d.location.longitude}
        </div>
        <div class="map-disclaimer">
          ℹ️ ${escapeHtml(d.location.disclaimer)}
        </div>
      </div>

      <div class="pivot-links-group">
        <a href="${d.pivots.whatsapp_url}" target="_blank" rel="noopener noreferrer" class="pivot-btn wa">
          💬 Buka WhatsApp Chat
        </a>
        <a href="${d.pivots.telegram_url}" target="_blank" rel="noopener noreferrer" class="pivot-btn tg">
          ✈️ Cek Akun Telegram
        </a>
        <a href="${d.pivots.google_dork_url}" target="_blank" rel="noopener noreferrer" class="pivot-btn google">
          🔎 Google Dork Laporan Penipuan
        </a>
        <a href="${d.pivots.truecaller_url}" target="_blank" rel="noopener noreferrer" class="pivot-btn tc">
          📞 Cek Truecaller Web
        </a>
      </div>
    `;
  } catch (err) {
    card.innerHTML = `<div style="color:var(--crimson); padding:10px;">Gagal memproses forensik nomor: ${err.message}</div>`;
  }
}

async function loadIOCDatabase() {
  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/iocs');
    const data = await res.json();
    const container = document.getElementById('ioc-list-container');
    
    let html = `
      <table class="ioc-table">
        <thead>
          <tr>
            <th>Domain C2 / Server Penyadapan Terverifikasi</th>
            <th>Tipe Ancaman</th>
            <th>Tingkat Keparahan</th>
          </tr>
        </thead>
        <tbody>
    `;

    data.known_apt_domains.forEach(d => {
      html += `
        <tr>
          <td><span style="color:var(--crimson); font-weight:600;">${escapeHtml(d)}</span></td>
          <td>Pegasus / Predator C2 Relay</td>
          <td><span class="badge-risk badge-critical">CRITICAL</span></td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
  } catch (err) {
    console.error('Error loading IOC database:', err);
  }
}

async function performLookup() {
  const query = document.getElementById('lookup-input').value.trim();
  const resContainer = document.getElementById('lookup-results');
  if (!query) return;

  resContainer.innerHTML = '<div style="color:var(--text-muted);">Memeriksa basis data intelijen ancaman...</div>';

  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/lookup-hash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: query })
    });
    const result = await res.json();

    if (!result.found) {
      resContainer.innerHTML = `
        <div style="padding: 12px; background: rgba(16, 185, 129, 0.08); border-radius: 8px; border: 1px solid rgba(16, 185, 129, 0.2);">
          <span style="color:var(--emerald); font-weight:600;">✓ Tidak Cocok Dengan Signature Ancaman Dikenal</span>
          <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px;">Kueri '${escapeHtml(query)}' tidak ditemukan dalam basis data Pegasus, Predator, atau commercial stalkerware.</p>
        </div>
      `;
    } else {
      let matchesHtml = result.matches.map(m => `
        <div class="app-item risk-critical" style="margin-top:8px;">
          <div style="font-weight:700; color:var(--crimson);">⚠️ PERINGATAN: Cocok Dengan ${escapeHtml(m.type.toUpperCase())}</div>
          <div style="font-family:var(--font-mono); font-size:0.8rem; margin-top:2px;">Target: ${escapeHtml(m.target)}</div>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">Detail: ${escapeHtml(JSON.stringify(m.info))}</div>
        </div>
      `).join('');
      resContainer.innerHTML = matchesHtml;
    }
  } catch (err) {
    resContainer.innerHTML = `<div style="color:var(--crimson);">Gagal melakukan pencarian: ${err.message}</div>`;
  }
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));

  event.currentTarget.classList.add('active');
  const target = document.getElementById('tab-' + tabId);
  if (target) target.classList.add('active');
}

function setAppFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  event.currentTarget.classList.add('active');
  if (currentScanData) {
    renderApps(currentScanData.apps);
  }
}

function filterApps() {
  if (currentScanData) {
    renderApps(currentScanData.apps);
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* System & Process Forensics */
async function loadSystemForensics() {
  const container = document.getElementById('system-forensics-container');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted); padding:12px;">🔍 Mengaudit properti Android, antarmuka jaringan, proses, dan startup...</div>';
  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/system');
    const json = await res.json();
    if (json.success && json.data) {
      renderSystemForensics(json.data);
    }
  } catch (err) {
    container.innerHTML = `<div style="color:var(--crimson);">Gagal memuat audit sistem: ${err.message}</div>`;
  }
}

function renderSystemForensics(sys) {
  const container = document.getElementById('system-forensics-container');
  if (!container || !sys) return;
  const p = sys.posture || {};
  const adbBadge = p.adbd_running
    ? '<span class="badge-risk badge-medium">ADB AKTIF</span>'
    : '<span class="badge-risk badge-clean">NONAKTIF</span>';
  const bootBadge = p.verified_boot === 'green'
    ? '<span class="badge-risk badge-clean">GREEN (TERVERIFIKASI)</span>'
    : `<span class="badge-risk badge-high">${escapeHtml(p.verified_boot || 'UNKNOWN')}</span>`;

  const netRows = (sys.network_interfaces || []).map(n =>
    `<span class="perm-tag perm-warn" style="color:var(--cyan);">${escapeHtml(n.interface)}: ${escapeHtml(n.ip)}</span>`
  ).join(' ') || '<span style="color:var(--text-dim);">Tidak ada antarmuka non-loopback</span>';

  const anomalies = [...(sys.process_anomalies || []), ...(sys.persistence_findings || [])];
  const anomalyHtml = anomalies.length > 0
    ? anomalies.map(a => `<div class="app-item risk-critical" style="margin-top:8px;">⚠️ ${escapeHtml(a)}</div>`).join('')
    : '<div style="padding:10px; background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.2); border-radius:8px; color:var(--emerald); margin-top:10px;">✓ Tidak ditemukan anomali proses atau skrip startup mencurigakan.</div>';

  const procRows = (sys.top_processes || []).slice(0, 12).map(pr => `
    <tr>
      <td>${escapeHtml(pr.pid)}</td>
      <td>${escapeHtml(pr.user)}</td>
      <td>${escapeHtml(pr.cpu)}%</td>
      <td>${escapeHtml(pr.mem)}%</td>
      <td style="font-family:var(--font-mono); font-size:0.72rem; word-break:break-all;">${escapeHtml(pr.command)}</td>
    </tr>
  `).join('');

  container.innerHTML = `
    <div class="phone-grid-details">
      <div class="detail-block">
        <div class="detail-label">Perangkat & OS</div>
        <div class="detail-val">${escapeHtml(p.brand)} ${escapeHtml(p.model)} (Android ${escapeHtml(p.android_version)})</div>
      </div>
      <div class="detail-block">
        <div class="detail-label">Security Patch</div>
        <div class="detail-val" style="color:var(--cyan);">${escapeHtml(p.security_patch)}</div>
      </div>
      <div class="detail-block">
        <div class="detail-label">Verified Boot & Enkripsi</div>
        <div class="detail-val">${bootBadge} • ${escapeHtml(p.crypto_state)}</div>
      </div>
      <div class="detail-block">
        <div class="detail-label">ADB Debugging Daemon</div>
        <div class="detail-val">${adbBadge}</div>
      </div>
    </div>
    <div style="margin-top:12px;">
      <strong style="font-size:0.8rem; color:var(--text-muted);">Antarmuka Jaringan Aktif:</strong>
      <div style="margin-top:6px;">${netRows}</div>
    </div>
    ${anomalyHtml}
    <div style="margin-top:14px;">
      <strong style="font-size:0.8rem; color:var(--text-muted);">Proses Aktif Lingkungan Termux/Ubuntu (${sys.total_processes || 0} total):</strong>
      <table class="ioc-table" style="margin-top:6px;">
        <thead><tr><th>PID</th><th>User</th><th>CPU</th><th>MEM</th><th>Command</th></tr></thead>
        <tbody>${procRows}</tbody>
      </table>
    </div>
  `;
}

/* DarkGPT Functions */
function setDarkGPTPrompt(prompt, mode) {
  const input = document.getElementById('darkgpt-input');
  const modeSel = document.getElementById('darkgpt-mode');
  if (modeSel && mode) modeSel.value = mode;
  if (input) {
    input.value = prompt;
    input.focus();
  }
}

function runDeviceTriage() {
  setDarkGPTPrompt(
    'Lakukan audit triage forensik mendalam terhadap hasil pemindaian perangkat ini: identifikasi risiko utama (aplikasi sideloaded, izin agresif, status ADB, proses, dan storage) serta susun langkah mitigasi prioritas.',
    'triage'
  );
  sendDarkGPTMessage();
}

function renderMarkdown(raw) {
  let text = escapeHtml(raw || '');
  text = text.replace(/```([\s\S]*?)```/g, '<pre style="background:rgba(0,0,0,0.35); padding:10px; border-radius:6px; overflow-x:auto; font-family:var(--font-mono); font-size:0.76rem; margin:6px 0;"><code>$1</code></pre>');
  text = text.replace(/^### (.*)$/gm, '<h4 style="color:var(--cyan); margin:8px 0 4px;">$1</h4>');
  text = text.replace(/^## (.*)$/gm, '<h3 style="color:var(--cyan); margin:10px 0 4px;">$1</h3>');
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\n/g, '<br>');
  return text;
}

async function sendDarkGPTMessage() {
  const input = document.getElementById('darkgpt-input');
  const chatbox = document.getElementById('darkgpt-chatbox');
  const btn = document.getElementById('btn-darkgpt-send');
  const mode = document.getElementById('darkgpt-mode')?.value || 'general';
  const includeScan = document.getElementById('darkgpt-include-scan')?.checked ?? true;
  const text = (input?.value || '').trim();
  if (!text) return;

  const userDiv = document.createElement('div');
  userDiv.className = 'darkgpt-msg user';
  userDiv.innerHTML = `<strong>Anda:</strong><br>${escapeHtml(text).replace(/\n/g, '<br>')}`;
  chatbox.appendChild(userDiv);
  input.value = '';
  chatbox.scrollTop = chatbox.scrollHeight;

  const botDiv = document.createElement('div');
  botDiv.className = 'darkgpt-msg bot';
  botDiv.innerHTML = '<em>⚡ DarkGPT sedang menganalisis data & vektor intelijen...</em>';
  chatbox.appendChild(botDiv);
  chatbox.scrollTop = chatbox.scrollHeight;

  btn.disabled = true;

  try {
    const res = await fetch('https://takes-fleece-seven-machinery.trycloudflare.com/api/darkgpt/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: text,
        mode: mode,
        history: darkgptHistory.slice(-6),
        include_scan: includeScan
      })
    });
    const d = await res.json();
    if (d.success && d.reply) {
      darkgptHistory.push({ role: 'user', content: text });
      darkgptHistory.push({ role: 'assistant', content: d.reply });
      botDiv.innerHTML = `<strong>DarkGPT Dispatch (${escapeHtml(mode.toUpperCase())}):</strong><br>${renderMarkdown(d.reply)}`;
    } else {
      botDiv.innerHTML = `<span style="color:var(--crimson)">Gagal memproses kueri: ${escapeHtml(d.error || 'Unknown error')}</span>`;
    }
  } catch (err) {
    botDiv.innerHTML = `<span style="color:var(--crimson)">Error koneksi DarkGPT: ${err.message}</span>`;
  } finally {
    btn.disabled = false;
    chatbox.scrollTop = chatbox.scrollHeight;
  }
}
