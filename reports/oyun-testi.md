# Oyun Testi Formu — Fener: Karanlık Mağara

## Kullanıcı yanıtı (2026-12-07)
> "oyun güzel bir sorun yok"

- Kullanıcı oyunu yerel sunucuda (http://127.0.0.1:8080) oynadı. Belirttiği bir sorun yok.
- Form ayrıntılı doldurulmadı: bölüm bazında puan ve "en zor an" yanıtları yok.
- Denetçi notu: Kullanıcı oyun testinde ayrı bir sorun bildirmedi. Bu yüzden oyun testinden düzeltme turuna aktarılacak bulgu yok. Işık azaldığında ayakların görünmesi, ses ve kamera titremesi gibi elle doğrulanması gereken konular "sorun bildirilmedi" olarak kabul edildi.

---

## Oyunu açma
Oyun `file://` ile açılmaz; yerel bir HTTP sunucusu gerekir. Proje klasöründe şu komutlardan biriyle sunucuyu başlatın:

```
npx http-server -p 8080
```
ya da Python yüklüyse:
```
python -m http.server 8080
```

Ardından tarayıcıda şu adresleri açın:
- Oyun: http://localhost:8080/index.html
- Motor demosu (isteğe bağlı): http://localhost:8080/demo.html

## Kontroller
| Eylem | Tuşlar |
|---|---|
| Sola / sağa | ← → ya da A / D |
| Zıplama | Space, ↑ ya da W |
| Tek yönlü platformdan aşağı inme | ↓ ya da S basılıyken zıplama |
| Duraklat / devam | Esc ya da P |
| Başlat / onay | Enter ya da Space |
| Duraklatmadayken başlığa dön | Q |
| Sesi aç/kapat | M |

> İpucu: Ses ancak ilk tuşa ya da tıklamaya bastıktan sonra başlar. Bu bir tarayıcı kuralıdır.

---

## Genel izlenim
- Oyun açıldı mı? Başlık ekranı göründü mü? (evet/hayır):
- Tarayıcı ve sürümü:
- Konsolda (F12 → Console) kırmızı hata var mı? Varsa metnini buraya yapıştırın:

## Bölüm 1 — "İlk Kıvılcım"
- Tamamlandı mı? (evet/hayır; hayırsa nerede kaldınız):
- En zor an:
- Adaletsiz hissettiren an:
- Görsel ya da ses sorunu:
- Hata (bug):
- Genel puan (1–5):

## Bölüm 2 — "Sızıntı Galerisi"
- Tamamlandı mı?:
- En zor an:
- Adaletsiz hissettiren an:
- Görsel ya da ses sorunu:
- Hata (bug):
- Genel puan (1–5):

## Bölüm 3 — "Kara Kalp"
- Tamamlandı mı?:
- En zor an:
- Adaletsiz hissettiren an:
- Görsel ya da ses sorunu:
- Hata (bug):
- Genel puan (1–5):

---

## Özellikle dikkat etmenizi istediğimiz noktalar
Ekibin otomatik olarak doğrulayamadığı konular bunlar. Her birine kısaca "sorun yok" ya da gözleminizi yazın.

1. **Işık ve ayaklar:** Işık sırttaki lambadan çıkıyor (sizin kararınız). Işık çok azaldığında Fener'in ayakları, zemin ve sivri kayalar görünüyor mu?
2. **Işık süresi:** Dolu ışık yaklaşık 40 saniye yetiyor. Kristaller arası mesafe gergin mi, rahat mı, sıkıcı mı?
3. **Zıplama hissi:** Zıplama yüksekliği, havada kontrol, kenardan geç zıplama (coyote) ve erken basılan zıplama doğal geliyor mu?
4. **Kapı kuralı:** Çıkış kapısı ancak yeterli kristal toplanınca (3/4/5) açılıyor. Bu kural anlaşılır mı? Kapalı kapı mesajı görünüyor mu?
5. **Düşmanlar:** Yarasa ışığa çekiliyor, balçık ışıkta yavaşlıyor. Bu davranışlar fark ediliyor mu? Düşmanların gözleri karanlıkta seçiliyor mu?
6. **Bölüm tasarımı:** Bölümler düz koridor gibi mi hissettiriyor? Keşfetmeye değer gizli kristaller bulundu mu?
7. **Ses ve müzik:** Ses efektleri ve müzik hoş mu, rahatsız edici mi? Ses düzeyleri dengeli mi? Duraklatmada müzik kısılıyor mu?
8. **Ekranlar:** Başlık, HUD, duraklatma, sönme, bölüm sonu ve oyun sonu ekranları okunaklı mı? Türkçe karakterler doğru görünüyor mu?
9. **En iyi süre:** Oyunu bitirdikten sonra sayfayı yenileyin. En iyi süre korunuyor mu?
10. **Görüntü:** Pencere boyutu değişince görüntü keskin kalıyor mu (bulanıklık yok)? Kamera titriyor mu?

## Serbest yorum
- Oyunun en sevdiğiniz yanı:
- Değişmesini en çok istediğiniz şey:
- Diğer:
