// Hanya mengubah warna latar (dan teks gelap di atas latar yang digelapkan). Tanpa lapisan di atas halaman.
// Nilai hue di bawah ini disandikan (XOR token lisensi); didekode saat lisensi valid, lihat terapkanLisensi().
const TEMA_SANDI = { gelap: 7391, neon: 7638, hutan: 7241, senja: 7371, permen: 7573, mint: 7246 };
const TEMA = { ...TEMA_SANDI, racik: null };
let lisensiOk = null; // null = status lisensi belum terbaca
function terapkanLisensi(token) {
  lisensiOk = true;
  for (const k of Object.keys(TEMA_SANDI)) TEMA[k] = TEMA_SANDI[k] ^ token;
}
const host = location.hostname;
const bingkai = window !== top; // bingkai (iframe), misalnya live chat
// bingkai dari situs lain (iklan, pembayaran, captcha) tidak disentuh
const asing = [...(location.ancestorOrigins || [])].some(o => o !== location.origin);
const asli = new Map();
let s, mati, tersimpan, matiSimpan, pratinjau, kunci = "", pengamat, adaYangDigelapkan = false;

const kuas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
const ingat = new Map();
function rgb(t) {
  if (!t || t === "none") return null;
  // baca langsung dari teks: Brave Shields mengacak sedikit hasil pembacaan canvas
  const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(t);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  if (!ingat.has(t)) {
    kuas.clearRect(0, 0, 1, 1);
    kuas.fillStyle = "#000"; kuas.fillStyle = t; kuas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = kuas.getImageData(0, 0, 1, 1).data;
    ingat.set(t, { r, g, b, a: a / 255 });
  }
  return ingat.get(t);
}
function hsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b), l = max - d / 2;
  // selisih sangat kecil dianggap abu-abu/putih, bukan warna
  const sat = d > 0.025 ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: sat, l };
}
const warna = (h, sat, l, a) => `hsla(${h},${sat * 100}%,${l * 100}%,${a})`;
const terangTema = () => s.mode === "permen" || s.mode === "mint";
const dasarGelap = () => TEMA.hasOwnProperty(s.mode) && !terangTema();
const gradasi = () => !bingkai && s.mode === "racik" && s.gradasi;
// warna neon digelapkan supaya teks tetap terbaca; "Color strength" mengatur seberapa menyala
const terang = ({ r, g, b }) => [r, g, b].map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
function ujungGradasi(t) {
  const c = hsl(hex(t)), k = s.kuat / 100;
  const sat = 0.55 + 0.45 * k;
  let l = 0.07 + 0.2 * k;
  while (terang(rgb(warna(c.h, sat, l, 1))) > 0.07) l -= 0.01;
  return warna(c.h, sat, l, 1);
}

function latarBaru(c) {
  if (!c || c.a < 0.6) return null;
  const k = hsl(c);
  const h = s.mode === "racik" ? hsl(hex(gradasi() ? s.n1 : s.c1)).h : TEMA[s.mode];
  const sat = s.mode === "gelap" ? 0 : s.kuat / 100;
  if (terangTema()) return k.l > 0.85 && k.s < 0.2 ? { l: k.l - 0.03, css: warna(h, sat, k.l - 0.03, c.a) } : null;
  // baris/label berwarna: warnanya dipertahankan supaya status tetap terbaca
  if (k.s > 0.35 && k.l > 0.2) return k.l > 0.85 ? { l: 0.18, css: warna(k.h, 0.45, 0.18, c.a) } : null;
  if (k.l > 0.5) { const l = 0.09 + (1 - k.l) * 0.4; return { l, css: warna(h, sat * 0.6, l, c.a) }; }
  if (s.mode === "gelap") return null;
  const l = k.l * 0.9 + 0.08; // diangkat sedikit supaya kartu tetap beda dari latar
  return { l, css: warna(h, sat * 0.6, l, c.a) };
}
const hex = t => ({ r: parseInt(t.slice(1, 3), 16), g: parseInt(t.slice(3, 5), 16), b: parseInt(t.slice(5, 7), 16) });

