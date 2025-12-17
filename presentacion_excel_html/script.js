/* Presentación ejecutiva (sin frameworks) */
const $ = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));

let DATA = null;
let slideIndex = 0;

const fmtCOP = (n, digits=0) => {
  const isNum = typeof n === 'number' && Number.isFinite(n);
  if(!isNum) return '—';
  return new Intl.NumberFormat('es-CO', {
    style:'currency',
    currency:'COP',
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  }).format(n);
};

function kpi(title, value){
  const div = document.createElement('div');
  div.className = 'kpi';
  div.innerHTML = `<div class="kpi-title">${title}</div><div class="kpi-value">${value}</div>`;
  return div;
}

/* ---------- Mini charts (Canvas) ---------- */
function setupCanvas(c){
  const ctx = c.getContext('2d');
  const ratio = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const w = c.width, h = c.height;
  c.width = w * ratio; c.height = h * ratio;
  c.style.width = w + 'px'; c.style.height = h + 'px';
  ctx.setTransform(ratio,0,0,ratio,0,0);
  return ctx;
}

function clear(ctx, w, h){
  ctx.clearRect(0,0,w,h);
}

function drawCardTitle(ctx, title, x, y){
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(234,240,255,0.72)';
  ctx.fillText(title, x, y);
}

function drawBarChart(canvas, labels, values, opts={}){
  const ctx = setupCanvas(canvas);
  const W = parseInt(canvas.style.width,10) || canvas.width;
  const H = parseInt(canvas.style.height,10) || canvas.height;
  clear(ctx, W, H);

  const pad = 36;
  const top = 28;
  const bottom = 46;
  const left = 52;
  const right = 20;

  const plotW = W - left - right;
  const plotH = H - top - bottom;

  const maxV = Math.max(...values.map(v => (typeof v === 'number' ? v : 0)), 1);
  const bars = values.length;
  const gap = Math.max(10, Math.floor(plotW * 0.04));
  const bw = Math.max(18, Math.floor((plotW - gap*(bars-1)) / bars));

  // grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for(let i=0;i<=4;i++){
    const y = top + (plotH*(i/4));
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left+plotW, y);
    ctx.stroke();
  }

  // bars
  for(let i=0;i<bars;i++){
    const v = values[i] || 0;
    const h = (v/maxV) * plotH;
    const x = left + i*(bw+gap);
    const y = top + (plotH - h);

    const grad = ctx.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,'rgba(147,197,253,0.85)');
    grad.addColorStop(1,'rgba(167,139,250,0.55)');
    ctx.fillStyle = grad;

    roundRect(ctx, x, y, bw, h, 14);
    ctx.fill();

    // labels
    ctx.fillStyle = 'rgba(234,240,255,0.75)';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    wrapText(ctx, labels[i], x, top+plotH+18, bw, 13);

    ctx.fillStyle = 'rgba(234,240,255,0.95)';
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    const txt = fmtCOP(v, opts.digits ?? 0);
    const tw = ctx.measureText(txt).width;
    ctx.fillText(txt, x + (bw - tw)/2, Math.max(18, y - 8));
  }

  // y-axis label (simple)
  ctx.fillStyle = 'rgba(234,240,255,0.55)';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('COP', 14, 18);
}

function drawDonut(canvas, parts, opts={}){
  const ctx = setupCanvas(canvas);
  const W = parseInt(canvas.style.width,10) || canvas.width;
  const H = parseInt(canvas.style.height,10) || canvas.height;
  clear(ctx, W, H);

  const cx = W * 0.36;
  const cy = H * 0.52;
  const r = Math.min(W, H) * 0.28;
  const thick = r * 0.44;

  const total = parts.reduce((a,p)=>a+(p.value||0),0) || 1;

  const colors = [
    ['rgba(147,197,253,0.88)','rgba(147,197,253,0.38)'],
    ['rgba(167,139,250,0.86)','rgba(167,139,250,0.34)'],
    ['rgba(34,211,238,0.82)','rgba(34,211,238,0.30)'],
    ['rgba(251,191,36,0.82)','rgba(251,191,36,0.30)'],
  ];

  let a0 = -Math.PI/2;
  parts.forEach((p, i) => {
    const val = p.value || 0;
    const a1 = a0 + (val/total) * Math.PI*2;

    const grad = ctx.createLinearGradient(cx-r, cy-r, cx+r, cy+r);
    const c = colors[i % colors.length];
    grad.addColorStop(0, c[0]);
    grad.addColorStop(1, c[1]);

    ctx.strokeStyle = grad;
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.stroke();

    a0 = a1;
  });

  // inner
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - thick/2 - 2, 0, Math.PI*2);
  ctx.fill();

  // center text
  ctx.fillStyle = 'rgba(234,240,255,0.92)';
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  const t1 = opts.centerTitle || 'Total';
  const t2 = opts.centerValue || fmtCOP(total, opts.digits ?? 0);
  ctx.fillText(t1, cx - ctx.measureText(t1).width/2, cy - 4);
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(t2, cx - ctx.measureText(t2).width/2, cy + 22);

  // legend
  const lx = W * 0.70;
  let ly = H * 0.30;
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  parts.forEach((p,i)=>{
    const val = p.value||0;
    const pct = (val/total)*100;
    const c = colors[i % colors.length][0];
    ctx.fillStyle = c;
    roundRect(ctx, lx, ly-10, 12, 12, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(234,240,255,0.88)';
    const name = p.label;
    ctx.fillText(name, lx+18, ly);
    ctx.fillStyle = 'rgba(234,240,255,0.72)';
    const line = `${pct.toFixed(1)}% · ${fmtCOP(val, opts.digits ?? 0)}`;
    ctx.fillText(line, lx+18, ly+16);
    ly += 44;
  });
}

