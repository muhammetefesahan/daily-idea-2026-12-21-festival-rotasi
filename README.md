# 🎪 Festival Rotası

![Festival Rotası bilgisayarda](ekran.png)

![Festival Rotası telefonda](ekran-telefon.png)

Aklıma bu geldi: bugün Japonya'da bir müzik etkinliğinin saat saat programı (timetable) konuşuluyordu; bir yanda "program açıklandı", öbür yanda "program yok" diye yazanlar vardı. Program açıklanınca herkes aynı derde düşer: en sevdiğin iki grup aynı saatte çalıyor, sahneler birbirine on beş dakika. Ben de grupları puanlayıp sahneler arası yürüme süresini yazınca en sevdiklerimi en uzun izleyeceğim rotayı dakika dakika bulan bir planlayıcı yaptım.

## Ben nasıl kullanıyorum?

1. `index.html` dosyasına çift tıklıyorum; sayfa tarayıcıda açılıyor, sunucu gerekmiyor. İlk açılışta uydurma gruplardan oluşan bir örnek festival yüklü.
2. **Program** kartında sahneleri (en çok 6) ve setleri yazıyorum: sahne, grup, başlama ve bitiş saati. Saati 14:30 ya da 1430 diye yazabiliyorum. Gece yarısını geçen setler (23:30–00:45) kendiliğinden ertesi güne taşınıyor.
3. Her sete puan veriyorum: **–** izlemem, **★** olur, **★★** görmek isterim, **★★★** kaçırmam. Çizelgede bir sete tıklayınca da puanı sırayla değişiyor.
4. **Yürüme süreleri** kartında her iki sahne arasında kaç dakika yürüdüğümü yazıyorum.
5. **Tercihlerim** kartında festivale varış ve ayrılış saatimi, bir sahneye gidince orada en az kaç dakika kalacağımı seçiyorum.
6. **Benim rotam** kartı rotayı adım adım yazıyor: hangi seti ne zamandan ne zamana izleyeceğim (baştan sona mı, ilk ya da son kaç dakikasını mı), ne zaman hangi sahneye yürüyeceğim, nerede mola vereceğim. Yanında toplam izleme, yürüme ve boşta geçen süre, kaçan ★★★ set sayısı var.
7. **Çizelge** bütün sahneleri saat saat gösteriyor; yeşil çizgi benim rotam. Kaçan ★★★ setlerin çerçevesi kırmızı kesik çizgi.
8. **Hangi seti ne kadar izliyorum?** kartı puan verdiğim her setin ne kadarını göreceğimi çubukla gösteriyor.
9. **Rotayı kopyala** rotayı düz yazı olarak kopyalıyor. **Bağlantı** programı ve puanlarımı içeren bir bağlantı kopyalıyor; arkadaşım açınca aynı programı görüyor. Program sadece benim tarayıcımda saklanıyor; bağlantıda da sunucuya değil, adresin kendisine yazılıyor.

## Ben içeride ne yaptım?

- **Tek dosya:** `index.html` her şeyin içine gömülü olduğu tek bir dosya, çift tıklayınca açılsın diye (tarayıcılar dosyadan açılan sayfada ayrı JavaScript modül dosyasını yüklemiyor). Sayfanın iskeleti `sayfa.html`'de, stiller `style.css`'te, kod `core.mjs` ve `app.mjs`'te; `node yap.mjs` bunları birleştirip `index.html`'i üretiyor. Kaynaklardan birini değiştirirsem `node yap.mjs`'i yeniden çalıştırıyorum.
- `core.mjs` bütün hesabı içeriyor, `app.mjs` sadece ekranı çiziyor.
- **Puan:** izlediğim her dakika, o setin puanına göre sayılıyor: ★ bir dakikası 1, ★★ 3, ★★★ 8. Bir setin bir kısmını izlemek de sayılıyor.
- **En iyi rota (dinamik programlama):** festivali dakikalara bölüp sondan başa doğru, her dakika ve her sahne için "buradan sonra toplayabileceğim en yüksek puan" değerini hesaplıyorum. Her dakika iki seçenek var: bulunduğum sahnede kalmak ya da başka bir sahneye yürümeye başlamak. Yürüyünce yürüme süresi boyunca puan yok; vardıktan sonra en az seçtiğim süre kadar orada kalıyorum. 4 sahne ve 12 saatlik bir festivalde bu hesap birkaç milisaniye sürüyor.
- **Eşit puanlı rotalardan** daha az yürüyeni seçiyorum. Mola gerekiyorsa önce yürüyüp molayı gideceğim sahnenin önünde veriyorum.
- **Karşılaştırma:** puanı hiç hesaplamadan her an o sırada çalan en sevdiğine koşan birini de canlandırıyorum. Rota kartı ikisini yan yana söylüyor.
- **Çizelge:** tuval, ekrandaki gerçek boyutuna ve ekranın piksel yoğunluğuna göre çiziliyor. Telefonda yana kaydırılabiliyor.

