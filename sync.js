const DEFAULT_SB_URL = 'https://fnvxbjbjcbzgkiwzbdtf.supabase.co';
const DEFAULT_SB_KEY = 'sb_publishable_WF6e-6BXiDtmt6rbNv8myQ_0ZQjnSYP';
const LS_SB_CFG = 'iasd_sb_cfg_v1', LS_UPDATED = 'iasd_updated_at_v1';

let sb = null, cloudUser = null, sbChannel = null, cloudTimer = null;

function getSbConfig() {
  if (!DEFAULT_SB_URL.startsWith('PEGA_')) return { url: DEFAULT_SB_URL, key: DEFAULT_SB_KEY };
  try { return JSON.parse(localStorage.getItem(LS_SB_CFG) || '{}'); } catch(e) { return {}; }
}

function initSupabaseClient() {
  if (typeof supabase === 'undefined') return false;
  const cfg = getSbConfig();
  if (!cfg.url || !cfg.key) return false;
  sb = supabase.createClient(cfg.url.trim(), cfg.key.trim());
  return true;
}

function openSyncModal() {
  const cfg = getSbConfig();
  const box = document.getElementById('sb-config-box');
  box.style.display = (!DEFAULT_SB_URL.startsWith('PEGA_')) ? 'none' : 'block';
  if (cfg.url) document.getElementById('sb-url-input').value = cfg.url;
  if (cfg.key) document.getElementById('sb-key-input').value = cfg.key;
  refreshAuthUI();
  document.getElementById('modal-sync').classList.add('open');
}

function guardarConfigNube() {
  const url = document.getElementById('sb-url-input').value.trim();
  const key = document.getElementById('sb-key-input').value.trim();
  if (!url || !key) return showToast('Pega la URL y la Key');
  localStorage.setItem(LS_SB_CFG, JSON.stringify({ url, key }));
  initSupabaseClient();
  showToast('Nube configurada');
  refreshAuthUI();
}

function refreshAuthUI() {
  const pill = document.getElementById('pill-sync');
  const msg = document.getElementById('sync-status-msg');
  const outBox = document.getElementById('auth-logged-out');
  const inBox = document.getElementById('auth-logged-in');
  if (cloudUser) {
    pill.textContent = `☁️ ${cloudUser.email}`;
    pill.classList.add('online');
    msg.textContent = 'Estado: ☁️ Sincronización automática activa';
    document.getElementById('auth-user-email').textContent = cloudUser.email;
    outBox.style.display = 'none'; inBox.style.display = 'block';
  } else {
    pill.textContent = '☁️ Iniciar Sesión';
    pill.classList.remove('online');
    msg.textContent = 'Inicia sesión con tu correo para sincronizar Tablet y Celular';
    outBox.style.display = 'block'; inBox.style.display = 'none';
  }
}

async function registrarCorreo() {
  if (!sb && !initSupabaseClient()) return showToast('Falta configurar URL y Key de Supabase');
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-pass').value;
  if (!email || password.length < 6) return showToast('Usa un correo válido y contraseña de 6+ caracteres');
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return showToast('Error: ' + error.message);
  if (data.user) { cloudUser = data.user; await onUserSignedIn(); showToast('¡Cuenta creada y vinculada!'); }
}

async function entrarCorreo() {
  if (!sb && !initSupabaseClient()) return showToast('Falta configurar URL y Key de Supabase');
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-pass').value;
  if (!email || !password) return showToast('Escribe correo y contraseña');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return showToast('Error: ' + error.message);
  cloudUser = data.user; await onUserSignedIn(); showToast('¡Sesión iniciada!');
}

async function cerrarSesionCorreo() {
  if (sb) await sb.auth.signOut();
  if (sbChannel && sb) sb.removeChannel(sbChannel);
  cloudUser = null; sbChannel = null; refreshAuthUI(); showToast('Sesión cerrada');
}

function applyCloudPayload(pkg, cloudMs) {
  isApplyingRemote = true;
  if (pkg.state) state = { ...createEmptyState(), ...pkg.state };
  if (pkg.libros) { libros = pkg.libros; saveLibros({ skipSync: true }); }
  if (pkg.historial) localStorage.setItem(LS_HISTORY, JSON.stringify(pkg.historial));
  if (pkg.plantilla) localStorage.setItem(LS_TEMPLATE, pkg.plantilla);
  if (cloudMs) localStorage.setItem(LS_UPDATED, String(cloudMs));
  saveState({ skipSync: true });
  renderAll();
  isApplyingRemote = false;
}

