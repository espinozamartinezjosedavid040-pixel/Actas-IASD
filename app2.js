function calcTesoreria() {
  const ant = parseFloat(state.tesoreria.saldoAnterior)||0, diez = parseFloat(state.tesoreria.diezmos)||0, ofr = parseFloat(state.tesoreria.ofrendas)||0, loc = parseFloat(state.tesoreria.fondosLocales)||0, sal = parseFloat(state.tesoreria.salidas)||0;
  const totalEnt = diez + ofr + loc, calcAct = ant + totalEnt - sal;
  return { ant, diez, ofr, loc, totalEnt, sal, finalAct: state.tesoreria.editarManual ? (parseFloat(state.tesoreria.saldoActualManual)||0) : calcAct };
}
function renderTesoreria() {
  const t = state.tesoreria, c = calcTesoreria();
  document.getElementById('tes-saldo-ant').value = t.saldoAnterior; document.getElementById('tes-diezmos').value = t.diezmos;
  document.getElementById('tes-ofrendas').value = t.ofrendas; document.getElementById('tes-locales').value = t.fondosLocales;
  document.getElementById('tes-salidas').value = t.salidas; document.getElementById('tes-obs').value = t.observaciones;
  document.getElementById('tes-manual-check').checked = !!t.editarManual;
  const act = document.getElementById('tes-saldo-actual'); act.readOnly = !t.editarManual; act.value = t.editarManual ? t.saldoActualManual : c.finalAct.toFixed(2);
  document.getElementById('sum-ant').textContent = formatMoney(c.ant); document.getElementById('sum-ent').textContent = formatMoney(c.totalEnt);
  document.getElementById('sum-sal').textContent = formatMoney(c.sal); document.getElementById('sum-act').textContent = formatMoney(c.finalAct);
}
[['tes-saldo-ant','saldoAnterior'],['tes-diezmos','diezmos'],['tes-ofrendas','ofrendas'],['tes-locales','fondosLocales'],['tes-salidas','salidas'],['tes-saldo-actual','saldoActualManual'],['tes-obs','observaciones']].forEach(([id,p]) => {
  document.getElementById(id).addEventListener('input', e => { state.tesoreria[p] = e.target.value; renderTesoreria(); saveState(); });
});
document.getElementById('tes-manual-check').addEventListener('change', e => { state.tesoreria.editarManual = e.target.checked; if (e.target.checked && !state.tesoreria.saldoActualManual) state.tesoreria.saldoActualManual = calcTesoreria().finalAct.toFixed(2); renderTesoreria(); saveState(); });

function addRolRow() { state.roles.push({ id: 'rol_'+Date.now()+Math.random().toString(16).slice(2,6), fecha: state.junta.fecha||todayISO(), culto: 'Sábado - Culto Divino', predicador: '', anciano: '' }); renderRoles(); saveState(); }
function updateRol(id,p,v) { const r = state.roles.find(x => x.id === id); if (r) { r[p] = v; if (p==='fecha') { const el = document.getElementById('rolday_'+id); if (el) el.textContent = getDayName(v); } saveState(); } }
function removeRol(id) { state.roles = state.roles.filter(r => r.id !== id); renderRoles(); saveState(); }
function renderRoles() {
  document.getElementById('roles-tbody').innerHTML = state.roles.length
    ? state.roles.map(r => `<tr><td><input type="date" value="${escapeHtml(r.fecha)}" onchange="updateRol('${r.id}','fecha',this.value)" /><small id="rolday_${r.id}" style="color:var(--muted);font-weight:700;">${escapeHtml(getDayName(r.fecha))}</small></td><td><input type="text" list="cultos-sugeridos" value="${escapeHtml(r.culto)}" oninput="updateRol('${r.id}','culto',this.value)" /></td><td><input type="text" value="${escapeHtml(r.predicador)}" placeholder="Predicador" oninput="updateRol('${r.id}','predicador',this.value)" /></td><td><input type="text" value="${escapeHtml(r.anciano)}" placeholder="Anciano" oninput="updateRol('${r.id}','anciano',this.value)" /></td><td><button type="button" class="btn btn-danger btn-sm" onclick="removeRol('${r.id}')">🗑️</button></td></tr>`).join('')
    : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:16px;">Sin fechas asignadas.</td></tr>';
}