## Ben neyi sınadım?

Ben `node test.mjs` komutunu çalıştırdım. **10 kontrol** geçti.

- **Saat:** "14:30", "9.05" ve "0930" doğru okunuyor; "25:61" ve "öğlen" reddediliyor. Gece yarısını geçen setler ertesi güne taşınıyor.
- **Program denetimi:** aynı sahnede üst üste binen setler, olmayan bir sahnedeki set ve geçersiz yürüme süresi yakalanıyor.
- **Çakışmalar:** yalnızca farklı sahnelerde ve puan verilmiş setler arasında sayılıyor.
- **Tek sahne:** bütün setler izleniyor, hiç yürünmüyor.
- **Elle hesapladığım bir durum:** uzak sahnedeki ★★★ set için ★ seti 10 dakika erken bırakıp yürüyor; rota adım adım beklediğimle aynı.
- **En az kalış kuralı:** kural yokken 5 dakikalık bir favori için gidip dönmek kârlı; 10 dakika kalmak gerekince gitmiyor. İkisini de elle hesapladım.
- **Bağımsız doğrulama:** 300 küçük rastgele festivalde rotanın puanını, her dakikadaki bütün seçenekleri tek tek deneyen yavaş bir yöntemle karşılaştırdım. Hepsinde aynı puan çıktı. Her rotanın kurallara uyduğunu da ayrı bir denetimle sınadım: yürüme süreleri doğru, sahne yürümeden değişmiyor, izlenen set gerçekten o saatte orada çalıyor, puan adımlardan yeniden hesaplanınca tutuyor.
- **Örnek festival:** en iyi rota, en sevdiğine koşan birinden daha çok puan topluyor ve daha az yürüyor.
- **Varış ve ayrılış:** rota bu saatlerin dışına taşmıyor; izleme, yürüme ve mola süreleri toplamı aradaki süreye eşit.

Ben uygulamayı tarayıcıda da açtım:

- Örnek festivalde en iyi rota 9 sa 37 dk izletiyor, 1 sa 47 dk yürütüyor. Her an en sevdiğine koşan biri 8 sa 54 dk izleyip 2 sa 21 dk yürürdü. Rota ★★★ setlerden 4 sa 45 dk izletiyor (öbüründe 4 sa 4 dk); puanı %11 daha yüksek.
- Çizelgede bir sete dört kez tıklayınca puanı – → ★ → ★★ → ★★★ → – diye dönüyor; boş yere tıklamak bir şey değiştirmiyor.
- Bir setin başlangıcını değiştirince süresi korunuyor. Hatalı saat kırmızı çerçeveyle işaretleniyor; üst üste binen setler için uyarı çıkıyor.
- Sahne ekleyip yeni sahneye bir set koyunca rota oraya da gidiyor; setli bir sahneyi silince setleri de siliniyor.
- Bağlantıyı başka bir sayfada, kayıtlı veri olmadan açtım; program ve puanlar aynen geldi, adres çubuğu temizlendi.
- Dosyaya çift tıklar gibi `file://` adresiyle açıp ekran görüntüsü aldım; çalışıyor.
- 375 piksellik bir çerçevede açıp ölçtüm; sayfa yana taşmıyor. Telefonda önce **Benim rotam** kartı geliyor; çizelge ve set tablosu kendi kutularında yana kayıyor.

