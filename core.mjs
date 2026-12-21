// Festival Rotası — hesap çekirdeği (arayüzden bağımsız, test edilebilir)
// Zaman dakika cinsinden; gün 00:00'dan sayılır, gece yarısından sonrası 24:00'ten devam eder (00:30 → 1470).

export const PUANLAR = [
  { ad: 'İzlemem', kisa: '–', agirlik: 0 },
  { ad: 'Olur', kisa: '★', agirlik: 1 },
  { ad: 'Görmek isterim', kisa: '★★', agirlik: 3 },
  { ad: 'Kaçırmam', kisa: '★★★', agirlik: 8 },
];
const HAREKET_CEZASI = 0.01; // eşit puanlı iki rotadan daha az yürüyeni seç

// ---------- Saat ----------
export function saatOku(metin) {
  const m = String(metin).trim().replace('.', ':').match(/^(\d{1,2}):?(\d{2})$/);
  if (!m) return null;
  const sa = Number(m[1]), dk = Number(m[2]);
  if (sa > 29 || dk > 59) return null;
  return sa * 60 + dk;
}
export function saatYaz(dk) {
  const d = ((Math.round(dk) % 1440) + 1440) % 1440;
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
}
// Bitiş başlangıçtan önceyse (23:30 → 00:30) ertesi güne taşır; festival günü sabah 6'dan başlar sayılır
export function araligiDuzelt(bas, son, gunBasi = 360) {
  if (bas < gunBasi) bas += 1440;
  if (son < gunBasi) son += 1440;
  if (son <= bas) son += 1440;
  return [bas, son];
}
export const sureYaz = dk => (dk >= 60 ? `${Math.floor(dk / 60)} sa${dk % 60 ? ` ${dk % 60} dk` : ''}` : `${dk} dk`);

// ---------- Denetim ----------
export function programHatalari(p) {
  const h = [];
  const S = p.sahneler.length;
  if (S < 1) h.push('En az bir sahne olmalı.');
  for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
    const w = p.yurume[i]?.[j];
    if (!(Number.isInteger(w) && w >= 0 && w <= 120)) h.push(`${p.sahneler[i]} → ${p.sahneler[j]} yürüme süresi 0 ile 120 dakika arasında olmalı.`);
  }
  const sahneSet = new Map();
  for (const s of p.setler) {
    if (!(s.sahne >= 0 && s.sahne < S)) { h.push(`"${s.ad}" olmayan bir sahnede.`); continue; }
    if (!(s.son > s.bas)) h.push(`"${s.ad}" bitmeden başlamış görünüyor.`);
    const l = sahneSet.get(s.sahne) || []; l.push(s); sahneSet.set(s.sahne, l);
  }
  for (const [sh, l] of sahneSet) {
    l.sort((a, b) => a.bas - b.bas);
    for (let i = 1; i < l.length; i++) if (l[i].bas < l[i - 1].son) h.push(`${p.sahneler[sh]} sahnesinde "${l[i - 1].ad}" ile "${l[i].ad}" üst üste biniyor.`);
  }
  return h;
}

// ---------- Çakışmalar ----------
export function cakismalar(p) {
  const s = p.setler.filter(x => x.puan > 0), l = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const a = s[i], b = s[j];
    const ort = Math.min(a.son, b.son) - Math.max(a.bas, b.bas);
    if (ort > 0 && a.sahne !== b.sahne) l.push({ a: a.id, b: b.id, dakika: ort });
  }
  return l;
}

