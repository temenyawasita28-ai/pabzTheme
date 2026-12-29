// ===== Lisensi =====
// Kode diketik sendiri oleh pemakai di popup.
const CEK_URL = "https://mjjwspbwijccelxcjjij.supabase.co/functions/v1/cek-lisensi";
const KUNCI_PUBLIK = "sb_publishable_VDMcHXRGKiCIrx2V8V8alQ_IkQZaVFi";

async function cekLisensi() {
  const { _kode } = await chrome.storage.local.get("_kode");
  if (!_kode) {
    await chrome.storage.local.set({ _lic: { valid: false }, _lic_at: Date.now() });
    return true;
  }
  let { _perangkat } = await chrome.storage.local.get("_perangkat");
  if (!_perangkat) {
    _perangkat = crypto.randomUUID();
    await chrome.storage.local.set({ _perangkat });
  }
  try {
    const r = await fetch(CEK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + KUNCI_PUBLIK },
      body: JSON.stringify({ kode: _kode, perangkat: _perangkat }),
    });
    if (!r.ok) return false; // server bermasalah: biarkan data lama
    const d = await r.json();
    // abaikan jawaban kalau kode sudah diganti selagi menunggu
    if ((await chrome.storage.local.get("_kode"))._kode !== _kode) return false;
    await chrome.storage.local.set({ _lic: d, _lic_at: Date.now() });
    return true;
  } catch {
    return false; // offline: biarkan data lama
  }
}
chrome.runtime.onMessage.addListener((m, _, balas) => {
  if (m?.jenis !== "aktifkan") return;
  chrome.storage.local.set({ _kode: m.kode, _lic: { valid: false } }).then(cekLisensi).then(balas);
  return true;
});
// cek berkala, plus saat pindah tab (paling sering sekali per 1 hari)
let sedangCek = false;
async function cekJikaPerlu() {
  if (sedangCek) return;
  sedangCek = true;
  const { _lic_at = 0 } = await chrome.storage.local.get("_lic_at");
  if (Date.now() - _lic_at > 1440 * 60000) await cekLisensi();
  sedangCek = false;
}
chrome.runtime.onStartup.addListener(cekLisensi);
chrome.runtime.onInstalled.addListener(cekLisensi);
chrome.alarms.get("cekLisensi").then(a => {
  if (a?.periodInMinutes !== 1440) chrome.alarms.create("cekLisensi", { periodInMinutes: 1440 });
});
chrome.alarms.onAlarm.addListener(a => { if (a.name === "cekLisensi") cekLisensi(); });
chrome.tabs.onActivated.addListener(cekJikaPerlu);
cekJikaPerlu();
// ===== /Lisensi =====

chrome.commands.onCommand.addListener(async (c, tab) => {
  if (c === "semua") {
    const { _mati } = await chrome.storage.sync.get("_mati");
    return chrome.storage.sync.set({ _mati: !_mati });
  }
  if (!tab?.url) return;
  const k = new URL(tab.url).hostname;
  const d = await chrome.storage.sync.get(k);
  await chrome.storage.sync.set({ [k]: { ...d[k], kecuali: !d[k]?.kecuali } });
});

// ===== Update otomatis =====
// Script update menimpa file di folder; kalau versi di folder berubah, muat ulang ekstensi.
async function cekVersiFolder() {
  try {
    const m = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
    if (m.version !== chrome.runtime.getManifest().version) chrome.runtime.reload();
  } catch {}
}
chrome.alarms.get("cekVersi").then(a => { if (!a) chrome.alarms.create("cekVersi", { periodInMinutes: 15 }); });
chrome.alarms.onAlarm.addListener(a => { if (a.name === "cekVersi") cekVersiFolder(); });