Denerken bulduklarım:

- **Bir dakikalık sahne değişimi:** ilk rota, puanı biraz artıyor diye bir sete bir dakikalığına uğrayıp çıkıyordu. Hesap doğruydu ama hiçbir insan bunu yapmaz. "Bir sahneye gidince en az şu kadar kal" kuralını ekledim (varsayılan 10 dakika) ve yavaş doğrulama yöntemine de aynı kuralı koydum.
- **Önce bekle, sonra yürü:** rota bazen boşta kalan dakikaları bulunduğum sahnede geçirip sonra yürüyordu. Puan aynıydı ama gidip yerini almak daha mantıklı. Eşitlikte erken yürümeyi seçtirdim.
- **Saat değiştirince 23 saatlik set:** bir setin başlangıcını eski bitişinden sonraya alınca set ertesi güne kadar uzuyordu. Artık başlangıç değişince bitiş de aynı süre kadar kayıyor.
- **Kendi testimde yanlış hesap:** ★★ puanının ağırlığını 2 sanıp beklenen puanı yanlış yazmışım; ağırlık 3. Kod doğruydu, testi düzelttim.
- **Rota çizgisi yazıları örtüyordu:** yeşil çizgiyi kutuların alt kenarına indirdim.

Benim sınırlarım var:

- Rota sadece puana bakıyor; yemek, tuvalet ve kalabalık hesapta yok. Yemek molası istersem "Yemek" diye bir sahne ve bir set ekleyip ona puan veriyorum.
- Yürüme süresi sabit sayılıyor; kalabalıkta uzar. Bir iki dakika pay bırakmak gerekiyor.
- Ön sıraya geçmek için erken gitmek gibi istekler hesapta yok.
- Puanların ağırlığı (1, 3, 8) benim seçimim; başka ağırlıklar başka rota verebilir.
- Örnek festivaldeki gruplar uydurma; gerçek bir festival programıyla denemedim.

## Ben bunları nereden öğrendim?

- Dinamik programlama: büyük bir seçim problemini "buradan sonra en iyisi ne?" sorusuyla sondan başa çözmek.
- Ağırlıklı aralık seçimi (weighted interval scheduling): çakışan etkinlikler arasından toplam değeri en yüksek olanları seçmek.
- Aralık toplamlarını hızlı almak için önek toplamları.
- Doğruluğu sınamak için küçük örneklerde bütün seçenekleri deneyen yavaş bir yöntemle karşılaştırma.

## Ben bugünün kaynaklarına nasıl baktım?

Ben 21 Aralık 2026 saat 11.52 Türkiye vaktinde [Trends24 dünya listesine](https://trends24.in/) baktım. İlk sırada bir mobil oyunun Japonca adı vardı. On yedinci sırada Japonca "タイムテーブル" (saat saat program), kırk birinci sırada "タイテなし" (program yok) vardı. Benim fikrim buradan çıktı. Bu liste üçüncü taraf bir anlık görünümdür; bütün günün kesin en çok konuşulan konusu demem.

Ben aynı anda [GitHub Trending günlük listesine](https://github.com/trending?since=daily) baktım. Gördüğüm 13 repo arasında ilk sıradaki repo "bugün 1,240 yıldız" almıştı. Projeme zorla eklemedim. Bu liste bütün GitHub'ın kesin sıralaması değildir.

Ben [Reddit r/popular Top/Today listesine](https://www.reddit.com/r/popular/top/?t=day) de bakmak istedim ama ulaşamadım. 11.52'de denedim; Reddit isteğimi 403 hatasıyla geri çevirdi. Bu yüzden bugün Reddit'in ilk sırasını yazamıyorum.

Ben bu projeyi MIT lisansı ile paylaşıyorum.
