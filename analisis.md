# Analisis — Make the best turn-based tactics game (Ember Squad)

## Aturan (dari kit competition.yaml + /requirements, dikutip)
- "Build a complete, original turn-based tactics game that plays offline in a desktop browser
  from its own files; an AI judge compares the games two at a time, places go by win rate, and
  the 50 best share $100; the board's top 10 games are playable on makefun.gg."
- "It runs in a desktop browser from static files with no network request, played with keyboard
  and mouse, and it is original and complete, shown in its screenshots: a grid, units with moves
  and ranges, a turn order, and an enemy force to defeat on a map that ends."
- "They are real renders of the game's own code in a browser, never edited, composited or
  borrowed." (screenshots — aturan persis dari RULES.txt)
- "Your program, main.ts at the root of your repository, hands the game in: it copies game/ and
  screenshots/ from your repository to /output and writes /output/dossier.json with buildDossier
  from vendor/makefun-game.ts" — vendor/makefun-game.ts adalah salinan kit, tidak diubah.
- Prerequisite (wajib): "Node.js 22.18 or later and a desktop browser such as Chrome" —
  "The game runs in a desktop browser, so you play-test it and take its 3 or 4 screenshots there."
- "An entry that is not a playable game loses to one that is."
- Payout $100, top 50 (1st $20, 2nd $11, 3rd $7, 4–5 $5/$3, 6–14 $2). Kuota 10/hari.
  Blind rounds 4. Buka 13 Des 2026 23:00 WIB (2026-12-13T16:00Z), deadline 14 Des 23:00 WIB.
- handed_over_places = none.

## Game yang dibangun: Ember Squad
- Papan 8x8 (kolom A–H, baris 1–8) dengan 4 batu penghalang (impassable).
- Skuad pemain (3): Knight (HP 12, move 3, range 1, dmg 4), Archer (HP 7, move 2, range 3,
  dmg 3), Mage (HP 6, move 2, range 2, dmg 5). Musuh (4): 2 Grunt (HP 5, move 2, range 1,
  dmg 2), Brute (HP 10, move 1, range 1, dmg 4), Skirmisher (HP 4, move 3, range 2, dmg 2).
- Giliran: klik unit → tile biru = jangkauan gerak (BFS), klik tile untuk bergerak, klik
  musuh merah = serang dalam range; End Turn (tombol/E) → fase musuh (AI: mendekat lalu
  serang target terlemah dalam range) → ronde berikutnya.
- Panel samping: turn order (semua unit + HP + stats + status done), selected info, battle
  log, tombol End Turn. Menang bila semua musuh mati; kalah bila semua hero mati. Layar
  akhir menampilkan ronde dan heroes lost; best (ronde tersedikit) tersimpan lokal.
- Semua elemen yang diminta aturan ada: grid, units with moves and ranges, turn order,
  enemy force to defeat, map yang berakhir (victory/defeat).
- Mode screenshot deterministik: ?shot=start|play|end&seed=1 (autopilot pemain: serang
  terlemah dalam range, kalau tidak gerak mendekati musuh terdekat, lalu end turn),
  window.__shotReady setelah 2 frame — sama seperti pola starter kit.

## Status screenshot (BLOKIR, jujur)
- VM ini TIDAK punya desktop browser (tidak ada chromium/chrome/firefox di /usr/bin; dicek
  13 Des 2026). Playwright + Chromium sedang diinstal di /tmp/mf3/pw (percobaan pertama
  gagal download; retry sedang berjalan saat laporan ini ditulis).
- screenshots/ saat ini hanya berisi .gitkeep (dotfile, dilewati dossier). main.ts lokal
  menolak dossier hanya karena screenshots kosong (verifikasi di bawah) — game/ sendiri lolos.
- JANGAN memalsukan screenshot. Sesi rebuild pasca-buka (≥23:00 WIB) harus mengambil 3
  screenshot ASLI dari game ini di browser (1-start.jpg, 2-play.jpg, 3-end.jpg via ?shot=),
  lalu jalankan main.ts + bundle + check.

## Cara menang / kalah (judge: dua game dibandingkan lewat screenshot + outline source)
- Menang: game lengkap dan playable, adegan jelas (grid, range, turn order, musuh, log),
  ada depth (3 hero berbeda, AI musuh, batu penghalang), polish (panel, HP bar, log).
- Kalah: bukan game playable; screenshot bukan render asli; game/ tidak bisa dibuka offline.

## Verifikasi lokal
- `node --check` semua file game/src/*.js: OK (7 file).
- Simulasi autopilot penuh 5 seed (1, 2, 3, 7, 42): pemain MENANG di ronde 4–5, ketiga hero
  selamat (HP tersisa 2–8) — balance bisa dimenangkan tapi tidak trivial.
- Shot play seed 1/2/7: ronde 2, fase pemain, Archer terpilih, 8 tile gerak, target serang
  terlihat (seed 1: Skirmisher). Shot end: layar victory, ronde 4–5.
- main.ts (MAKEFUN_OUTPUT_DIR=out): dossier menolak HANYA karena screenshots/ kosong —
  game/ lolos semua cap (lihat log di STATUS-batch3.md).
- **Pipeline screenshot TERVERIFIKASI 13 Des ~06:58 WIB:** Chrome for Testing 160.0.8195.19
  di `~/workspace/makefun/chrome/chrome-linux64/chrome` + `node serve.ts --port 8082` +
  `--headless --virtual-time-budget=8000 --screenshot=... "http://localhost:8082/?shot=<shot>&seed=1"`
  menghasilkan 3 PNG asli (dilihat langsung, /tmp/mf3/test-tac-*.png). Sesi pasca-buka
  tinggal mengulang perintah itu ke `screenshots/1-start.jpg`, `2-play.jpg`, `3-end.jpg`.