function drawTimeline(canvas, items){
  const ctx = setupCanvas(canvas);
  const W = parseInt(canvas.style.width,10) || canvas.width;
  const H = parseInt(canvas.style.height,10) || canvas.height;
  clear(ctx, W, H);

  const left = 70;
  const right = 30;
  const top = 60;
  const bottom = 70;
  const plotW = W - left - right;
  const plotH = H - top - bottom;

  // baseline
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(left, top + plotH/2);
  ctx.lineTo(left+plotW, top + plotH/2);
  ctx.stroke();

  // points
  const n = items.length;
  for(let i=0;i<n;i++){
    const x = left + (plotW * (n===1?0.5:i/(n-1)));
    const y = top + plotH/2;

    // glow
    const g = ctx.createRadialGradient(x,y,2,x,y,18);
    g.addColorStop(0,'rgba(147,197,253,0.75)');
    g.addColorStop(1,'rgba(147,197,253,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x,y,18,0,Math.PI*2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x,y,7,0,Math.PI*2);
    ctx.fill();

    // label
    ctx.fillStyle = 'rgba(234,240,255,0.85)';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    const t = items[i].label;
    ctx.fillText(t, x - ctx.measureText(t).width/2, y - 18);

    ctx.fillStyle = 'rgba(234,240,255,0.72)';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    const v = fmtCOP(items[i].value, items[i].digits ?? 0);
    ctx.fillText(v, x - ctx.measureText(v).width/2, y + 28);
  }

  // title
  ctx.fillStyle = 'rgba(234,240,255,0.72)';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillText('Hitos', 18, 28);
}

/* ---------- Helpers ---------- */
function roundRect(ctx, x, y, w, h, r){
  const rr = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+rr, y);
  ctx.arcTo(x+w, y, x+w, y+h, rr);
  ctx.arcTo(x+w, y+h, x, y+h, rr);
  ctx.arcTo(x, y+h, x, y, rr);
  ctx.arcTo(x, y, x+w, y, rr);
  ctx.closePath();
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight){
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for(let n=0;n<words.length;n++){
    const test = line + words[n] + ' ';
    const w = ctx.measureText(test).width;
    if(w > maxWidth && n > 0){
      ctx.fillText(line.trim(), x + (maxWidth-ctx.measureText(line.trim()).width)/2, yy);
      line = words[n] + ' ';
      yy += lineHeight;
    }else{
      line = test;
    }
  }
  ctx.fillText(line.trim(), x + (maxWidth-ctx.measureText(line.trim()).width)/2, yy);
}

/* ---------- Deck navigation ---------- */
function slides(){
  return $$('.slide');
}
function setSlide(i, {scroll=true}={}){
  const s = slides();
  slideIndex = Math.max(0, Math.min(i, s.length-1));
  s.forEach((el, idx) => el.classList.toggle('active', idx===slideIndex));

  // dots
  $$('#dots .dot').forEach((d, idx)=> d.classList.toggle('active', idx===slideIndex));

  // update brand subtitle
  const t = s[slideIndex].dataset.title || `Slide ${slideIndex+1}`;
  $('#brandSub').textContent = `${t} · ${slideIndex+1}/${s.length}`;

  // render charts when visible (simple: render all every time, lightweight)
  renderCharts();

  if(scroll){
    // in mobile stacked mode, scroll into view
    if(getComputedStyle($('.slide')).position !== 'absolute'){
      s[slideIndex].scrollIntoView({behavior:'smooth', block:'start'});
    }
  }
}
function next(){ setSlide(slideIndex+1); }
function prev(){ setSlide(slideIndex-1); }

function buildDots(){
  const dots = $('#dots');
  dots.innerHTML = '';
  slides().forEach((_, i)=>{
    const d = document.createElement('button');
    d.className = 'dot' + (i===0?' active':'');
    d.title = slides()[i].dataset.title || `Slide ${i+1}`;
    d.addEventListener('click', ()=>setSlide(i));
    dots.appendChild(d);
  });
}