// ---------- En iyi rota (dinamik programlama) ----------
// Her dakika için her sahnede olma durumunun "bundan sonra toplanabilecek en yüksek puanı" geriye doğru hesaplanır.
// Her dakika iki seçenek var: bulunduğun sahnede kal (o dakika orada çalan setin ağırlığı kadar puan),
// ya da başka sahneye yürümeye başla (yürüme süresi boyunca puan yok).
// Setlerin bir kısmını izlemek de geçerli: geç gelmek ya da erken çıkmak serbest.
// Ama bir sahneye yürüyünce orada en az "enAzKalis" dakika kalınır (1 dakikalığına sahne değiştirmek anlamsız).
export function enIyiRota(p, secenek = {}) {
  const S = p.sahneler.length;
  const setler = p.setler.filter(s => s.sahne >= 0 && s.sahne < S && s.son > s.bas);
  if (!S || !setler.length) return bosRota();
  const bas = secenek.varis ?? Math.min(...setler.map(s => s.bas));
  const son = secenek.ayrilis ?? Math.max(...setler.map(s => s.son));
  const T = Math.max(0, son - bas);
  // calan[s][t] = o dakika s sahnesinde çalan setin sırası (yoksa -1)
  const calan = Array.from({ length: S }, () => new Int32Array(T).fill(-1));
  setler.forEach((x, k) => { for (let m = Math.max(x.bas, bas); m < Math.min(x.son, son); m++) calan[x.sahne][m - bas] = k; });
  const agirlik = k => (k < 0 ? 0 : PUANLAR[setler[k].puan]?.agirlik || 0);
  const K = Math.max(1, Math.round(secenek.enAzKalis ?? 10));
  // G[s][t] = s sahnesinde 0..t dakikaları arasında toplanan puan (hızlı aralık toplamı için)
  const G = Array.from({ length: S }, (_, s) => {
    const g = new Float64Array(T + 1);
    for (let t = 0; t < T; t++) g[t + 1] = g[t] + agirlik(calan[s][t]);
    return g;
  });
  const V = Array.from({ length: T + 1 }, () => new Float64Array(S));
  const karar = Array.from({ length: T }, () => new Int16Array(S)); // -1 kal, yoksa hedef sahne
  for (let t = T - 1; t >= 0; t--) for (let s = 0; s < S; s++) {
    let en = agirlik(calan[s][t]) + V[t + 1][s], k = -1;
    for (let h = 0; h < S; h++) {
      if (h === s) continue;
      const a = t + p.yurume[s][h];
      if (a >= T) continue;                       // varamadan festival bitiyor: anlamsız yürüyüş
      const b = Math.min(T, a + K);               // vardıktan sonra en az K dakika kal
      // ceza, eşit puanda daha az ve daha erken yürüyüşü seçtirir (önce yürü, sonra orada bekle)
      const v = G[h][b] - G[h][a] + V[b][h] - HAREKET_CEZASI - 1e-7 * t;
      if (v > en + 1e-9) { en = v; k = h; }
    }
    V[t][s] = en; karar[t][s] = k;
  }
  // başlangıç sahnesi: girişten yürüme verildiyse onu da say
  let s0 = 0, en0 = -Infinity;
  for (let s = 0; s < S; s++) {
    const g = secenek.giris?.[s] ?? 0, v = g <= T ? V[g][s] : 0;
    if (v > en0 + 1e-9) { en0 = v; s0 = s; }
  }
  const adimlar = [];
  let t = secenek.giris?.[s0] ?? 0, s = s0;
  if (t > 0) adimlar.push({ tur: 'yuru', nereden: -1, nereye: s0, bas: bas, son: bas + Math.min(t, T) });
  while (t < T) {
    const k = karar[t][s];
    const dakika = (sh, m) => { const c = calan[sh][m]; adimlar.push({ tur: c >= 0 && agirlik(c) > 0 ? 'izle' : 'bekle', sahne: sh, set: c >= 0 ? setler[c].id : null, bas: bas + m, son: bas + m + 1 }); };
    if (k >= 0) {
      const w = p.yurume[s][k];
      adimlar.push({ tur: 'yuru', nereden: s, nereye: k, bas: bas + t, son: bas + t + w });
      const b = Math.min(T, t + w + K);
      for (let m = t + w; m < b; m++) dakika(k, m);
      t = b; s = k; continue;
    }
    dakika(s, t);
    t++;
  }
  return ozetle(p, setler, birlestirAdimlar(adimlar));
}

// Puanı hiç düşünmeden en sevdiğine koşan biri: her dakika, o an çalan en yüksek puanlı sete yürür.
// Yürürken fikir değiştirmez. Karşılaştırma için.
export function aceleciRota(p, secenek = {}) {
  const S = p.sahneler.length;
  const setler = p.setler.filter(s => s.sahne >= 0 && s.sahne < S && s.son > s.bas);
  if (!S || !setler.length) return bosRota();
  const bas = secenek.varis ?? Math.min(...setler.map(s => s.bas));
  const son = secenek.ayrilis ?? Math.max(...setler.map(s => s.son));
  const enIyiAn = m => {
    let en = null;
    for (const x of setler) if (x.puan > 0 && x.bas <= m && m < x.son && (!en || x.puan > en.puan || (x.puan === en.puan && x.bas < en.bas))) en = x;
    return en;
  };
  const adimlar = [];
  let m = bas, s = enIyiAn(bas)?.sahne ?? 0;
  while (m < son) {
    const hedef = enIyiAn(m), burada = setler.find(x => x.sahne === s && x.bas <= m && m < x.son && x.puan > 0);
    if (hedef && hedef.sahne !== s && (!burada || hedef.puan > burada.puan)) {
      const w = p.yurume[s][hedef.sahne];
      adimlar.push({ tur: 'yuru', nereden: s, nereye: hedef.sahne, bas: m, son: Math.min(son, m + w) });
      m += w; s = hedef.sahne; continue;
    }
    adimlar.push({ tur: burada ? 'izle' : 'bekle', sahne: s, set: burada ? burada.id : null, bas: m, son: m + 1 });
    m++;
  }
  return ozetle(p, setler, birlestirAdimlar(adimlar));
}

