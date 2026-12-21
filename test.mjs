import assert from 'node:assert/strict';
import {
  PUANLAR, saatOku, saatYaz, araligiDuzelt, sureYaz, programHatalari, cakismalar, enIyiRota, aceleciRota, ornekFestival,
} from './core.mjs';

let sayac = 0;
const kontrol = (ad, fn) => { try { fn(); sayac++; } catch (e) { console.error('✗ ' + ad); throw e; } };
let tohum = 2112;
const rast = () => ((tohum = (tohum * 1103515245 + 12345) % 2147483648) / 2147483648);
const tam = (a, b) => a + Math.floor(rast() * (b - a + 1));

// Rotanın kurallara uyduğunu bağımsız olarak denetler, puanını adımlardan yeniden hesaplar
function rotaDenetle(p, r, secenek = {}) {
  const K = secenek.enAzKalis ?? 10;
  let saat = null, yer = null, zorunlu = 0;
  for (const a of r.adimlar) {
    assert.ok(a.son > a.bas, 'boş adım');
    if (saat !== null) assert.equal(a.bas, saat, 'adımlar arasında boşluk ya da çakışma');
    if (a.tur === 'yuru') {
      assert.ok(zorunlu <= 0, `en az ${K} dakika kalmadan yürünmüş`);
      if (yer !== null) assert.equal(a.nereden, yer);
      assert.equal(a.son - a.bas, p.yurume[a.nereden][a.nereye], 'yürüme süresi');
      yer = a.nereye; zorunlu = K;
    } else {
      if (yer !== null) assert.equal(a.sahne, yer, 'yürümeden sahne değişmiş');
      yer = a.sahne; zorunlu -= a.son - a.bas;
      const set = p.setler.find(x => x.id === a.set);
      if (a.tur === 'izle') { assert.ok(set && set.sahne === a.sahne && set.bas <= a.bas && a.son <= set.son && set.puan > 0, 'izlenen set orada çalmıyor'); }
      else assert.ok(!set || set.puan === 0, 'izlenebilecek set varken beklenmiş');
    }
    saat = a.son;
  }
  const puan = r.adimlar.filter(a => a.tur === 'izle').reduce((t, a) => t + (a.son - a.bas) * PUANLAR[p.setler.find(x => x.id === a.set).puan].agirlik, 0);
  assert.equal(puan, r.puan, 'puan adımlarla tutmuyor');
}

// Her dakikada "kal" ya da "şu sahneye yürü" seçeneklerinin hepsini deneyen yavaş yol
function kabaKuvvet(p, K) {
  const S = p.sahneler.length, bas = Math.min(...p.setler.map(s => s.bas)), T = Math.max(...p.setler.map(s => s.son)) - bas;
  const kazanc = (s, t) => { const x = p.setler.find(y => y.sahne === s && y.bas <= bas + t && bas + t < y.son); return x ? PUANLAR[x.puan].agirlik : 0; };
  const f = (t, s, zorunlu) => {
    if (t >= T) return 0;
    let en = kazanc(s, t) + f(t + 1, s, zorunlu - 1);
    if (zorunlu <= 0) for (let h = 0; h < S; h++) {
      if (h === s) continue;
      const a = t + p.yurume[s][h];
      if (a < T) en = Math.max(en, f(a, h, K));
    }
    return en;
  };
  let en = 0;
  for (let s = 0; s < S; s++) en = Math.max(en, f(0, s, 0));
  return en;
}

kontrol('saat okuma ve yazma', () => {
  assert.equal(saatOku('14:30'), 870); assert.equal(saatOku('9.05'), 545); assert.equal(saatOku('0930'), 570);
  assert.equal(saatOku('25:61'), null); assert.equal(saatOku('öğlen'), null);
  assert.equal(saatYaz(870), '14:30'); assert.equal(saatYaz(1470), '00:30'); assert.equal(saatYaz(545), '09:05');
  assert.equal(sureYaz(45), '45 dk'); assert.equal(sureYaz(120), '2 sa'); assert.equal(sureYaz(135), '2 sa 15 dk');
});

kontrol('gece yarısını geçen setler ertesi güne taşınır', () => {
  assert.deepEqual(araligiDuzelt(saatOku('23:30'), saatOku('00:45')), [1410, 1485]);
  assert.deepEqual(araligiDuzelt(saatOku('00:00'), saatOku('01:30')), [1440, 1530]);
  assert.deepEqual(araligiDuzelt(saatOku('14:00'), saatOku('15:00')), [840, 900]);
});

kontrol('program denetimi hataları bulur', () => {
  const p = ornekFestival();
  assert.deepEqual(programHatalari(p), []);
  const q = structuredClone(p);
  q.setler.push({ id: 99, sahne: 0, ad: 'Araya Giren', bas: 900, son: 960, puan: 1 });
  q.setler.push({ id: 98, sahne: 7, ad: 'Hayalet', bas: 900, son: 960, puan: 1 });
  q.yurume[1][2] = -3;
  const h = programHatalari(q).join(' | ');
  assert.match(h, /üst üste/); assert.match(h, /olmayan bir sahne/); assert.match(h, /yürüme süresi/);
});

kontrol('çakışmalar yalnızca farklı sahnelerde ve izlenecek setlerde', () => {
  const p = { sahneler: ['A', 'B'], yurume: [[0, 5], [5, 0]], setler: [
    { id: 1, sahne: 0, ad: 'x', bas: 600, son: 660, puan: 3 }, { id: 2, sahne: 1, ad: 'y', bas: 630, son: 700, puan: 2 },
    { id: 3, sahne: 1, ad: 'z', bas: 600, son: 625, puan: 0 } ] };
  assert.deepEqual(cakismalar(p), [{ a: 1, b: 2, dakika: 30 }]);
});