/* ---------- Modal index ---------- */
function openModal(){
  const modal = $('#modal');
  const list = $('#modalList');
  list.innerHTML = '';
  slides().forEach((sl, i)=>{
    const item = document.createElement('div');
    item.className='index-item';
    const title = sl.dataset.title || `Slide ${i+1}`;
    item.innerHTML = `<div class="t">${i+1}. ${title}</div><div class="s">Ir a esta sección</div>`;
    item.addEventListener('click', ()=>{ closeModal(); setSlide(i); });
    list.appendChild(item);
  });
  modal.classList.add('show');
}
function closeModal(){ $('#modal').classList.remove('show'); }

/* ---------- Data -> UI ---------- */
function render(){
  const m = DATA.meta;
  $('#title').textContent = m.titulo;
  $('#brandSub').textContent = `${new Date(m.fecha).toLocaleDateString('es-CO',{year:'numeric',month:'long',day:'2-digit'})} · ${m.moneda}`;

  // Hero KPIs
  const h1 = DATA.hoja1;
  const hero = $('#kpiHero');
  hero.innerHTML = '';
  hero.appendChild(kpi('Presupuesto disponible', fmtCOP(h1.presupuesto_disponible)));
  hero.appendChild(kpi('Acta 49 (Nov 2025)', fmtCOP(h1.valor_acta49_noviembre_2025)));
  hero.appendChild(kpi('Saldo proyectado al 26 Ene 2026', fmtCOP(h1.saldo_despues_pago.despues_26ene)));

  // Summary bullets
  const bullets = $('#summaryBullets');
  bullets.innerHTML = '';
  const pctEj = (h1.cierre_contrato.ejecutado_proyectado / (h1.cierre_contrato.ejecutado_proyectado + h1.cierre_contrato.sin_ejecutar_proyectado)) * 100;
  const b = [
    `Presupuesto disponible: <b>${fmtCOP(h1.presupuesto_disponible)}</b>.`,
    `Proyección de pago Diciembre 2025: <b>${fmtCOP(h1.proyectado_diciembre_2025)}</b>.`,
    `Saldo proyectado al 26 Ene 2026: <b>${fmtCOP(h1.saldo_despues_pago.despues_26ene)}</b>.`,
    `Al cierre del contrato se proyecta <b>${pctEj.toFixed(1)}%</b> ejecutado y <b>${(100-pctEj).toFixed(1)}%</b> sin ejecutar.`,
  ];
  b.forEach(html=>{
    const li = document.createElement('li');
    li.innerHTML = html;
    bullets.appendChild(li);
  });

  // Slide 3 values
  $('#presupuestoDisponible').textContent = fmtCOP(h1.presupuesto_disponible);
  $('#saldoNov').textContent = fmtCOP(h1.saldo_despues_pago.despues_noviembre);
  $('#saldoDic').textContent = fmtCOP(h1.saldo_despues_pago.despues_diciembre);
  $('#saldoEne').textContent = fmtCOP(h1.saldo_despues_pago.despues_26ene);

  const tb = $('#tablaPeriodos tbody');
  tb.innerHTML='';
  h1.periodos.forEach(p=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${p.periodo}</td><td style="text-align:right">${fmtCOP(p.valor)}</td>`;
    tb.appendChild(tr);
  });

  // Cierre KPIs
  const cierre = $('#kpiCierre');
  cierre.innerHTML = '';
  cierre.appendChild(kpi('Ejecutado proyectado', fmtCOP(h1.cierre_contrato.ejecutado_proyectado)));
  cierre.appendChild(kpi('Sin ejecutar proyectado', fmtCOP(h1.cierre_contrato.sin_ejecutar_proyectado)));
  cierre.appendChild(kpi('Total proyección', fmtCOP(h1.cierre_contrato.ejecutado_proyectado + h1.cierre_contrato.sin_ejecutar_proyectado)));

  // Convenios KPIs + table
  const h2 = DATA.hoja2;
  const kc = $('#kpiConvenios');
  kc.innerHTML = '';
  kc.appendChild(kpi('Presupuesto total convenios', fmtCOP(h2.presupuesto_total_convenios)));
  kc.appendChild(kpi('Subtotal convenios', fmtCOP(h2.subtotal_convenios)));
  kc.appendChild(kpi('Saldo después de pago (proyectado)', fmtCOP(h2.saldo_despues_pago_proyectado)));

  const tc = $('#tablaConvenios tbody');
  tc.innerHTML = '';
  h2.convenios.forEach(x=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${x.nombre}</td><td style="text-align:right">${fmtCOP(x.valor)}</td>`;
    tc.appendChild(tr);
  });

  // Ejecución bullets
  const be = $('#bulletsEjecucion');
  be.innerHTML='';
  const totalEjec = h2.ejecucion_proyectada.reduce((a,i)=>a+(i.valor||0),0);
  const items = [
    `Cuenta Noviembre 2025: <b>${fmtCOP(h2.subtotal_convenios)}</b>.`,
    `A ejecutar en Diciembre 2025: <b>${fmtCOP(h2.ejecucion_proyectada[0].valor, 0)}</b>.`,
    `A ejecutar hasta 26 Ene 2026: <b>${fmtCOP(h2.ejecucion_proyectada[1].valor, 0)}</b>.`,
    `Saldo esperado posterior: <b>${fmtCOP(h2.saldo_final)}</b>.`
  ];
  items.forEach(html=>{
    const li=document.createElement('li');
    li.innerHTML=html;
    be.appendChild(li);
  });

  $('#mensajeFinal').textContent =
    `Con base en la proyección, la ejecución de convenios está planificada en dos hitos (Diciembre y 26 de Enero), `+
    `manteniendo control del saldo y visibilidad del avance para cierre.`;
}

