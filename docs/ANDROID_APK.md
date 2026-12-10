# Android uygulaması (APK)

Rivalfolio'nun Android uygulaması siteyi **kendi içindeki bir WebView'da** açar
(`android/app/src/main/java/com/rivalfolio/app/LauncherActivity.java`). Başlangıç adresi
`https://www.rivalfolio.com/calisma-alani`. Telefonun varsayılan tarayıcısı (Chrome, Brave...) ne olursa olsun
uygulama kendi penceresinde açılır. Arayüz sitedekiyle aynıdır; siteye eklenen her şey uygulamada da görünür,
uygulamayı yeniden derlemek gerekmez.

- `www.rivalfolio.com` sayfaları uygulamada kalır; diğer linkler (ör. kaynaklar) telefonun tarayıcısında açılır.
- Geri tuşu bir önceki sayfaya döner. Giriş çerezi uygulama kapanınca da korunur.
- "PDF indir": `window.print()` WebView'da çalışmadığı için site `window.RivalfolioAndroid.printHtml(...)` köprüsünü
  çağırır, uygulama Android'in yazdırma ekranını ("PDF olarak kaydet") açar (`lib/research/print-report.ts`).
- Proje ilk olarak Bubblewrap (TWA) ile üretildi, sonra WebView'a çevrildi. **`bubblewrap update` çalıştırmayın**:
  `LauncherActivity.java` ve `AndroidManifest.xml` dosyalarını TWA haline geri yazar.

## Parçalar

| Dosya | Ne işe yarar |
|---|---|
| `app/manifest.ts` | Web manifest (`/manifest.webmanifest`): ad, renkler, ikonlar |
| `public/icons/*`, `app/apple-icon.png` | `LogoMark`'tan üretilmiş uygulama ikonları |
| `public/.well-known/assetlinks.json` | Siteyle uygulamanın imza anahtarını eşleştirir (uygulama bağlantıları; WebView için zorunlu değil) |
| `android/` | Bubblewrap ile üretilmiş Android projesi (`twa-manifest.json` ayarlar) |
| `android/build-apk.ps1` | APK'yı derler ve imzalar |

## APK derleme (Windows)

Gerekenler `~/.bubblewrap/` altında: JDK 17 ve Android SDK. Android SDK lisansı bir kez kabul edilir.

```powershell
cd android
.\build-apk.ps1
```

- İlk çalıştırmada `android/android.keystore` imza anahtarını oluşturur ve şifre ister.
- Çıktı: `android/Rivalfolio.apk`
- Betik ayrıca anahtarın SHA-256 parmak izini yazar. Bu değer `assetlinks.json` içindeki değerle aynı olmalı.

**İmza anahtarı:** `android.keystore` ve şifresi **asla GitHub'a konmaz** (`android/.gitignore`). Güvenli bir yerde
yedeklenmeli. Uygulama güncellemeleri aynı anahtarla imzalanmalı; anahtar kaybolursa telefondaki uygulama
silinip yeniden kurulmak zorunda kalır.

## Telefona kurulum

1. `Rivalfolio.apk` dosyasını telefona gönder (Drive, WhatsApp, USB...).
2. Dosyayı aç. Android "bilinmeyen kaynaklardan yükleme" izni ister, ona izin ver.
3. Ana ekranda Rivalfolio ikonu çıkar.

Uygulama Play Store'da değildir; Play Store için ayrıca bir geliştirici hesabı gerekir (ücretli).

## Sürüm güncelleme

`android/app/build.gradle` içinde `versionCode` bir artırılır (ve `versionName` güncellenir), sonra
`android` klasöründe `.\build-apk.ps1` çalıştırılır. Yeni APK eskisinin üstüne kurulur (aynı imza anahtarı gerekir).