function birlestirAdimlar(a) {
  const l = [];
  for (const x of a) {
    const o = l.at(-1);
    if (o && o.tur === x.tur && x.tur !== 'yuru' && o.sahne === x.sahne && o.set === x.set && o.son === x.bas) o.son = x.son;
    else l.push({ ...x });
  }
  return l;
}
function bosRota() { return { adimlar: [], setler: [], puan: 0, izlenen: 0, yurunen: 0, bekleme: 0, yuruyus: 0, kacan: [] }; }

function ozetle(p, setler, adimlar) {
  const izlenen = new Map();
  for (const a of adimlar) if (a.tur === 'izle') izlenen.set(a.set, (izlenen.get(a.set) || 0) + (a.son - a.bas));
  const setOzet = setler.map(x => ({ id: x.id, ad: x.ad, sahne: x.sahne, puan: x.puan, sure: x.son - x.bas, izlenen: izlenen.get(x.id) || 0 }));
  const top = f => adimlar.filter(f).reduce((t, a) => t + a.son - a.bas, 0);
  return {
    adimlar,
    setler: setOzet,
    puan: setOzet.reduce((t, x) => t + x.izlenen * PUANLAR[x.puan].agirlik, 0),
    izlenen: top(a => a.tur === 'izle'),
    yurunen: top(a => a.tur === 'yuru'),
    bekleme: top(a => a.tur === 'bekle'),
    yuruyus: adimlar.filter(a => a.tur === 'yuru').length,
    kacan: setOzet.filter(x => x.puan === 3 && x.izlenen === 0).map(x => x.id),
  };
}

// ---------- Örnek festival (uydurma gruplar) ----------
export function ornekFestival() {
  const sahneler = ['Ana Sahne', 'Orman', 'Çadır', 'Kıyı'];
  const yurume = [
    [0, 8, 12, 15],
    [8, 0, 6, 14],
    [12, 6, 0, 10],
    [15, 14, 10, 0],
  ];
  const l = [
    [0, 'Gece Lambası', '14:00', '14:45', 1], [0, 'Kum Saati', '15:30', '16:30', 2], [0, 'Dört Mevsim Orkestrası', '17:30', '18:45', 3],
    [0, 'Yüksek Gerilim', '19:45', '21:00', 2], [0, 'Martı Sesleri', '22:00', '23:30', 3],
    [1, 'Yosun', '14:30', '15:15', 0], [1, 'Kırık Pusula', '15:45', '16:45', 3], [1, 'Sisli Sabah', '17:15', '18:15', 1],
    [1, 'Ateşböceği', '18:45', '19:45', 2], [1, 'Gölge Oyunu', '20:30', '21:30', 1], [1, 'Son Vapur', '22:15', '23:15', 2],
    [2, 'Tavan Arası', '15:00', '15:45', 1], [2, 'Plak Kulübü', '16:15', '17:15', 2], [2, 'Elektrik Kesintisi', '18:00', '19:00', 1],
    [2, 'Neon Kedi', '19:30', '20:30', 3], [2, 'Uykusuzlar', '23:30', '00:45', 2],
    [3, 'Dalga Kıran', '16:00', '17:00', 1], [3, 'Tuzlu Rüzgâr', '18:30', '19:30', 2], [3, 'Fener', '21:00', '22:15', 2],
    [3, 'Gün Doğumu Seti', '00:00', '01:30', 1],
  ];
  const setler = l.map(([sahne, ad, a, b, puan], i) => {
    const [bas, son] = araligiDuzelt(saatOku(a), saatOku(b));
    return { id: i + 1, sahne, ad, bas, son, puan };
  });
  return { ad: 'Örnek Festival', sahneler, yurume, setler };
}