function ubah(el, prop, nilai) {
  if (!asli.has(el)) asli.set(el, []);
  const lama = [prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
  el.style.setProperty(prop, nilai, "important");
  asli.get(el).push([...lama, el.style.getPropertyValue(prop)]);
}
// situs yang punya tema gelap sendiri: di mode DARK pakai itu, tanpa mewarnai elemen satu per satu
const temaBawaan = /(^|\.)youtube\.com$/.test(host);
let pasangBawaan = false, pakaiBalik = false;
function sudahGelap() {
  for (const e of [document.body, document.documentElement]) {
    const c = rgb(getComputedStyle(e).backgroundColor);
    if (c && c.a > 0.5) return hsl(c).l < 0.35;
  }
  return false;
}
const semu = new Set(); // elemen yang teks ::before / ::after-nya diterangkan
function lepas(e) {
  for (const [p, v, pr, milik] of (asli.get(e) || []).reverse()) if (e.style.getPropertyValue(p) === milik) e.style.setProperty(p, v, pr);
  asli.delete(e);
  if (semu.delete(e)) { e.removeAttribute("data-pabz-before"); e.removeAttribute("data-pabz-after"); }
}
// transisi dimatikan hanya pada elemen yang sedang diwarnai, lalu dikembalikan
function diam(daftar, kerja) {
  for (const e of daftar) e.setAttribute("data-pabz-diam", "");
  kerja();
  getComputedStyle(document.documentElement).color; // pastikan warna sudah diterapkan
  for (const e of daftar) e.removeAttribute("data-pabz-diam");
}
function pulihkan() {
  const daftar = [...new Set([...asli.keys(), ...semu])];
  diam(daftar, () => daftar.forEach(lepas));
}
// true bila di belakang teks ini latarnya gelap (setelah diubah)
function diAtasGelap(el) {
  for (let e = el; e; e = e.parentElement) {
    if (e === document.documentElement && gradasi()) return true;
    const g = getComputedStyle(e);
    const ikon = g.backgroundRepeat === "no-repeat" && !/gradient/.test(g.backgroundImage) && !/cover|contain|100%/.test(g.backgroundSize) &&
      Math.max(parseFloat(g.paddingLeft), parseFloat(g.paddingRight)) >= 10;
    if (g.backgroundImage !== "none" && !ikon) return false;
    const c = rgb(g.backgroundColor);
    if (c && c.a > 0.5) return hsl(c).l < 0.45;
  }
  return true;
}
function proses(...akar) {
  const semua = akar.flatMap(a => [a, ...a.querySelectorAll("*")]).filter(e => e.style && !/^(IMG|VIDEO|CANVAS|IFRAME|SCRIPT|STYLE)$/.test(e.tagName));
  // baca semua warna asli dulu, baru diubah
  const info = semua.map(e => { const g = getComputedStyle(e); return [e, rgb(g.backgroundColor), rgb(e.tagName === "text" ? g.fill : g.color)]; });
  // gradasi: wadah selebar layar dibuat tembus supaya gradasinya terlihat
  const luas = e => e === document.body || (e !== document.documentElement && e.offsetWidth >= innerWidth * 0.9 &&
    e.offsetHeight >= innerHeight * 0.8 && !/fixed|absolute/.test(getComputedStyle(e).position));
  const tembus = new Set(gradasi() ? semua.filter(luas) : []);
  for (const [e, bg] of info) { const b = latarBaru(bg); if (b) { adaYangDigelapkan = true; ubah(e, "background-color", tembus.has(e) ? "transparent" : b.css); } }
  if (terangTema()) return;
  const gelap = s.mode === "gelap";
  if (gelap && !adaYangDigelapkan) return; // situs yang aslinya gelap dibiarkan asli
  const teks = info.filter(([e, , c]) => {
    if (!c) return false;
    const k = hsl(c);
    const pudar = gelap ? k.l < 0.55 : (k.l < 0.7 || c.a < 0.85) && !(k.s > 0.4 && k.l > 0.4 && c.a >= 0.85);
    return pudar && diAtasGelap(e);
  });
  for (const [e, , c] of teks) {
    const k = hsl(c);
    ubah(e, e.tagName === "text" ? "fill" : "color", warna(k.h, k.s < 0.4 ? 0 : k.s, Math.max(0.78, 1 - k.l), 1));
  }
  for (const [e] of info) for (const jenis of ["before", "after"]) {
    const g = getComputedStyle(e, "::" + jenis);
    if (g.content === "none" || g.content === "normal" || g.content === '""' || rgb(g.backgroundColor)?.a > 0.5) continue;
    if (hsl(rgb(g.color)).l < 0.55 && diAtasGelap(e)) { e.setAttribute("data-pabz-" + jenis, ""); semu.add(e); }
  }
}

const gaya = document.createElement("style");
// lapisan gradasi tersendiri: tidak perlu digambar ulang saat halaman digulir
const lapisan = document.createElement("pabz-latar");
function isiGaya() {
  const filter = [["brightness", s.terang], ["contrast", s.kontras], ["saturate", s.jenuh]]
    .filter(([, v]) => v !== 100).map(([n, v]) => `${n}(${v}%)`);
  // di bingkai, filter halaman utama sudah berlaku: jangan dipasang dua kali
  if (s.hangat > 0) filter.push(`sepia(${s.hangat / 2}%)`);
  if (s.redup > 0) filter.push(`brightness(${100 - s.redup}%)`);
  const latar = gradasi() ? `pabz-latar{position:fixed!important;inset:0!important;z-index:-1!important;pointer-events:none!important;will-change:transform;display:block!important;background:linear-gradient(135deg,${ujungGradasi(s.n1)},${ujungGradasi(s.n2)})!important}` : "";
  // 90% saja: latar jadi abu-abu gelap, bukan hitam pekat
  const balik = "invert(0.9) hue-rotate(180deg)";
  // kebalikan persisnya, supaya gambar dan video tetap seperti aslinya
  const pulih = "invert(1) contrast(1.25) hue-rotate(180deg)";
  const media = [];
  if (pakaiBalik) { filter.unshift(balik); media.push(pulih); }
  if (s.gambar < 100) media.push(`brightness(${s.gambar}%)`);
  const gambar = (media.length ? `img,video,canvas,embed,object{filter:${media.join(" ")}!important}` : "") +
    // video sematan dibalik lagi supaya warnanya asli
    (pakaiBalik && !bingkai ? `iframe[src*="youtube"],iframe[src*="vimeo"]{filter:${pulih}!important}html{background-color:#fff}` +
      // tirai di belakang jendela popup: diputihkan dulu supaya setelah dibalik tetap gelap
      ".v-modal,.el-overlay,.ant-modal-mask,.ant-drawer-mask,.modal-backdrop,.vxe-modal--wrapper.lock--view{background-color:rgba(255,255,255,.5)!important}" +
      // lapisan loading: aslinya putih pekat, setelah dibalik jadi hitam dan menutupi data
      ".el-dialog,.el-drawer,.vxe-modal--box,.ant-modal-content{outline:1px solid #b4b4b4!important}" +
      ".el-loading-mask,.vxe-loading,.ant-spin-blur::after{background-color:rgba(255,255,255,.25)!important}" : "");
  // scrollbar tipis dan gelap (mode gelap dan warna gelap)
  const gulir = s.gulir !== false && dasarGelap() ? "*{scrollbar-width:auto!important;scrollbar-color:auto!important}" +
    "::-webkit-scrollbar{width:8px!important;height:8px!important}::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:#0d1b36!important}" +
    "::-webkit-scrollbar-thumb{background:#5d6b91!important;border-radius:8px!important;border:1px solid #0d1b36!important}" : "";
  return gulir + gambar + latar + (!bingkai && filter.length ? `html{filter:${filter.join(" ")}}` : "") + (s.css || "") + (TEMA.hasOwnProperty(s.mode) ? "[data-pabz-diam],[data-pabz-diam]::before,[data-pabz-diam]::after{transition:none!important}[data-pabz-before]::before,[data-pabz-after]::after{color:#d6d6d6!important}" : "");
}
// mode filter: tirai popup yang gelap ikut terbalik jadi kabut putih. Dikenali dari bentuknya, apa pun nama class-nya
function cariTirai() {
  for (const e of document.body.querySelectorAll("*")) {
    if (!(e.offsetWidth >= innerWidth * 0.9 && e.offsetHeight >= innerHeight * 0.8)) continue;
    const g = getComputedStyle(e), c = rgb(g.backgroundColor);
    if (g.position === "fixed" && c && c.a > 0.15 && c.a < 0.95 && hsl(c).l < 0.4) ubah(e, "background-color", `rgba(255,255,255,${c.a})`);
  }
}
function bersihkan() {
  if (DarkReader.isEnabled()) DarkReader.disable();
  pengamat?.disconnect();
  lapisan.remove();
  if (pasangBawaan) { document.documentElement.removeAttribute("dark"); pasangBawaan = false; }
  clearTimeout(jeda); jeda = 0; antrean.clear();
  pulihkan();
  adaYangDigelapkan = pakaiBalik = false;
  gaya.textContent = kunci = "";
}
function pakai() {
  if (!lisensiOk) return bersihkan();
  if (!document.body || mati || !s?.on) return bersihkan();
  if (!dalamJadwal()) return bersihkan();
  // tema tidak berubah: cukup perbarui filter/CSS, tanpa mewarnai ulang halaman
  const baru = [s.mode, s.kuat, s.c1, s.gradasi, s.n1, s.n2, s.gambar].join();
  if (baru === kunci && gaya.isConnected) { gaya.textContent = isiGaya(); return; }
  bersihkan();
  kunci = baru;
  document.documentElement.append(gaya);
  if (gradasi()) document.documentElement.append(lapisan);
  // mode filter: balik warna seluruh halaman, kecuali situs yang aslinya sudah gelap
  pakaiBalik = s.mode === "filter" && !sudahGelap();
  gaya.textContent = isiGaya();
  if (pakaiBalik) {
    cariTirai();
    pengamat = new MutationObserver(() => {
      jeda ||= setTimeout(() => { jeda = 0; cariTirai(); pengamat?.takeRecords(); }, 100);
    });
    pengamat.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
  }
  if (!TEMA.hasOwnProperty(s.mode)) return;
  const akar = document.documentElement;
  if (temaBawaan && dasarGelap()) {
    if (!akar.hasAttribute("dark")) { akar.setAttribute("dark", ""); pasangBawaan = true; }
    if (s.mode === "gelap") return;
  }
  // mode DARK memakai mesin Dark Reader (MIT): warna diubah lewat stylesheet, tanpa membalik halaman
  if (s.mode === "gelap") {
    ringkasan();
    pengamat = new MutationObserver(() => {
      jeda ||= setTimeout(() => { jeda = 0; ringkasan(); }, 150);
    });
    pengamat.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (s.mode === "gelap") return DarkReader.enable({ brightness: 100, contrast: 100, sepia: 0, darkSchemeBackgroundColor: "#1d1d26", darkSchemeTextColor: "#e6e6ee" }, { css: "html,body{background-color:#111118!important}td,th{border-color:#28282f!important}.el-range-input{background-color:transparent!important}.el-button--primary,.el-radio-button.is-active .el-radio-button__inner{color:#fff!important}", invert: [], ignoreInlineStyle: [], ignoreImageAnalysis: [] });
  if (!terangTema()) {
    const punya = [akar, document.body].some(e => rgb(getComputedStyle(e).backgroundColor)?.a > 0.5);
    if (!punya) { adaYangDigelapkan = true; ubah(akar, "background-color", latarBaru({ r: 255, g: 255, b: 255, a: 1 }).css); }
  }
  diam([akar, ...akar.querySelectorAll("*")], () => proses(akar));
  pengamat = new MutationObserver(catatan => {
    const tambahan = [];
    for (const m of catatan) {
      if (m.type === "childList") {
        // elemen yang dibuang halaman: kembalikan warna aslinya lalu lupakan
        for (const n of m.removedNodes) if (n.nodeType === 1 && !n.isConnected) for (const e of [n, ...n.querySelectorAll("*")]) lepas(e);
        // elemen baru diwarnai langsung supaya tidak berkedip terang
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) tambahan.push(n);
      } else if (berubah(m)) {
        antrean.add(m.target); // perubahan class/warna dikumpulkan dulu
      }
    }
    warnaiUlang(tambahan);
    pengamat.takeRecords(); // abaikan perubahan buatan Pabz sendiri
    if (antrean.size) jeda ||= setTimeout(olahAntrean, 150);
  });
  pengamat.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "aria-expanded", "is-expanded"], attributeOldValue: true });
}
// kotak ringkasan "Deposit / Withdraw / ... / Manual deduction" di panel kerja: dikenali dari tulisannya
function ringkasan() {
  const jalan = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = jalan.nextNode()); ) {
    if (!n.nodeValue.includes("Manual deduction")) continue;
    // naik sampai wadah yang punya garis tepi: itulah kotaknya
    for (let e = n.parentElement, i = 0; e && e !== document.body && i < 5; e = e.parentElement, i++) {
      if (parseFloat(getComputedStyle(e).borderTopWidth) > 0 && e.textContent.includes("Deposit")) {
        if (!asli.has(e)) {
          ubah(e, "background-color", "#5d5d67");
          ubah(e, "border-color", "#bcbcc4");
        }
        break;
      }
    }
  }
}
const antrean = new Set();
// untuk style, hanya perubahan warna/latar yang dihitung (posisi, lebar, animasi diabaikan)
const bagianWarna = t => (t || "").match(/(?<![\w-])(color|fill|background[\w-]*)\s*:[^;]*|--[\w-]+\s*:\s*(#|rgb|hsl)[^;]*/g)?.join(";") || "";
function berubah(m) {
  const baru = m.target.getAttribute(m.attributeName);
  return m.attributeName === "style" ? bagianWarna(m.oldValue) !== bagianWarna(baru) : m.oldValue !== baru;
}
let jeda = 0;
// semua perubahan diwarnai sekaligus: browser cukup menghitung ulang gaya satu kali, bukan per elemen
function warnaiUlang(node) {
  const pilihan = new Set(node.filter(n => n.isConnected));
  const akar = [...pilihan].filter(n => {
    for (let e = n.parentElement; e; e = e.parentElement) if (pilihan.has(e)) return false;
    return true;
  });
  if (!akar.length) return;
  const daftar = akar.flatMap(n => [n, ...n.querySelectorAll("*")]);
  diam(daftar, () => { daftar.forEach(lepas); proses(...akar); });
}
function olahAntrean() {
  jeda = 0;
  const daftar = [...antrean];
  antrean.clear();
  warnaiUlang(daftar);
  pengamat?.takeRecords();
}

// tirai gelap selama halaman dimuat, supaya tidak berkedip putih
const tirai = document.createElement("style");
tirai.textContent = "html,body{background:#121212!important;color-scheme:dark}";
function pasangTirai() {
  chrome.storage.sync.get([host, "_global", "_mati"]).then(d => {
    const h = d[host], a = h?.khusus ? h : d._global;
    if (document.readyState !== "loading" || !a?.on || a.mode !== "gelap" || a.jadwal || d._mati || h?.kecuali) return;
    document.documentElement.append(tirai);
    setTimeout(() => tirai.remove(), 3000); // pengaman bila halaman sangat lambat
  });
}
// YouTube: pakai tema gelap asli lewat cookie pilihan temanya (PREF f6), bukan hanya atribut "dark"
function temaYouTube() {
  if (host !== "www.youtube.com" || bingkai || pratinjau || !s || lisensiOk === null) return;
  const mau = lisensiOk && !mati && s.on && dasarGelap() && dalamJadwal();
  const pref = /(?:^|; )PREF=([^;]*)/.exec(document.cookie)?.[1] || "";
  const f6 = parseInt(/(?:^|&)f6=([0-9a-f]+)/i.exec(pref)?.[1] || "0", 16);
  const gelap = !!(f6 & 0x400) && !(f6 & 0x80000);
  const semula = localStorage.getItem("pabz-f6"); // pilihan user sebelum diubah Pabz
  let baru;
  if (mau && !gelap) { localStorage.setItem("pabz-f6", f6 & 0x80400); baru = (f6 | 0x400) & ~0x80000; }
  else if (!mau && semula !== null) { localStorage.removeItem("pabz-f6"); baru = (f6 & ~0x80400) | +semula; }
  else return;
  const sisa = pref.split("&").filter(x => x && !x.startsWith("f6="));
  document.cookie = `PREF=${[...sisa, "f6=" + baru.toString(16)].join("&")}; domain=.youtube.com; path=/; max-age=31536000; secure`;
  // tanpa muat ulang otomatis: warna diganti langsung, user sendiri yang memilih kapan memuat ulang
  const akar = document.documentElement;
  if (!mau && !(+semula & 0x400)) akar.removeAttribute("dark");
  if (mau && !akar.hasAttribute("dark")) tawarkanMuatUlang();
  if (!mau) ajakan?.remove();
}
let ajakan;
function tawarkanMuatUlang() {
  ajakan?.remove();
  ajakan = document.createElement("button");
  ajakan.textContent = "Pabz: klik untuk memuat ulang bila ada bagian yang masih terang";
  ajakan.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:10px 14px;border:0;border-radius:8px;background:#2a7de1;color:#fff;font:13px sans-serif;cursor:pointer";
  ajakan.onclick = () => location.reload();
  document.documentElement.append(ajakan);
  setTimeout(() => ajakan.remove(), 8000);
}
// bingkai YouTube (live chat) mengikuti terang/gelap halaman induknya
function ikutiInduk() {
  if (!bingkai || asing || host !== "www.youtube.com") return;
  setTimeout(() => {
    try { document.documentElement.toggleAttribute("dark", parent.document.documentElement.hasAttribute("dark")); } catch {}
  }, 200);
}
function dalamJadwal() {
  if (!s.jadwal) return true;
  const j = new Date().getHours(), a = +s.mulai, b = +s.selesai;
  return a <= b ? j >= a && j < b : j >= a || j < b;
}
function terapkan() {
  tirai.remove(); // lepas dulu agar warna asli halaman terbaca
  s = pratinjau || tersimpan;
  mati = pratinjau ? pratinjau.kecuali : matiSimpan;
  temaYouTube(); // lebih dulu: terang/gelap YouTube ditentukan sebelum diwarnai
  pakai();
  ikutiInduk();
}
function muat() {
  return chrome.storage.sync.get([host, "_global", "_mati"]).then(d => {
    const h = d[host];
    tersimpan = h?.khusus ? h : d._global;
    matiSimpan = d._mati || h?.kecuali;
    terapkan();
  });
}
function muatLisensi() {
  chrome.storage.local.get("_lic").then(({ _lic }) => {
    if (_lic?.valid && !(Date.parse(_lic.sampai) < Date.now()) && typeof _lic.salt === "number" && typeof _lic.t === "number") {
      terapkanLisensi(_lic.t ^ _lic.salt);
    } else {
      lisensiOk = false;
    }
    kunci = ""; // paksa warnai ulang dengan status lisensi terbaru
    terapkan();
  });
}

if (!asing) {
  chrome.storage.onChanged.addListener(c => { if (c._lic) muatLisensi(); });
  chrome.runtime.onConnect.addListener(port => {
    if (port.name !== "pratinjau") return;
    port.onMessage.addListener(draf => { pratinjau = draf; terapkan(); });
    port.onDisconnect.addListener(() => { pratinjau = null; muat(); });
  });
  chrome.storage.onChanged.addListener(c => { if (c[host] || c._global || c._mati) muat(); });
  if (!bingkai) pasangTirai();
  muatLisensi();
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", muat) : muat();
  // setelah halaman lengkap, ukuran wadah sudah pasti: warnai ulang bila memakai gradasi
  addEventListener("load", () => { if (s && gradasi()) kunci = ""; muat(); });
  setInterval(() => s?.jadwal && terapkan(), 60000);
}
