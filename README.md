# SpyShield Mobile

Aplikasi Android berbasis **Capacitor** untuk mengakses layanan SpyShield. Repositori ini berisi source aplikasi dan workflow untuk membangun APK Android.

[![Build Android APK](https://github.com/perintisXAMPP/spyhp/actions/workflows/build-apk.yml/badge.svg?branch=main)](https://github.com/perintisXAMPP/spyhp/actions/workflows/build-apk.yml)

## Unduh APK

**[Buka halaman build dan unduh APK Debug terbaru](https://github.com/perintisXAMPP/spyhp/actions/workflows/build-apk.yml?query=branch%3Amain)**

Pilih run terbaru yang berhasil, lalu unduh artefak **`SpyShield-Debug-APK`** pada bagian **Artifacts**. Ekstrak berkas ZIP untuk mendapatkan APK.

> APK yang tersedia saat ini adalah build **Debug** untuk pengujian, bukan rilis produksi. Artefak mengikuti kebijakan retensi GitHub Actions.

## Tentang aplikasi

Aplikasi Android ini menggunakan Capacitor dengan ID paket `com.spyshield.mobile`. Halaman awal menampilkan status koneksi ke server SpyShield. Akses jaringan internet diperlukan agar aplikasi dapat terhubung ke layanan tersebut.

## Build lokal

Persyaratan: Node.js 24 dan JDK 21.

```bash
npm ci
npx cap sync android
cd android
./gradlew assembleDebug
```

APK Debug dihasilkan di `android/app/build/outputs/apk/debug/app-debug.apk`.

## Build otomatis

Workflow GitHub Actions membangun APK setiap ada push ke branch `main`; workflow juga dapat dijalankan secara manual dari tab **Actions**.

## Struktur proyek

- `www/` — konten web yang dimuat oleh aplikasi
- `android/` — proyek native Android
- `.github/workflows/build-apk.yml` — workflow build APK

## Lisensi

Lihat berkas [LICENSE](LICENSE).
