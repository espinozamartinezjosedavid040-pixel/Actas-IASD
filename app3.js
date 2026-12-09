const sigCanvas = document.getElementById('sig-canvas'), sigCtx = sigCanvas.getContext('2d'); let isDrawing = false;
function initSignatureFromState() { sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height); if (state.cierre.firmaDataUrl) { const img = new Image(); img.onload = () => sigCtx.drawImage(img,0,0); img.src = state.cierre.firmaDataUrl; } }
function getPt(e) { const r = sigCanvas.getBoundingClientRect(), cx = e.touches?e.touches[0].clientX:e.clientX, cy = e.touches?e.touches[0].clientY:e.clientY; return { x:(cx-r.left)*(sigCanvas.width/r.width), y:(cy-r.top)*(sigCanvas.height/r.height) }; }
function startDraw(e) { isDrawing = true; const p = getPt(e); sigCtx.beginPath(); sigCtx.moveTo(p.x,p.y); sigCtx.lineWidth = 2.5; sigCtx.lineCap = 'round'; sigCtx.strokeStyle = '#13294B'; }
function moveDraw(e) { if (!isDrawing) return; if (e.cancelable) e.preventDefault(); const p = getPt(e); sigCtx.lineTo(p.x,p.y); sigCtx.stroke(); }
function endDraw() { if (!isDrawing) return; isDrawing = false; state.cierre.firmaDataUrl = sigCanvas.toDataURL('image/png'); saveState(); renderActaPreview(); }
sigCanvas.addEventListener('mousedown', startDraw); sigCanvas.addEventListener('mousemove', moveDraw); window.addEventListener('mouseup', endDraw);
sigCanvas.addEventListener('touchstart', startDraw, { passive:true }); sigCanvas.addEventListener('touchmove', moveDraw, { passive:false }); sigCanvas.addEventListener('touchend', endDraw);
function clearSignature() { sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height); state.cierre.firmaDataUrl = ''; saveState(); renderActaPreview(); }
[['cierre-hora','horaTermino'],['cierre-oracion','oracionFinal'],['cierre-secretario','secretario']].forEach(([id,p]) => document.getElementById(id).addEventListener('input', e => { state.cierre[p] = e.target.value; saveState(); renderActaPreview(); }));
function renderCierreInputs() { document.getElementById('cierre-hora').value = state.cierre.horaTermino||''; document.getElementById('cierre-oracion').value = state.cierre.oracionFinal||''; document.getElementById('cierre-secretario').value = state.cierre.secretario||''; }

