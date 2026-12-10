# Android uygulaması (APK)

Rivalfolio'nun Android uygulaması, siteyi tam ekran açan bir **Trusted Web Activity (TWA)**.
Uygulama `https://www.rivalfolio.com/calisma-alani` adresini açar; arayüz sitedekiyle aynıdır.
Siteye eklenen her şey uygulamada da görünür, uygulamayı yeniden derlemek gerekmez.

## Parçalar

| Dosya | Ne işe yarar |
|---|---|
| `app/manifest.ts` | Web manifest (`/manifest.webmanifest`): ad, renkler, ikonlar |
| `public/icons/*`, `app/apple-icon.png` | `LogoMark`'tan üretilmiş uygulama ikonları |
| `public/.well-known/assetlinks.json` | Siteyle uygulamayı eşleştirir. Bu dosya canlıda yoksa uygulamada üstte adres çubuğu görünür |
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

Yalnızca ikon, ad veya renk değişirse gerekir. Bunun için `android/twa-manifest.json` içinde
`appVersionCode` değeri bir artırılır, ardından `bubblewrap update` ve `.\build-apk.ps1` çalıştırılır.