function getMesAnioFromJunta() { const p = (state.junta.fecha||todayISO()).split('-'); return p.length>=2 ? `${p[1].padStart(2,'0')}-${p[0]}` : `12-${new Date().getFullYear()}`; }
function getNextMinutaCode() { let m = 0; state.minutas.forEach(x => { const p = parseInt((x.codigo||'').split('/')[0],10); if (!isNaN(p) && p > m) m = p; }); return `${String(m+1).padStart(3,'0')}/${getMesAnioFromJunta()}`; }
function addMinuta(pre = {}) { state.minutas.push({ id: 'min_'+Date.now()+Math.random().toString(16).slice(2,6), codigo: getNextMinutaCode(), titulo: pre.titulo||'', descripcion: pre.descripcion||'', favor: 0, contra: 0, abstenciones: 0 }); renderMinutas(); saveState(); }
function updateMinuta(id,p,v) { const m = state.minutas.find(x => x.id === id); if (!m) return; m[p] = (p==='favor'||p==='contra'||p==='abstenciones') ? Math.max(0, parseInt(v,10)||0) : v; saveState(); }
function adjustVote(id,p,d) { const m = state.minutas.find(x => x.id === id); if (!m) return; m[p] = Math.max(0, (parseInt(m[p],10)||0)+d); renderMinutas(); saveState(); }
function votarUnanimidad(id) { const m = state.minutas.find(x => x.id === id); if (!m) return; m.favor = getPresentesCount(); m.contra = 0; m.abstenciones = 0; renderMinutas(); saveState(); showToast(`Unanimidad (${m.favor})`); }
function removeMinuta(id) { if (!confirm('¿Eliminar minuta?')) return; state.minutas = state.minutas.filter(m => m.id !== id); renderMinutas(); saveState(); }
function syncMinutasMesAnio() { const s = getMesAnioFromJunta(); state.minutas.forEach((m,i) => { m.codigo = `${(m.codigo||'').split('/')[0]||String(i+1).padStart(3,'0')}/${s}`; }); renderMinutas(); saveState(); showToast(`Actualizado a /${s}`); }
function renderMinutas() {
  const pres = getPresentesCount();
  document.getElementById('minutas-list').innerHTML = state.minutas.length
    ? state.minutas.map(m => `<div class="minuta-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><div style="display:flex;align-items:center;gap:8px;"><span class="minuta-code-badge">VOTO</span><input type="text" value="${escapeHtml(m.codigo)}" style="width:160px;font-weight:800;color:var(--navy);" oninput="updateMinuta('${m.id}','codigo',this.value)" /></div><button type="button" class="btn btn-danger btn-sm" onclick="removeMinuta('${m.id}')">🗑️ Eliminar</button></div><div class="field"><label>Título</label><input type="text" value="${escapeHtml(m.titulo)}" placeholder="Título..." oninput="updateMinuta('${m.id}','titulo',this.value)" /></div><div class="field"><label>Descripción / Acuerdo</label><textarea placeholder="Se acuerda..." oninput="updateMinuta('${m.id}','descripcion',this.value)">${escapeHtml(m.descripcion)}</textarea></div><div class="vote-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><div><strong>Votación</strong> <span class="pill pill-presentes">Presentes: ${pres}</span></div><button type="button" class="btn btn-success btn-sm" onclick="votarUnanimidad('${m.id}')">✅ Unanimidad (${pres})</button></div><div class="vote-grid"><div class="vote-control"><label style="color:var(--success);">👍 A Favor</label><div class="mini-step"><button type="button" onclick="adjustVote('${m.id}','favor',-1)">−</button><input type="number" min="0" value="${m.favor}" oninput="updateMinuta('${m.id}','favor',this.value)" /><button type="button" onclick="adjustVote('${m.id}','favor',1)">+</button></div></div><div class="vote-control"><label style="color:var(--danger);">👎 En Contra</label><div class="mini-step"><button type="button" onclick="adjustVote('${m.id}','contra',-1)">−</button><input type="number" min="0" value="${m.contra}" oninput="updateMinuta('${m.id}','contra',this.value)" /><button type="button" onclick="adjustVote('${m.id}','contra',1)">+</button></div></div><div class="vote-control"><label style="color:var(--warning);">✋ Abstenc.</label><div class="mini-step"><button type="button" onclick="adjustVote('${m.id}','abstenciones',-1)">−</button><input type="number" min="0" value="${m.abstenciones}" oninput="updateMinuta('${m.id}','abstenciones',this.value)" /><button type="button" onclick="adjustVote('${m.id}','abstenciones',1)">+</button></div></div></div></div></div>`).join('')
    : `<div class="card" style="text-align:center;color:var(--muted);padding:24px;">Sin minutas todavía.<br><br><button type="button" class="btn btn-primary" onclick="addMinuta()">➕ Crear primera minuta (${getNextMinutaCode()})</button></div>`;
  updateTopCounters();
}