function buildActaHTML() {
  const j = state.junta, c = calcTesoreria(), pres = getPresentesCount();
  const asR = state.asistencia.lista.length ? state.asistencia.lista.map((a,i) => `<tr><td>${i+1}</td><td>${escapeHtml(a.nombre)}</td><td>${escapeHtml(a.cargo)}</td></tr>`).join('') : '<tr><td colspan="3">Sin asistentes en lista.</td></tr>';
  const roR = state.roles.length ? state.roles.map(r => `<tr><td>${escapeHtml(r.fecha)} (${escapeHtml(getDayName(r.fecha))})</td><td>${escapeHtml(r.culto)}</td><td>${escapeHtml(r.predicador)}</td><td>${escapeHtml(r.anciano)}</td></tr>`).join('') : '<tr><td colspan="4">Sin roles.</td></tr>';
  const miH = state.minutas.length ? state.minutas.map(m => `<div class="print-minuta" style="border:1px solid #D9E1EC;border-left:4px solid #13294B;padding:10px;margin-bottom:8px;border-radius:6px;"><div style="font-weight:bold;color:#13294B;">Minuta / Voto ${escapeHtml(m.codigo)} — ${escapeHtml(m.titulo||'Sin título')}</div><div style="white-space:pre-wrap;margin:5px 0;">${escapeHtml(m.descripcion||'')}</div><div style="font-size:0.9em;"><strong>Votación</strong> (Presentes: ${pres}): A favor: <strong>${m.favor}</strong> | En contra: <strong>${m.contra}</strong> | Abstenciones: <strong>${m.abstenciones}</strong></div></div>`).join('') : '<p>Sin minutas.</p>';
  return `<div style="text-align:center;margin-bottom:14px;"><h1 style="margin:0;font-size:20px;color:#13294B;">${escapeHtml(j.iglesia)}</h1><div style="font-weight:bold;">ACTA DE JUNTA DIRECTIVA (${escapeHtml(j.tipo.toUpperCase())})</div><div style="color:#444;">Fecha: ${escapeHtml(formatDateReadable(j.fecha))}</div></div><h3>1. Apertura</h3><p><strong>Inicio junta:</strong> ${escapeHtml(j.horaInicio||'—')} | <strong>Oración:</strong> ${escapeHtml(j.horaOracion||'—')} | <strong>Oró:</strong> ${escapeHtml(j.quienOro||'—')}</p><h3>2. Asistencia (Presentes: ${pres})</h3><table><thead><tr><th>#</th><th>Nombre</th><th>Cargo</th></tr></thead><tbody>${asR}</tbody></table><h3>3. Tesorería</h3><p><strong>Saldo Ant:</strong> ${formatMoney(c.ant)} | <strong>Diezmos:</strong> ${formatMoney(c.diez)} | <strong>Ofrendas:</strong> ${formatMoney(c.ofr)} | <strong>Locales:</strong> ${formatMoney(c.loc)}<br><strong>Total Entradas:</strong> ${formatMoney(c.totalEnt)} | <strong>Salidas:</strong> ${formatMoney(c.sal)} | <strong>Saldo Actual:</strong> <u>${formatMoney(c.finalAct)}</u></p>${state.tesoreria.observaciones?`<p><strong>Obs:</strong> ${escapeHtml(state.tesoreria.observaciones)}</p>`:''}<h3>4. Rol de Predicadores</h3><table><thead><tr><th>Fecha</th><th>Culto</th><th>Predicador</th><th>Anciano</th></tr></thead><tbody>${roR}</tbody></table><h3>5. Minutas y Votos</h3>${miH}<h3>6. Término y Cierre</h3><p><strong>Término:</strong> ${escapeHtml(state.cierre.horaTermino||'—')} | <strong>Oración final:</strong> ${escapeHtml(state.cierre.oracionFinal||'—')}</p><div style="margin-top:20px;text-align:center;">${state.cierre.firmaDataUrl?`<img src="${state.cierre.firmaDataUrl}" class="print-sig-img" style="max-height:70px;" />`:'<div style="height:36px;"></div>'}<div style="border-top:1px solid #333;width:240px;margin:4px auto 0;padding-top:4px;"><strong>${escapeHtml(state.cierre.secretario||'Secretario/a')}</strong><br><small>Secretario/a</small></div></div>`;
}
function renderActaPreview() { const h = buildActaHTML(); document.getElementById('acta-preview-box').innerHTML = h; document.getElementById('printable-acta').innerHTML = h; }
function imprimirActaPDF() { renderActaPreview(); window.print(); }
async function copiarActaTexto() {
  const j = state.junta, c = calcTesoreria(), pres = getPresentesCount();
  let t = `${j.iglesia.toUpperCase()}\nACTA (${j.tipo.toUpperCase()}) - ${formatDateReadable(j.fecha)}\n\n1. APERTURA: Inicio ${j.horaInicio||'—'} | Oración ${j.horaOracion||'—'} | Oró: ${j.quienOro||'—'}\n\n2. ASISTENCIA (Presentes: ${pres})\n`;
  t += (state.asistencia.lista.length ? state.asistencia.lista.map((a,i)=>`${i+1}. ${a.nombre} (${a.cargo})`).join('\n') : '(Sin lista)') + '\n\n';
  t += `3. TESORERÍA: Ant ${formatMoney(c.ant)} | Entradas ${formatMoney(c.totalEnt)} | Salidas ${formatMoney(c.sal)} | Actual ${formatMoney(c.finalAct)}\n${state.tesoreria.observaciones?'Obs: '+state.tesoreria.observaciones+'\n':''}\n`;
  t += `4. ROLES:\n${state.roles.length?state.roles.map(r=>`• ${r.fecha} | ${r.culto} | ${r.predicador||'—'} | Anc: ${r.anciano||'—'}`).join('\n'):'(Sin roles)'}\n\n`;
  t += `5. MINUTAS:\n${state.minutas.length?state.minutas.map(m=>`VOTO ${m.codigo}: ${m.titulo}\n${m.descripcion}\n(Presentes ${pres}: Favor ${m.favor}, Contra ${m.contra}, Abst ${m.abstenciones})`).join('\n---\n'):'(Sin minutas)'}\n\n`;
  t += `6. CIERRE: Término ${state.cierre.horaTermino||'—'} | Oró: ${state.cierre.oracionFinal||'—'} | Sec: ${state.cierre.secretario||'—'}`;
  try { await navigator.clipboard.writeText(t); } catch(e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  showToast('¡Acta copiada!');
}
function getHistorial() { try { return JSON.parse(localStorage.getItem(LS_HISTORY) || '[]'); } catch(e) { return []; } }
function archivarYNuevaJunta() {
  if (!confirm('¿Guardar esta acta en historial y empezar una nueva?')) return;
  const h = getHistorial(), i = h.findIndex(x => x.id === state.id);
  if (i >= 0) h[i] = state; else h.unshift(state);
  localStorage.setItem(LS_HISTORY, JSON.stringify(h));
  const ig = state.junta.iglesia, sec = state.cierre.secretario;
  state = createEmptyState(); state.junta.iglesia = ig; state.cierre.secretario = sec;
  renderAll(); saveState(); switchSection('inicio'); showToast('Acta archivada');
}
function openHistorialModal() {
  const h = getHistorial();
  document.getElementById('historial-list').innerHTML = h.length
    ? h.map(x => `<div class="list-row"><div><strong>${escapeHtml(x.junta.iglesia)}</strong><div style="font-size:13px;color:var(--muted);">${escapeHtml(formatDateReadable(x.junta.fecha))} • ${x.minutas.length} minutas</div></div><div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" onclick="cargarDesdeHistorial('${x.id}')">📂 Abrir</button><button type="button" class="btn btn-danger btn-sm" onclick="borrarDeHistorial('${x.id}')">🗑️</button></div></div>`).join('')
    : '<div style="text-align:center;color:var(--muted);padding:18px;">Sin actas archivadas.</div>';
  document.getElementById('modal-historial').classList.add('open');
}
function cargarDesdeHistorial(id) { const x = getHistorial().find(h => h.id === id); if (!x) return; state = { ...createEmptyState(), ...x }; renderAll(); saveState(); closeModal('modal-historial'); showToast('Acta cargada'); }
function borrarDeHistorial(id) { if (!confirm('¿Borrar?')) return; localStorage.setItem(LS_HISTORY, JSON.stringify(getHistorial().filter(h => h.id !== id))); openHistorialModal(); }

function renderAll() { renderInicio(); renderAsistencia(); renderAgenda(); renderTesoreria(); renderRoles(); renderMinutas(); renderLibros(); renderCierreInputs(); initSignatureFromState(); renderActaPreview(); updateTopCounters(); }
renderAll();
