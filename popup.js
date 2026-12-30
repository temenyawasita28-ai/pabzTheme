const AWAL = { on: true, mode: "gelap", khusus: false, terang: 100, kontras: 100, jenuh: 100, hangat: 0, redup: 0, kuat: 40,
  gambar: 100, gulir: true, css: "", c1: "#123a5c", gradasi: false, n1: "#ff00cc", n2: "#00e5ff", jadwal: false, mulai: 18, selesai: 6 };
const TEMA = { neon: "Neon", hutan: "Forest", senja: "Sunset", permen: "Candy", mint: "Mint", racik: "Custom" };
// [judul, ikon, penjelasan, min, max]
const MENU = {
  terang: ["Brightness", "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7a5 5 0 0 1 0 10z", "Adjust the page brightness.", 50, 150],
  kontras: ["Contrast", "M4 4h16v16H4zM20 4L4 20", "Adjust the difference between light and dark.", 50, 150],
  jenuh: ["Saturation", "M12 3l6 8a7 7 0 1 1-12 0zM12 3v18", "Adjust the color intensity.", 0, 200],
  hangat: ["Blue light", "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1", "Warm the screen to reduce blue light.", 0, 100],
  redup: ["Dim", "M4 20L20 4M7 7h0M17 17h0M11 5h0M19 13h0", "Dim the whole page.", 0, 70],
  gambar: ["Image dim", "M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5", "Darken images and videos.", 30, 100],
  kuat: ["Color strength", "M4 7h16M4 17h16M9 4v6M15 14v6", "How strong the theme color looks.", 10, 100],
  racik: ["Custom color", "M12 3a9 9 0 1 0 0 18c3 0 0-4 3-5s6 1 6-4c0-5-4-9-9-9M7 11h0M10 7h0M15 7h0", "Pick a basic color or a neon gradient."],
  jadwal: ["Schedule", "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2", "Only run during certain hours."],
  css: ["Custom CSS", "M8 7l-5 5 5 5M16 7l5 5-5 5", "Write CSS to add to the page."],
  gulir: ["Dark scroll", "M15 3h5v18h-5zM17.5 7v5M4 6h7M4 12h7M4 18h7", "Thin dark scrollbar in dark and color modes."],
  cadangan: ["Export / Import", "M12 3v11M8 10l4 4 4-4M4 17v4h16v-4", "Save all settings to a file, or load them again. Import replaces the current settings."],
  situs: ["This site", "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c4 5 4 13 0 18c-4-5-4-13 0-18", "Turn on to leave this site unchanged."]
};
const $ = id => document.getElementById(id);
const tombol = (teks, klik) => Object.assign(document.createElement("button"), { textContent: teks, onclick: klik });

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const u = new URL(tab.url || "about:blank");
  if (!/^https?:$/.test(u.protocol)) { document.body.replaceChildren(document.getElementById("lisensi"), "This page can't be modified."); return; }
  const host = u.hostname;
  const d = await chrome.storage.sync.get([host, "_global", "_mati"]);
  let h = d[host] || {}, g = { ...AWAL, on: false, ...d._global }, mati = !!d._mati;
  let s = h.khusus ? { ...AWAL, ...h } : { ...g };
  const simpan = () => {
    if (s.khusus) { h = { ...s, kecuali: !!h.kecuali }; chrome.storage.sync.set({ [host]: h }); }
    else { g = { ...s }; chrome.storage.sync.set({ _global: g }); }
    gambar();
  };
  const pilih = mode => {
    // memilih mode = situs ini tidak lagi dikecualikan
    if (h.kecuali) { h = { ...h }; delete h.kecuali; h.khusus ? chrome.storage.sync.set({ [host]: h }) : chrome.storage.sync.remove(host); }
    s.mode = mode; s.on = true; mati = false; chrome.storage.sync.set({ _mati: false }); simpan(); };

  for (const b of $("segmen").children) b.onclick = () => pilih(b.dataset.m === "tema" ? (TEMA[s.mode] ? s.mode : "neon") : b.dataset.m);
  for (const [id, nama] of Object.entries(TEMA)) { const b = tombol(nama, () => pilih(id)); b.dataset.id = id; $("tema").append(b); }

  const el = (tag, isi) => Object.assign(document.createElement(tag), isi);
  const saklar = (teks, nyala, ubah) => {
    const l = el("label", { className: "saklar" });
    l.append(el("input", { type: "checkbox", checked: nyala, onchange: e => ubah(e.target.checked) }), teks);
    return l;
  };
  let buka = "", draf = {};
  // pratinjau langsung: port putus (Batal / popup ditutup) = halaman kembali ke setelan tersimpan
  let port = null, antre = 0;
  const kirim = () => { antre ||= setTimeout(() => { antre = 0; port?.postMessage(draf); }, 60); };
  const sambung = () => {
    port = chrome.tabs.connect(tab.id, { name: "pratinjau" });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError; port = null;
      if (buka && buka !== "kelola") $("ket").textContent = "Reload this web page to see the live preview.";
    });
  };
  const tutup = () => { clearTimeout(antre); antre = 0; port?.disconnect(); port = null; buka = ""; $("lembar").hidden = true; };
  const NEON = { Cyberpunk: ["#ff00cc", "#00e5ff"], Aurora: ["#00ff9d", "#7b2ff7"], Sunset: ["#ff6a00", "#ee0979"], Ocean: ["#00c6ff", "#0033ff"],
    Toxic: ["#b6ff00", "#00b37e"], Galaxy: ["#8e2de2", "#1a1aff"], Lava: ["#ff0040", "#ff9900"], Ice: ["#74ffe7", "#5b7cff"] };
  const pilihWarna = (k, nama) => {
    const l = el("label", { className: "saklar" });
    l.append(nama, el("input", { type: "color", value: draf[k], oninput: e => { draf[k] = e.target.value; kirim(); } }));
    return l;
  };
  function racikan(isi) {
    const seg = el("div", { className: "segmen" });
    for (const [nama, v] of [["Basic", false], ["Gradient", true]]) {
      const b = tombol(nama, () => { draf.gradasi = v; lembar("racik"); kirim(); });
      b.setAttribute("aria-pressed", !!draf.gradasi === v); seg.append(b);
    }
    isi.append(seg);
    if (!draf.gradasi) return isi.append(pilihWarna("c1", "Basic color"));
    const kotak = el("div", { id: "neon" });
    for (const [nama, [a, b]] of Object.entries(NEON)) {
      const t = tombol(nama, () => { draf.n1 = a; draf.n2 = b; lembar("racik"); kirim(); });
      t.style.background = `linear-gradient(135deg,${a},${b})`;
      t.setAttribute("aria-pressed", draf.n1 === a && draf.n2 === b); kotak.append(t);
    }
    const baris = el("div", { id: "ujung" });
    baris.append(pilihWarna("n1", "Start"), pilihWarna("n2", "End"));
    isi.append(kotak, baris);
  }
  function lembar(id) {
    buka = id; const [judul, , ket, min, max] = MENU[id] || ["Manage websites", "", "This site only: this site keeps its own settings. All sites: apply these settings everywhere."];
    $("judul").textContent = judul; $("ket").textContent = ket;
    const isi = $("isi"); simpanan.append(ini, semua, wadah); isi.textContent = ""; isi.className = id === "kelola" || id === "css" ? "atas" : "";
    const tanpaTerapkan = id === "kelola" || id === "cadangan";
    $("ulang").hidden = $("terapkan").hidden = tanpaTerapkan;
    $("batal").textContent = tanpaTerapkan ? "Back" : "Cancel";
    if (min !== undefined) {
      const o = el("output"), tulis = () => o.textContent = `${judul}: ${draf[id]}%`;
      tulis();
      isi.append(o, el("input", { type: "range", min, max, value: draf[id], ariaLabel: judul, oninput: e => { draf[id] = +e.target.value; tulis(); kirim(); } }));
    } else if (id === "racik") racikan(isi);
    else if (id === "css") isi.append(el("textarea", { value: draf.css, maxLength: 3000, ariaLabel: judul, oninput: e => { draf.css = e.target.value; kirim(); } }));
    else if (id === "gulir") isi.append(saklar("Thin dark scrollbar", draf.gulir, v => { draf.gulir = v; kirim(); }));
    else if (id === "cadangan") {
      const pilihBerkas = el("input", { type: "file", accept: ".json", hidden: true, onchange: e => impor(e.target.files[0]) });
      isi.append(tombol("Export to file", ekspor), tombol("Import from file", () => pilihBerkas.click()), pilihBerkas);
    }
    else if (id === "situs") isi.append(saklar("Don't change this site", draf.kecuali, v => { draf.kecuali = v; kirim(); }));
    else if (id === "jadwal") {
      const jam = el("label", { className: "saklar" });
      const angka = k => el("input", { type: "number", min: 0, max: 23, value: draf[k], onchange: e => { draf[k] = Math.min(23, Math.max(0, +e.target.value)); kirim(); } });
      jam.append("From", angka("mulai"), "to", angka("selesai"));
      isi.append(jam, saklar("Use schedule", draf.jadwal, v => { draf.jadwal = v; kirim(); }));
    } else {
      const seg = el("div", { className: "segmen" });
      seg.append(ini, semua);
      isi.append(seg, wadah);
    }
    $("lembar").hidden = false;
  }
  const ini = tombol("This site only"), semua = tombol("All sites"), wadah = el("div", { id: "daftar" });
  ini.id = "ini"; semua.id = "semua"; wadah.style.cssText = "display:grid;gap:8px";
  const simpanan = el("div", { hidden: true }); simpanan.append(ini, semua, wadah); document.body.append(simpanan);
  const bukaLembar = id => { draf = { ...s, kecuali: !!h.kecuali };
    if (id === "racik") draf.mode = "racik"; // supaya pratinjau langsung terlihat
    lembar(id); if (id !== "kelola" && id !== "cadangan") { sambung(); if (id === "racik") kirim(); } };

  for (const [id, [nama, ikon]] of Object.entries(MENU)) {
    const b = tombol("", () => bukaLembar(id));
    b.dataset.id = id;
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ikon}"/></svg>`;
    b.append(nama); $("kotak").append(b);
  }
  $("batal").onclick = tutup;
  $("ulang").onclick = () => {
    for (const k of { racik: ["c1", "gradasi", "n1", "n2"], jadwal: ["jadwal", "mulai", "selesai"], situs: ["kecuali"] }[buka] || [buka]) draf[k] = k === "kecuali" ? false : AWAL[k];
    lembar(buka); kirim();
  };
  $("terapkan").onclick = () => {
    const { kecuali, ...baru } = draf;
    if (buka === "situs") { h = { ...h, kecuali }; chrome.storage.sync.set({ [host]: h }); }
    else { s = baru; simpan(); }
    tutup();
  };
  async function ekspor() {
    const data = await chrome.storage.sync.get(null);
    const a = el("a", { download: "pabz-settings.json", href: URL.createObjectURL(new Blob([JSON.stringify({ pabz: 1, data }, null, 2)], { type: "application/json" })) });
    a.click();
    notif("✓ Settings exported");
  }
  // hanya kunci yang dikenal dengan jenis nilai yang benar yang diterima
  const bersih = v => Object.fromEntries(Object.entries(v).filter(([k, x]) =>
    k === "khusus" || k === "kecuali" ? typeof x === "boolean" :
    Object.hasOwn(AWAL, k) && typeof x === typeof AWAL[k] && (!/^(c1|n1|n2)$/.test(k) || /^#[0-9a-f]{6}$/i.test(x))));
  async function impor(berkas) {
    if (!berkas) return;
    let baru;
    try {
      const { pabz, data } = JSON.parse(await berkas.text());
      if (pabz !== 1 || !data || typeof data !== "object") throw 0;
      baru = Object.fromEntries(Object.entries(data).flatMap(([k, v]) =>
        k === "_mati" ? [[k, !!v]] : v && typeof v === "object" ? [[k, bersih(v)]] : []));
    } catch { return notif("✕ This is not a Pabz settings file.", true); }
    const lama = await chrome.storage.sync.get(null);
    try {
      await chrome.storage.sync.clear();
      await chrome.storage.sync.set(baru);
    } catch {
      await chrome.storage.sync.set(lama);
      return notif("✕ Import failed. Old settings were kept.", true);
    }
    location.reload(); // tampilkan setelan hasil impor
  }
  // Aturan salinan: situs tanpa setelan khusus selalu memakai setelan "Semua web".
  let waktuNotif = 0;
  const notif = (teks, gagal) => {
    const n = $("notif"); n.textContent = teks; n.className = gagal ? "gagal" : ""; n.hidden = false;
    clearTimeout(waktuNotif); waktuNotif = setTimeout(() => n.hidden = true, 3500);
  };
  const pakaiDiSini = async (sumber, pesan) => {
    s = { ...sumber, on: true, khusus: true }; delete s.kecuali; h = { ...s }; mati = false;
    try {
      await chrome.storage.sync.set({ [host]: h, _mati: false }); notif(pesan);
    } catch { notif("✕ Failed to save. Please try again.", true); }
    gambar(); daftar();
  };
  $("ini").onclick = () => pakaiDiSini(s, `✓ ${host} now has its own settings`);
  $("semua").onclick = async () => {
    s = { ...s, on: true, khusus: false }; delete s.kecuali; g = { ...s }; h = {}; mati = false;
    const isi = await chrome.storage.sync.get(null);
    const situs = Object.keys(isi).filter(k => !k.startsWith("_"));
    // situs yang dikecualikan tetap dikecualikan, setelan khusus lainnya dibuang
    const kecuali = Object.fromEntries(situs.filter(k => k !== host && isi[k].kecuali).map(k => [k, { kecuali: true }]));
    await chrome.storage.sync.remove([...situs.filter(k => !kecuali[k]), "_terakhir"]);
    try {
      await chrome.storage.sync.set({ ...kecuali, _global: g, _mati: false }); notif("✓ Applied to all sites");
    } catch { notif("✕ Failed to save. Please try again.", true); }
    gambar(); daftar();
  };
  $("daya").onclick = () => {
    if (!s.on || mati) pilih(s.mode);
    else { mati = true; chrome.storage.sync.set({ _mati: true }); gambar(); }
  };
  $("nyalakan").onclick = () => pilih(s.mode);
  $("reset").onclick = () => { s = { ...AWAL, khusus: s.khusus }; simpan(); };

  async function daftar() {
    const semua = await chrome.storage.sync.get(null);
    const nama = Object.keys(semua).filter(k => !k.startsWith("_") && (semua[k].khusus || semua[k].kecuali));
    $("daftar").textContent = nama.length ? "" : "All sites use the shared settings.";
    for (const k of nama) {
      const baris = el("div", { className: "baris" }), teks = el("div", { textContent: k, title: k });
      teks.append(el("small", { textContent: semua[k].kecuali ? "Excluded" : "Own settings" }));
      const aksi = el("span");
      aksi.style.cssText = "display:flex;gap:6px;flex:none";
      if (semua[k].khusus && k !== host) {
        const salin = tombol("Copy here", () => pakaiDiSini(semua[k], `✓ Copied settings from ${k} to ${host}`));
        salin.style.color = "#6db0ff"; aksi.append(salin);
      }
      baris.append(teks, aksi); aksi.append(tombol("Remove", async () => {
        await chrome.storage.sync.remove(k);
        if (k === host) { h = {}; s = { ...g }; gambar(); }
        daftar();
      }));
      if (k === host) teks.firstChild.textContent += " (this site)";
      $("daftar").append(baris);
    }
    if (!nama.some(k => k !== host && semua[k].khusus))
      $("daftar").append(el("p", { className: "petunjuk", textContent: "Nothing to copy yet. Open the first website, choose “This site only”, then come back here to see “Copy here”." }));
  }
  $("kelola").onclick = () => { bukaLembar("kelola"); daftar(); };

  function gambar() {
    const aktif = s.on && !mati;
    $("off").hidden = aktif;
    document.querySelector("main").hidden = !aktif;
    $("situs").textContent = host;
    $("status").textContent = h.kecuali ? "This site is excluded (unchanged)" : s.khusus ? "Using this site's own settings" : "Using settings for all sites";
    $("daya").setAttribute("aria-pressed", aktif);
    const seg = !aktif || s.mode === "normal" ? "normal" : TEMA[s.mode] ? "tema" : s.mode === "filter" ? "filter" : "gelap";
    for (const b of $("segmen").children) b.setAttribute("aria-pressed", b.dataset.m === seg);
    $("tema").hidden = seg !== "tema";
    for (const b of $("tema").children) b.setAttribute("aria-pressed", b.dataset.id === s.mode);
    // kekuatan & racikan hanya berpengaruh di mode WARNA
    for (const b of $("kotak").children) b.disabled = seg !== "tema" && ["kuat", "racik"].includes(b.dataset.id);
    $("ini").setAttribute("aria-pressed", aktif && !!s.khusus); $("semua").setAttribute("aria-pressed", aktif && !s.khusus);
  }
  gambar();
})();