function renderLibros() {
  const q = (document.getElementById('libros-search').value || '').trim().toLowerCase();
  const fil = libros.filter(b => b.nombre.toLowerCase().includes(q) || (b.desc||'').toLowerCase().includes(q) || (b.pdfName||'').toLowerCase().includes(q));
  document.getElementById('libros-grid').innerHTML = fil.length
    ? fil.map(b => `<div class="book-card"><div><div style="display:flex;justify-content:space-between;gap:8px;"><h3 style="margin:0;font-size:17px;color:var(--navy);">📘 ${escapeHtml(b.nombre)}</h3><span style="font-size:12px;font-weight:700;color:var(--gold);">#${libros.indexOf(b)+1}</span></div><p style="margin:6px 0;font-size:13.5px;color:var(--muted);">${escapeHtml(b.desc||'')}</p><div class="book-meta">${b.pdfName?`<div>📄 ${escapeHtml(b.pdfName)} ${b.cloudPath?'☁️':''}</div>`:'<div>📄 Sin PDF</div>'}${b.url?'<div>🔗 Enlace listo</div>':''}</div></div><div style="display:flex;gap:8px;flex-wrap:wrap;">${(b.pdfName||b.cloudPath)?`<button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="abrirPdfLibro('${b.id}')">📖 Ver Libro</button>`:''}${b.url?`<a href="${escapeHtml(b.url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="flex:1;text-decoration:none;">🔗 Enlace</a>`:''}<button type="button" class="btn btn-gold btn-sm" onclick="openEditarLibro('${b.id}')">✏️ Editar / Subir</button></div></div>`).join('')
    : '<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);">No se encontraron libros.</div>';
}
function openEditarLibro(id) {
  const b = libros.find(x => x.id === id); if (!b) return;
  document.getElementById('edit-libro-id').value = b.id; document.getElementById('edit-libro-nombre').value = b.nombre;
  document.getElementById('edit-libro-desc').value = b.desc||''; document.getElementById('edit-libro-url').value = b.url||'';
  document.getElementById('edit-libro-pdf').value = ''; document.getElementById('edit-libro-pdf-info').textContent = b.pdfName ? `Actual: ${b.pdfName}` : 'Sin PDF.';
  document.getElementById('modal-libro').classList.add('open');
}
async function guardarEdicionLibro() {
  const id = document.getElementById('edit-libro-id').value, b = libros.find(x => x.id === id); if (!b) return;
  b.nombre = document.getElementById('edit-libro-nombre').value.trim() || b.nombre;
  b.desc = document.getElementById('edit-libro-desc').value.trim(); b.url = document.getElementById('edit-libro-url').value.trim();
  const fi = document.getElementById('edit-libro-pdf');
  if (fi.files && fi.files[0]) {
    const f = fi.files[0];
    await idbPutFile(b.id, { blob: f, name: f.name, type: f.type||'application/pdf' });
    b.pdfName = f.name;
    if (typeof uploadCloudPdf === 'function' && cloudUser) {
      showToast('☁️ Subiendo PDF a la nube...');
      const cp = await uploadCloudPdf(b.id, f);
      if (cp) b.cloudPath = cp;
    }
  }
  saveLibros(); renderLibros(); closeModal('modal-libro'); showToast('Libro guardado');
}
async function eliminarPdfLibro() {
  const id = document.getElementById('edit-libro-id').value, b = libros.find(x => x.id === id); if (!b) return;
  await idbDeleteFile(b.id);
  if (b.cloudPath && typeof deleteCloudPdf === 'function') await deleteCloudPdf(b.cloudPath);
  b.pdfName = ''; b.cloudPath = ''; saveLibros(); renderLibros();
  document.getElementById('edit-libro-pdf-info').textContent = 'PDF eliminado.'; showToast('PDF quitado');
}

let pdfDoc = null, pdfPage = 1;
async function renderPdfPage(num) {
  if (!pdfDoc) return;
  pdfPage = Math.max(1, Math.min(num, pdfDoc.numPages));
  document.getElementById('pdf-page-info').textContent = `Pág ${pdfPage} / ${pdfDoc.numPages}`;
  const page = await pdfDoc.getPage(pdfPage), canvas = document.getElementById('pdf-canvas'), wrap = document.getElementById('pdf-canvas-wrap');
  const vp1 = page.getViewport({ scale: 1 }), scale = Math.max(0.8, (wrap.clientWidth - 16) / vp1.width);
  const dpr = window.devicePixelRatio || 1, vp = page.getViewport({ scale: scale * dpr });
  canvas.width = vp.width; canvas.height = vp.height;
  canvas.style.width = `${vp.width / dpr}px`; canvas.style.height = `${vp.height / dpr}px`;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
}
function changePdfPage(delta) { if (pdfDoc) renderPdfPage(pdfPage + delta); }

async function abrirPdfLibro(id) {
  const b = libros.find(x => x.id === id);
  let rec = await idbGetFile(id);
  if ((!rec || !rec.blob || (b && b.pdfName && rec.name !== b.pdfName)) && b && b.cloudPath && typeof downloadCloudPdf === 'function') {
    showToast('☁️ Descargando de la nube (solo esta vez)...');
    const blob = await downloadCloudPdf(b.cloudPath);
    if (blob) { rec = { blob, name: b.pdfName || 'libro.pdf', type: 'application/pdf' }; await idbPutFile(id, rec); }
  }
  if (!rec || !rec.blob) return showToast('Inicia sesión en la nube o sube el PDF.');
  if (currentPdfUrl) URL.revokeObjectURL(currentPdfUrl);
  currentPdfUrl = URL.createObjectURL(rec.blob);
  document.getElementById('visor-pdf-title').textContent = `${b ? b.nombre : 'PDF'} — ${rec.name}`;
  const dl = document.getElementById('visor-pdf-download'); dl.href = currentPdfUrl; dl.download = rec.name || 'libro.pdf';
  document.getElementById('modal-visor-pdf').classList.add('open');

  if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const buf = await rec.blob.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    await renderPdfPage(1);
  } else {
    showToast('Toca "Guardar" para abrirlo sin internet');
  }
}
function cerrarVisorPdf() { pdfDoc = null; if (currentPdfUrl) { URL.revokeObjectURL(currentPdfUrl); currentPdfUrl = null; } closeModal('modal-visor-pdf'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
