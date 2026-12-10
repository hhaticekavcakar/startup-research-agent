# Builds and signs the Rivalfolio APK (same steps as `bubblewrap build`, but every
# program is called by its full path). Run from this folder: .\build-apk.ps1
# Passwords are typed by you into keytool/apksigner; this script never stores them.
$ErrorActionPreference = "Stop"

$jdk = Join-Path $HOME ".bubblewrap\jdk\jdk-17.0.11+9"
$sdk = Join-Path $HOME ".bubblewrap\android_sdk"
$buildTools = Get-ChildItem (Join-Path $sdk "build-tools") | Sort-Object Name | Select-Object -Last 1
$here = $PSScriptRoot
$keystore = Join-Path $here "android.keystore"

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
Set-Content -Path (Join-Path $here "local.properties") -Value ("sdk.dir=" + ($sdk -replace '\\', '\\')) -Encoding ascii

# 1) Signing key (only the first time). Keep this file and its password safe:
#    app updates must be signed with the same key.
if (-not (Test-Path $keystore)) {
  Write-Host "Creating the signing key. Choose a password and write it down." -ForegroundColor Cyan
  & (Join-Path $jdk "bin\keytool.exe") -genkeypair -v -keystore $keystore -alias android `
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Rivalfolio, O=Rivalfolio, C=TR"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

# 2) Build the unsigned release APK.
& (Join-Path $here "gradlew.bat") assembleRelease
if ($LASTEXITCODE -ne 0) { throw "Gradle build failed" }

$unsigned = Join-Path $here "app\build\outputs\apk\release\app-release-unsigned.apk"
$aligned = Join-Path $here "app-release-aligned.apk"
$signed = Join-Path $here "Rivalfolio.apk"

# 3) Align and sign.
& (Join-Path $buildTools.FullName "zipalign.exe") -v -f -p 4 $unsigned $aligned | Out-Null
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }
Write-Host "Signing: enter the keystore password." -ForegroundColor Cyan
& (Join-Path $buildTools.FullName "apksigner.bat") sign --ks $keystore --ks-key-alias android --out $signed $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
Remove-Item $aligned

# 4) Fingerprint for public/.well-known/assetlinks.json (not secret).
& (Join-Path $buildTools.FullName "apksigner.bat") verify --print-certs $signed | Select-String "SHA-256"
Write-Host "Done: $signed" -ForegroundColor Green