/* ---------- Charts render ---------- */
function renderCharts(){
  if(!DATA) return;

  // Slide 2: proyecciones
  drawBarChart(
    $('#chartProyecciones'),
    ['Acta 49 (Nov 2025)','Proyectado Dic 2025','Proyectado al 26 Ene 2026'],
    [DATA.hoja1.valor_acta49_noviembre_2025, DATA.hoja1.proyectado_diciembre_2025, DATA.hoja1.proyectado_hasta_26ene_2026]
  );

  // Slide 3: periodos
  drawBarChart(
    $('#chartPeriodos'),
    DATA.hoja1.periodos.map(p=>p.periodo.replace('  ',' ')),
    DATA.hoja1.periodos.map(p=>p.valor)
  );

  // Slide 4: cierre donut
  drawDonut(
    $('#chartCierre'),
    [
      {label:'Ejecutado', value: DATA.hoja1.cierre_contrato.ejecutado_proyectado},
      {label:'Sin ejecutar', value: DATA.hoja1.cierre_contrato.sin_ejecutar_proyectado},
    ],
    {centerTitle:'Total', centerValue: fmtCOP(DATA.hoja1.cierre_contrato.ejecutado_proyectado + DATA.hoja1.cierre_contrato.sin_ejecutar_proyectado)}
  );

  // Slide 5: convenios donut
  drawDonut(
    $('#chartConvenios'),
    DATA.hoja2.convenios.map(c=>({label:c.nombre, value:c.valor})),
    {centerTitle:'Subtotal', centerValue: fmtCOP(DATA.hoja2.subtotal_convenios)}
  );

  // Slide 6: timeline
  drawTimeline(
    $('#chartTimeline'),
    DATA.hoja2.ejecucion_proyectada.map(x=>({label:x.hito, value:x.valor}))
  );
}

/* ---------- Events ---------- */
function fullScreenToggle(){
  if(!document.fullscreenElement){
    document.documentElement.requestFullscreen?.();
  }else{
    document.exitFullscreen?.();
  }
}

async function init(){
  const res = await fetch('./data.json', {cache:'no-store'});
  DATA = await res.json();

  buildDots();
  render();
  setSlide(0, {scroll:false});

  $('#next').addEventListener('click', next);
  $('#prev').addEventListener('click', prev);

  $('#btnRestart').addEventListener('click', ()=>setSlide(0));
  $('#btnFull').addEventListener('click', fullScreenToggle);
  $('#btnOverview').addEventListener('click', openModal);
  $('#modalClose').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', (e)=>{ if(e.target.id==='modal') closeModal(); });

  $('#btnExport').addEventListener('click', ()=>window.print());

  window.addEventListener('keydown', (e)=>{
    if(e.key==='ArrowRight' || e.key==='PageDown') next();
    if(e.key==='ArrowLeft' || e.key==='PageUp') prev();
    if(e.key==='Home') setSlide(0);
    if(e.key==='End') setSlide(slides().length-1);
    if(e.key==='f' || e.key==='F') fullScreenToggle();
    if(e.key==='Escape') closeModal();
    if(e.key==='o' || e.key==='O') openModal();
  });

  // wheel navigation (desktop)
  let wheelLock = false;
  window.addEventListener('wheel', (e)=>{
    if(getComputedStyle($('.slide')).position !== 'absolute') return; // mobile stacked
    if(wheelLock) return;
    if(Math.abs(e.deltaY) < 18) return;
    wheelLock = true;
    (e.deltaY > 0) ? next() : prev();
    setTimeout(()=>wheelLock=false, 380);
  }, {passive:true});

  window.addEventListener('resize', ()=>renderCharts());
}

init().catch(err=>{
  console.error(err);
  $('#brandSub').textContent = 'Error cargando datos';
});