async function pushToCloud() {
  if (!sb || !cloudUser) return;
  const nowIso = new Date().toISOString();
  const payload = { state, libros, historial: getHistorial(), plantilla: localStorage.getItem(LS_TEMPLATE) || null };
  const { error } = await sb.from('iasd_data').upsert({ user_id: cloudUser.id, payload, updated_at: nowIso });
  if (!error) localStorage.setItem(LS_UPDATED, String(new Date(nowIso).getTime()));
}

async function pullFromCloud(force = false) {
  if (!sb || !cloudUser) return;
  const { data, error } = await sb.from('iasd_data').select('payload, updated_at').eq('user_id', cloudUser.id).maybeSingle();
  if (error) return;
  if (!data) { await pushToCloud(); return; }
  const cloudMs = new Date(data.updated_at).getTime();
  const localMs = parseInt(localStorage.getItem(LS_UPDATED) || '0', 10);
  if (force || cloudMs > localMs + 1000) {
    applyCloudPayload(data.payload || {}, cloudMs);
    showToast('☁️ Datos actualizados desde la nube');
  } else if (localMs > cloudMs + 1000) {
    await pushToCloud();
  }
}

async function onUserSignedIn() {
  refreshAuthUI();
  await pullFromCloud(false);
  if (sbChannel) sb.removeChannel(sbChannel);
  sbChannel = sb.channel('sync_' + cloudUser.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'iasd_data', filter: `user_id=eq.${cloudUser.id}` }, (p) => {
      if (!p.new || !p.new.payload) return;
      const cloudMs = new Date(p.new.updated_at).getTime();
      const localMs = parseInt(localStorage.getItem(LS_UPDATED) || '0', 10);
      if (cloudMs > localMs + 1500) { applyCloudPayload(p.new.payload, cloudMs); showToast('☁️ Sincronizado automáticamente'); }
    }).subscribe();
}

function scheduleP2PBroadcast() {
  localStorage.setItem(LS_UPDATED, String(Date.now()));
  if (!sb || !cloudUser) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => pushToCloud(), 900);
}

async function uploadCloudPdf(bookId, file) {
  if (!sb || !cloudUser) return null;
  const path = `${cloudUser.id}/${bookId}.pdf`;
  const { error } = await sb.storage.from('libros-iasd').upload(path, file, { upsert: true, contentType: 'application/pdf' });
  if (error) { showToast('Error subiendo a nube: ' + error.message); return null; }
  return path;
}

async function downloadCloudPdf(path) {
  if (!sb || !cloudUser || !path) return null;
  const { data, error } = await sb.storage.from('libros-iasd').download(path);
  return error ? null : data;
}

async function deleteCloudPdf(path) {
  if (!sb || !cloudUser || !path) return;
  await sb.storage.from('libros-iasd').remove([path]);
}

async function exportarPaqueteCompleto() {
  const file = new File([JSON.stringify({ app: 'secretaria-iasd-v1', state, libros, historial: getHistorial(), plantilla: localStorage.getItem(LS_TEMPLATE) || null })], `respaldo-iasd-${state.junta.fecha || todayISO()}.json`, { type: 'application/json' });
  const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  showToast('Respaldo descargado');
}

async function importarPaqueteCompleto(e) {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  try {
    const pkg = JSON.parse(await f.text()); if (pkg.app !== 'secretaria-iasd-v1') return showToast('Archivo no válido');
    applyCloudPayload(pkg, Date.now()); await pushToCloud(); closeModal('modal-sync'); showToast('Respaldo cargado');
  } catch(err) { showToast('Error al leer archivo'); }
  e.target.value = '';
}

window.addEventListener('load', async () => {
  if (initSupabaseClient()) {
    const { data } = await sb.auth.getSession();
    if (data && data.session && data.session.user) { cloudUser = data.session.user; await onUserSignedIn(); }
    else refreshAuthUI();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && cloudUser) pullFromCloud(false); });