kontrol('tek sahnede her şey izlenir, hiç yürünmez', () => {
  const p = { sahneler: ['A'], yurume: [[0]], setler: [
    { id: 1, sahne: 0, ad: 'x', bas: 600, son: 660, puan: 1 }, { id: 2, sahne: 0, ad: 'y', bas: 680, son: 740, puan: 3 } ] };
  const r = enIyiRota(p);
  assert.equal(r.izlenen, 120); assert.equal(r.yurunen, 0); assert.equal(r.bekleme, 20);
  assert.equal(r.puan, 60 * 1 + 60 * 8); rotaDenetle(p, r);
});

kontrol('uzak sahnedeki favori için erken çıkmaya değer, yürüme süresi düşülür', () => {
  const p = { sahneler: ['A', 'B'], yurume: [[0, 10], [10, 0]], setler: [
    { id: 1, sahne: 0, ad: 'olur', bas: 600, son: 700, puan: 1 }, { id: 2, sahne: 1, ad: 'kaçırmam', bas: 660, son: 720, puan: 3 } ] };
  const r = enIyiRota(p);
  rotaDenetle(p, r);
  // A'da 650'ye kadar kal, 10 dk yürü, B'de 660'tan sona kadar: 50·1 + 60·8
  assert.equal(r.puan, 50 + 480);
  assert.deepEqual(r.adimlar.map(a => [a.tur, a.bas, a.son]), [['izle', 600, 650], ['yuru', 650, 660], ['izle', 660, 720]]);
});

kontrol('en az kalış kuralı kısa ziyaretleri engeller', () => {
  const p = { sahneler: ['A', 'B'], yurume: [[0, 2], [2, 0]], setler: [
    { id: 1, sahne: 0, ad: 'uzun', bas: 600, son: 700, puan: 2 }, { id: 2, sahne: 1, ad: 'kısa', bas: 640, son: 645, puan: 3 } ] };
  // kural yoksa 5 dakikalık favori için gidip dönmek kârlı
  const r1 = enIyiRota(p, { enAzKalis: 1 });
  assert.equal(r1.setler.find(s => s.id === 2).izlenen, 5); rotaDenetle(p, r1, { enAzKalis: 1 });
  // 10 dakika kalmak gerekiyorsa gitmek zararlı: B'de 5·8 = 40 kazanç, A'dan 2+10+2 = 14 dakika kaybı 14·3 = 42
  const r10 = enIyiRota(p, { enAzKalis: 10 });
  rotaDenetle(p, r10, { enAzKalis: 10 });
  assert.equal(r10.yuruyus, 0); assert.equal(r10.puan, 100 * 3);
});

kontrol('en iyi rota, bütün seçenekleri deneyen yavaş yolla aynı puanı buluyor (300 küçük festival)', () => {
  for (let n = 0; n < 300; n++) {
    const S = tam(2, 3), K = tam(1, 4);
    const yurume = Array.from({ length: S }, () => Array(S).fill(0));
    for (let i = 0; i < S; i++) for (let j = i + 1; j < S; j++) yurume[i][j] = yurume[j][i] = tam(1, 4);
    const setler = [];
    for (let s = 0; s < S; s++) {
      let t = 600 + tam(0, 3);
      while (t < 612) { const sure = tam(2, 6); setler.push({ id: setler.length + 1, sahne: s, ad: `s${setler.length}`, bas: t, son: Math.min(t + sure, 614), puan: tam(0, 3) }); t += sure + tam(0, 2); }
    }
    const p = { sahneler: Array.from({ length: S }, (_, i) => `S${i}`), yurume, setler };
    const r = enIyiRota(p, { enAzKalis: K });
    rotaDenetle(p, r, { enAzKalis: K });
    assert.equal(r.puan, kabaKuvvet(p, K), `festival ${n}`);
  }
});

kontrol('örnek festival: en iyi rota kurallara uyuyor ve acelecinin önünde', () => {
  const p = ornekFestival();
  assert.equal(p.setler.length, 20);
  const r = enIyiRota(p), g = aceleciRota(p);
  rotaDenetle(p, r);
  assert.deepEqual(r.kacan, []);
  assert.ok(r.puan > g.puan, `${r.puan} > ${g.puan}`);
  assert.ok(r.yurunen < g.yurunen);
  // aceleci de kurallara uyuyor (en az kalış hariç)
  rotaDenetle(p, g, { enAzKalis: 0 });
});

kontrol('varış ve ayrılış saatleri rotayı sınırlar', () => {
  const p = ornekFestival();
  const r = enIyiRota(p, { varis: saatOku('18:00'), ayrilis: saatOku('22:30') });
  rotaDenetle(p, r);
  assert.equal(r.adimlar[0].bas, 1080); assert.equal(r.adimlar.at(-1).son, 1350);
  assert.equal(r.izlenen + r.yurunen + r.bekleme, 270);
  const bos = enIyiRota({ sahneler: [], yurume: [], setler: [] });
  assert.deepEqual([bos.puan, bos.adimlar.length], [0, 0]);
});

console.log(`${sayac} kontrol geçti.`);

// index.html tek dosya ve kaynaklarla güncel mi (çift tıklayınca çalışsın diye)
{
  const { uret } = await import('./yap.mjs');
  const { readFileSync } = await import('node:fs');
  const h = readFileSync(new URL('index.html', import.meta.url), 'utf8');
  if (h !== uret()) throw new Error('index.html eski: node yap.mjs çalıştır');
  if (/<script[^>]+src=/.test(h) || /href="style\.css"/.test(h)) throw new Error('index.html ayrı dosya yüklüyor');
  console.log('index.html tek dosya ve güncel.');
}
