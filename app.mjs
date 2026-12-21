import { PUANLAR, saatOku, saatYaz, araligiDuzelt, sureYaz, programHatalari, cakismalar, enIyiRota, aceleciRota, ornekFestival } from './core.mjs';

const $ = id => document.getElementById(id);
const ANAHTAR = 'festival-rotasi-v1';
const SAHNE_RENK = ['#5fd7ff', '#ff8a3d', '#5fcf7a', '#ff5fb0', '#a35bff', '#ff8f86'];
const EN_COK_SAHNE = 6;
const VARSAYILAN_YURUME = 10;

// ---------- Durum ----------
let p = ornekFestival();
let tercih = { varis: '', ayrilis: '', kalis: 10 };
let rota = null, acele = null;
let setKutulari = [];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const yildiz = puan => PUANLAR[puan].kisa;

// ---------- Saklama ve paylaşım ----------
function kaydet() { try { localStorage.setItem(ANAHTAR, JSON.stringify({ p, tercih })); } catch { /* depolama kapalı */ } }
function yukle() {
  const h = location.hash.startsWith('#p=') ? location.hash.slice(3) : null;
  if (h) {
    try {
      const v = JSON.parse(decodeURIComponent(escape(atob(h.replace(/-/g, '+').replace(/_/g, '/')))));
      if (gecerliMi(v.p)) { p = v.p; tercih = { ...tercih, ...v.tercih }; history.replaceState(null, '', location.pathname); kaydet(); return; }
    } catch { /* bozuk bağlantı: kayıtlıya dön */ }
  }
  try {
    const v = JSON.parse(localStorage.getItem(ANAHTAR) || 'null');
    if (v && gecerliMi(v.p)) { p = v.p; tercih = { ...tercih, ...v.tercih }; }
  } catch { /* bozuk kayıt */ }
}
const gecerliMi = q => q && Array.isArray(q.sahneler) && Array.isArray(q.yurume) && Array.isArray(q.setler) && q.yurume.length === q.sahneler.length;
function baglantiUret() {
  const veri = btoa(unescape(encodeURIComponent(JSON.stringify({ p, tercih })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return location.href.split('#')[0] + '#p=' + veri;
}

// ---------- Hesap ----------
function secenekler() {
  const s = { enAzKalis: tercih.kalis };
  const ilk = p.setler.length ? Math.min(...p.setler.map(x => x.bas)) : 0;
  const v = saatOku(tercih.varis), a = saatOku(tercih.ayrilis);
  if (v !== null) s.varis = v < 360 ? v + 1440 : v;
  if (a !== null) { let x = a < 360 ? a + 1440 : a; if (s.varis !== undefined && x <= s.varis) x += 1440; s.ayrilis = x; }
  if (s.varis !== undefined && s.ayrilis === undefined) s.ayrilis = Math.max(s.varis, ...p.setler.map(x => x.son));
  if (s.ayrilis !== undefined && s.varis === undefined) s.varis = Math.min(ilk, s.ayrilis);
  return s;
}
function hesapla() {
  const h = programHatalari(p);
  $('hatalar').hidden = !h.length;
  $('hatalar').innerHTML = h.map(esc).join('<br>');
  const sec = secenekler();
  rota = enIyiRota(p, sec);
  acele = aceleciRota(p, sec);
}

// ---------- Program düzenleme ----------
function sahneleriCiz() {
  const k = $('sahneler'); k.innerHTML = '';
  p.sahneler.forEach((ad, i) => {
    const d = document.createElement('div'); d.className = 'sahne-satir';
    d.innerHTML = `<i style="background:${SAHNE_RENK[i % SAHNE_RENK.length]}"></i>`;
    const g = document.createElement('input'); g.value = ad; g.setAttribute('aria-label', `${i + 1}. sahnenin adı`);
    g.addEventListener('input', () => { p.sahneler[i] = g.value.trim() || `Sahne ${i + 1}`; degisti({ sahneler: false }); });
    const x = document.createElement('button'); x.className = 'sil'; x.textContent = '✕'; x.title = 'Sahneyi sil';
    x.disabled = p.sahneler.length <= 1;
    x.addEventListener('click', () => sahneSil(i));
    d.append(g, x); k.append(d);
  });
  $('sahneEkle').disabled = p.sahneler.length >= EN_COK_SAHNE;
}
function sahneSil(i) {
  const n = p.setler.filter(s => s.sahne === i).length;
  if (n && !confirm(`${p.sahneler[i]} sahnesindeki ${n} set de silinsin mi?`)) return;
  p.sahneler.splice(i, 1);
  p.yurume.splice(i, 1); p.yurume.forEach(r => r.splice(i, 1));
  p.setler = p.setler.filter(s => s.sahne !== i).map(s => ({ ...s, sahne: s.sahne > i ? s.sahne - 1 : s.sahne }));
  degisti();
}
$('sahneEkle').addEventListener('click', () => {
  if (p.sahneler.length >= EN_COK_SAHNE) return;
  p.sahneler.push(`Sahne ${p.sahneler.length + 1}`);
  p.yurume.forEach(r => r.push(VARSAYILAN_YURUME));
  p.yurume.push(p.sahneler.map((_, j) => (j === p.sahneler.length - 1 ? 0 : VARSAYILAN_YURUME)));
  degisti();
});

function setleriCiz() {
  const tb = $('setler'); tb.innerHTML = '';
  if (!p.setler.length) { tb.innerHTML = '<tr><td colspan="6" class="not">Henüz set yok. "+ Set ekle" ile başla ya da örnek festivali yükle.</td></tr>'; return; }
  for (const s of p.setler) {
    const r = document.createElement('tr');
    const sahne = document.createElement('select'); sahne.className = 'sahne-sec'; sahne.setAttribute('aria-label', 'Sahne');
    p.sahneler.forEach((ad, i) => sahne.add(new Option(ad, i, false, i === s.sahne)));
    sahne.addEventListener('change', () => { s.sahne = Number(sahne.value); degisti({ setler: false }); });
    const ad = document.createElement('input'); ad.className = 'grup'; ad.value = s.ad; ad.setAttribute('aria-label', 'Grup');
    ad.addEventListener('input', () => { s.ad = ad.value.trim() || 'Adsız'; degisti({ setler: false }); });
    const saatGir = (deger, ne) => {
      const g = document.createElement('input'); g.className = 'saat'; g.value = saatYaz(deger); g.inputMode = 'numeric'; g.setAttribute('aria-label', ne);
      g.addEventListener('change', () => {
        const v = saatOku(g.value);
        g.classList.toggle('hatali', v === null);
        if (v === null) return;
        if (ne === 'Başlar') {
          // başlangıç değişince setin süresi korunur (bitiş de kayar)
          const sure = s.son - s.bas;
          [s.bas, s.son] = araligiDuzelt(v, v + sure);
          sonG.value = saatYaz(s.son);
        } else [s.bas, s.son] = araligiDuzelt(s.bas, v);
        g.value = saatYaz(v);
        degisti({ setler: false });
      });
      return g;
    };
    const basG = saatGir(s.bas, 'Başlar'), sonG = saatGir(s.son, 'Biter');
    const puan = document.createElement('select'); puan.className = 'puan-sec'; puan.setAttribute('aria-label', 'Puanım');
    PUANLAR.forEach((x, i) => puan.add(new Option(x.kisa === '–' ? '– izlemem' : x.kisa, i, false, i === s.puan)));
    puan.addEventListener('change', () => { s.puan = Number(puan.value); degisti({ setler: false }); });
    const sil = document.createElement('button'); sil.className = 'sil'; sil.textContent = '✕'; sil.title = 'Seti sil';
    sil.addEventListener('click', () => { p.setler = p.setler.filter(x => x !== s); degisti(); });
    for (const el of [sahne, ad, basG, sonG, puan, sil]) { const td = document.createElement('td'); td.append(el); r.append(td); }
    tb.append(r);
  }
}
$('setEkle').addEventListener('click', () => {
  const son = p.setler.at(-1);
  const bas = son ? son.son + 15 : 14 * 60;
  p.setler.push({ id: Math.max(0, ...p.setler.map(s => s.id)) + 1, sahne: son ? son.sahne : 0, ad: 'Yeni grup', bas, son: bas + 60, puan: 2 });
  degisti();
  const g = $('setler').querySelectorAll('input.grup'); g[g.length - 1]?.select();
});

function yurumeCiz() {
  const k = $('yurume'); k.innerHTML = '';
  if (p.sahneler.length < 2) { k.innerHTML = '<p class="not">Tek sahne varken yürümek gerekmiyor.</p>'; return; }
  for (let i = 0; i < p.sahneler.length; i++) for (let j = i + 1; j < p.sahneler.length; j++) {
    const l = document.createElement('label');
    l.append(`${p.sahneler[i]} ↔ ${p.sahneler[j]}`);
    const g = document.createElement('input'); g.type = 'number'; g.min = 0; g.max = 120; g.value = p.yurume[i][j];
    g.addEventListener('input', () => {
      const v = Number(g.value), ok = Number.isInteger(v) && v >= 0 && v <= 120;
      g.classList.toggle('hatali', !ok);
      if (!ok) return;
      p.yurume[i][j] = p.yurume[j][i] = v; degisti({ yurume: false });
    });
    const dk = document.createElement('span'); dk.textContent = 'dk';
    l.append(g, dk); k.append(l);
  }
}

// ---------- Çizelge ----------
const PUAN_RENK = ['#241417', '#5a4a1e', '#b08a1e', '#ffcf3a'];
function cizelgeCiz() {
  const c = $('cizelge'), kutu = c.parentElement;
  setKutulari = [];
  const S = p.sahneler.length, sec = secenekler();
  const ilk = Math.min(sec.varis ?? Infinity, ...p.setler.map(s => s.bas)), son = Math.max(sec.ayrilis ?? -Infinity, ...p.setler.map(s => s.son));
  const solPay = 96, ust = 26, satir = 54;
  const bas = Number.isFinite(ilk) ? Math.floor(ilk / 60) * 60 : 14 * 60, bit = Number.isFinite(son) ? Math.ceil(son / 60) * 60 : 22 * 60;
  const W = Math.max(kutu.clientWidth || 800, solPay + (bit - bas) * 1.2), H = ust + S * satir + 8;
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px';
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const x = t => solPay + (t - bas) / (bit - bas) * (W - solPay - 10);
  const yOrta = s => ust + s * satir + satir / 2;
  // saat çizgileri
  ctx.font = '11px Rubik, sans-serif'; ctx.textAlign = 'center';
  for (let t = bas; t <= bit; t += 60) {
    ctx.strokeStyle = '#1f1214'; ctx.beginPath(); ctx.moveTo(x(t), ust - 4); ctx.lineTo(x(t), H - 6); ctx.stroke();
    ctx.fillStyle = '#c9b9a0'; ctx.fillText(saatYaz(t), x(t), 16);
  }
  // sahne adları
  ctx.textAlign = 'left';
  p.sahneler.forEach((ad, s) => {
    ctx.fillStyle = SAHNE_RENK[s % SAHNE_RENK.length]; ctx.fillRect(8, yOrta(s) - 14, 4, 28);
    ctx.fillStyle = '#fff1d2'; ctx.font = '600 13px Rubik, sans-serif';
    let a = ad; while (a.length > 2 && ctx.measureText(a).width > solPay - 24) a = a.slice(0, -2) + '…';
    ctx.fillText(a, 18, yOrta(s) + 4);
  });
  // setler
  const izlenen = new Map(rota.setler.map(s => [s.id, s.izlenen]));
  for (const s of p.setler) {
    if (!(s.sahne >= 0 && s.sahne < S)) continue;
    const x0 = x(s.bas) + 1, x1 = x(s.son) - 1, y0 = ust + s.sahne * satir + 6, h = satir - 12;
    ctx.fillStyle = PUAN_RENK[s.puan];
    yuvarlak(ctx, x0, y0, x1 - x0, h, 7); ctx.fill();
    if (s.puan === 3 && !izlenen.get(s.id)) { ctx.strokeStyle = '#ff8f86'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); yuvarlak(ctx, x0, y0, x1 - x0, h, 7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 6, y0, x1 - x0 - 12, h); ctx.clip();
    ctx.fillStyle = s.puan >= 2 ? '#0d0709' : '#fff1d2'; ctx.font = '600 12px Rubik, sans-serif';
    ctx.fillText(s.ad, x0 + 7, y0 + 18);
    ctx.font = '11px Rubik, sans-serif'; ctx.fillText(`${yildiz(s.puan)} ${saatYaz(s.bas)}`, x0 + 7, y0 + 33);
    ctx.restore();
    setKutulari.push({ id: s.id, x0, x1, y0, y1: y0 + h });
  }
  // rota
  if (rota.adimlar.length) {
    ctx.strokeStyle = '#5fcf7a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 4;
    ctx.beginPath();
    rota.adimlar.forEach((a, i) => {
      const yb = yOrta(a.tur === 'yuru' ? (a.nereden < 0 ? a.nereye : a.nereden) : a.sahne) + 19;
      const ys = yOrta(a.tur === 'yuru' ? a.nereye : a.sahne) + 19;
      if (i === 0) ctx.moveTo(x(a.bas), yb); else ctx.lineTo(x(a.bas), yb);
      ctx.lineTo(x(a.son), ys);
    });
    ctx.stroke(); ctx.shadowBlur = 0;
    // bekleme yerleri kesik
    ctx.strokeStyle = '#0d0709'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
    for (const a of rota.adimlar) if (a.tur === 'bekle') { ctx.beginPath(); ctx.moveTo(x(a.bas), yOrta(a.sahne) + 19); ctx.lineTo(x(a.son), yOrta(a.sahne) + 19); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  if (!p.setler.length) {
    ctx.fillStyle = '#c9b9a0'; ctx.font = '600 14px Rubik, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Set ekleyince program burada belirir.', W / 2, H / 2 + 4);
  }
}
function yuvarlak(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
$('cizelge').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  const k = setKutulari.find(b => px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1);
  if (!k) return;
  const s = p.setler.find(x => x.id === k.id); s.puan = (s.puan + 1) % PUANLAR.length;
  degisti();
});

// ---------- Rota ----------
function rotaCiz() {
  const r = rota;
  const ad = id => p.setler.find(s => s.id === id);
  $('kIzle').textContent = p.setler.length ? sureYaz(r.izlenen) : '–';
  $('kYuru').textContent = p.setler.length ? sureYaz(r.yurunen) : '–';
  $('kBos').textContent = p.setler.length ? sureYaz(r.bekleme) : '–';
  $('kKacan').textContent = p.setler.length ? String(r.kacan.length) : '–';
  // aceleci ile kıyas
  const k = $('kiyas');
  if (!p.setler.some(s => s.puan > 0)) k.innerHTML = 'Puan verdiğin set yok. Setlere ★ verince rota çıkar.';
  else {
    const fark = acele.puan > 0 ? (r.puan - acele.puan) / acele.puan * 100 : 0;
    const p3 = r.setler.filter(s => s.puan === 3).reduce((t, s) => t + s.izlenen, 0), a3 = acele.setler.filter(s => s.puan === 3).reduce((t, s) => t + s.izlenen, 0);
    k.innerHTML = fark > 0.5
      ? `Her an en sevdiğine koşan biri <b>${sureYaz(acele.izlenen)}</b> izleyip <b>${sureYaz(acele.yurunen)}</b> yürürdü. Bu rota ★★★ setlerden <b>${sureYaz(p3)}</b> izletiyor (onda ${sureYaz(a3)}) ve puanı <b>%${Math.round(fark)}</b> daha yüksek.`
      : `Bu programda her an en sevdiğine koşmak da aynı kadar iyi sonuç veriyor.`;
    if (r.kacan.length) k.innerHTML += ` <b style="color:var(--kirmizi-yazi)">Kaçan ★★★:</b> ${r.kacan.map(id => esc(ad(id).ad)).join(', ')}. Çizelgede kırmızı kesik çerçeveli.`;
  }
  // adımlar
  const ol = $('adimlar'); ol.innerHTML = '';
  for (const a of r.adimlar) {
    const li = document.createElement('li'); li.className = a.tur;
    const sure = a.son - a.bas;
    if (a.tur === 'izle') {
      const s = ad(a.set), tamami = a.bas <= s.bas && a.son >= s.son;
      const not = tamami ? 'baştan sona' : a.bas > s.bas && a.son < s.son ? `ortasından ${sureYaz(sure)}` : a.bas > s.bas ? `son ${sureYaz(sure)}` : `ilk ${sureYaz(sure)}`;
      li.innerHTML = `<span class="zaman">${saatYaz(a.bas)}–${saatYaz(a.son)}</span><span><b>${esc(s.ad)}</b> <span class="yildiz">${yildiz(s.puan)}</span> <small>· ${esc(p.sahneler[a.sahne])} · ${not}</small></span>`;
    } else if (a.tur === 'yuru') {
      li.innerHTML = `<span class="zaman">${saatYaz(a.bas)}</span><span>🚶 ${a.nereden < 0 ? 'Girişten' : esc(p.sahneler[a.nereden])} → ${esc(p.sahneler[a.nereye])} · ${sureYaz(sure)}</span>`;
    } else {
      if (sure < 2) continue;
      li.innerHTML = `<span class="zaman">${saatYaz(a.bas)}–${saatYaz(a.son)}</span><span>☕ ${esc(p.sahneler[a.sahne])} önünde ${sureYaz(sure)} mola</span>`;
    }
    ol.append(li);
  }
  // set set izleme
  const iz = $('izleme'); iz.innerHTML = '';
  const sirali = [...r.setler].filter(s => s.puan > 0).sort((a, b) => b.puan - a.puan || ad(a.id).bas - ad(b.id).bas);
  if (!sirali.length) iz.innerHTML = '<p class="not">Puan verdiğin set yok.</p>';
  for (const s of sirali) {
    const d = document.createElement('div'); d.className = 'izleme-satir' + (s.puan === 3 && !s.izlenen ? ' kacti' : '');
    d.innerHTML = `<span class="ad">${yildiz(s.puan)} ${esc(s.ad)} <small>${esc(p.sahneler[s.sahne])}</small></span>
      <span class="cubuk"><i style="width:${Math.round(s.izlenen / s.sure * 100)}%"></i></span>
      <span class="sayi">${s.izlenen === s.sure ? 'tamamı' : `${s.izlenen}/${s.sure} dk`}</span>`;
    iz.append(d);
  }
}

function rotaMetni() {
  const l = [`${p.ad || 'Festival'} · benim rotam`, ''];
  for (const a of rota.adimlar) {
    if (a.tur === 'izle') { const s = p.setler.find(x => x.id === a.set); l.push(`${saatYaz(a.bas)}–${saatYaz(a.son)}  ${s.ad} ${yildiz(s.puan)} (${p.sahneler[a.sahne]})`); }
    else if (a.tur === 'yuru') l.push(`${saatYaz(a.bas)}  → ${p.sahneler[a.nereye]} (${sureYaz(a.son - a.bas)} yürüyüş)`);
  }
  l.push('', `İzleme ${sureYaz(rota.izlenen)} · yürüme ${sureYaz(rota.yurunen)}`);
  return l.join('\n');
}

// ---------- Tercihler ----------
function tercihYaz() {
  $('varis').value = tercih.varis; $('ayrilis').value = tercih.ayrilis;
  $('kalis').value = tercih.kalis; $('kalisYaz').textContent = `${tercih.kalis} dakika kal`;
}
for (const id of ['varis', 'ayrilis']) {
  $(id).addEventListener('change', () => {
    const v = $(id).value.trim(), ok = v === '' || saatOku(v) !== null;
    $(id).classList.toggle('hatali', !ok);
    if (!ok) return;
    tercih[id] = v ? saatYaz(saatOku(v)) : ''; $(id).value = tercih[id];
    degisti({ setler: false, sahneler: false, yurume: false });
  });
}
$('kalis').addEventListener('input', () => { tercih.kalis = Number($('kalis').value); tercihYaz(); degisti({ setler: false, sahneler: false, yurume: false }); });

// ---------- Genel ----------
function degisti(ciz = {}) {
  hesapla();
  if (ciz.sahneler !== false) sahneleriCiz();
  if (ciz.setler !== false) setleriCiz();
  if (ciz.yurume !== false) yurumeCiz();
  if (ciz.setler === false && ciz.sahneler !== false) setleriCiz();
  cizelgeCiz(); rotaCiz(); kaydet();
}

$('ornek').addEventListener('click', () => {
  if (p.setler.length && !confirm('Şu anki program örnek festivalle değiştirilsin mi?')) return;
  p = ornekFestival(); tercih = { varis: '', ayrilis: '', kalis: 10 }; tercihYaz(); degisti();
});
$('temizle').addEventListener('click', () => {
  if (p.setler.length && !confirm('Bütün setler ve sahneler silinsin mi?')) return;
  p = { ad: 'Festivalim', sahneler: ['Ana Sahne', 'İkinci Sahne'], yurume: [[0, VARSAYILAN_YURUME], [VARSAYILAN_YURUME, 0]], setler: [] };
  degisti();
});
async function kopyala(metin, tamam) {
  const n = $('kopyaNot');
  try { await navigator.clipboard.writeText(metin); n.textContent = tamam; }
  catch {
    const t = document.createElement('textarea'); t.value = metin; document.body.append(t); t.select();
    n.textContent = document.execCommand('copy') ? tamam : 'Kopyalanamadı; tarayıcı izin vermedi.'; t.remove();
  }
  n.hidden = false; clearTimeout(kopyala.z); kopyala.z = setTimeout(() => { n.hidden = true; }, 3000);
}
$('kopyala').addEventListener('click', () => kopyala(rotaMetni(), 'Rota kopyalandı.'));
$('baglanti').addEventListener('click', () => kopyala(baglantiUret(), 'Bağlantı kopyalandı: açan kişi aynı programı ve puanlarını görür.'));
let boyutZaman;
window.addEventListener('resize', () => { clearTimeout(boyutZaman); boyutZaman = setTimeout(cizelgeCiz, 100); });

yukle();
tercihYaz();
degisti();
