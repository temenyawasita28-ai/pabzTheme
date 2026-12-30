const REPO = "temenyawasita28-ai/pabzTheme";
const info = document.getElementById("info");
const tombol = document.getElementById("mulai");

// ingat folder yang dipilih, supaya cukup dipilih sekali
function simpanan(mode, kerja) {
  return new Promise((ok, gagal) => {
    const buka = indexedDB.open("pabz", 1);
    buka.onupgradeneeded = () => buka.result.createObjectStore("data");
    buka.onerror = () => gagal(buka.error);
    buka.onsuccess = () => {
      const r = kerja(buka.result.transaction("data", mode).objectStore("data"));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => gagal(r.error);
    };
  });
}
let folder;
simpanan("readonly", s => s.get("folder")).then(f => { folder = f; });

async function tulis(dir, nama, isi) {
  const w = await (await dir.getFileHandle(nama, { create: true })).createWritable();
  await w.write(isi);
  await w.close();
}
// pastikan folder yang dipilih memang folder yang sedang dipakai ekstensi ini
async function folderBenar(dir) {
  const tanda = crypto.randomUUID();
  await tulis(dir, "cek-folder.txt", tanda);
  try {
    return await (await fetch(chrome.runtime.getURL("cek-folder.txt"), { cache: "no-store" })).text() === tanda;
  } catch {
    return false;
  } finally {
    await dir.removeEntry("cek-folder.txt");
  }
}
async function ambil(url) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("GitHub menjawab " + r.status);
  return r;
}
async function update() {
  if (!window.showDirectoryPicker) {
    info.textContent = "Di Brave, buka brave://flags/#file-system-access-api, pilih Enabled, lalu Relaunch.";
    return;
  }
  if (folder && await folder.requestPermission({ mode: "readwrite" }) !== "granted") return;
  if (!folder) folder = await showDirectoryPicker({ mode: "readwrite" });
  if (!await folderBenar(folder)) {
    folder = undefined;
    info.textContent = "Folder salah. Klik lagi dan pilih folder tempat Pabz dipasang.";
    return;
  }
  await simpanan("readwrite", s => s.put(folder, "folder"));
  info.textContent = "Mengunduh...";
  const { sha } = await (await ambil(`https://api.github.com/repos/${REPO}/commits/main`)).json();
  const daftar = await (await ambil(`https://api.github.com/repos/${REPO}/contents?ref=${sha}`)).json();
  // unduh semua dulu; kalau ada yang gagal, tidak ada file yang berubah
  const berkas = await Promise.all(daftar.filter(f => f.type === "file" && f.name !== "README.md")
    .map(async f => [f.name, await (await ambil(f.download_url)).blob()]));
  // manifest.json paling akhir
  berkas.sort((a, b) => (a[0] === "manifest.json") - (b[0] === "manifest.json"));
  for (const [nama, isi] of berkas) await tulis(folder, nama, isi);
  info.textContent = "Selesai. Memuat ulang Pabz...";
  setTimeout(() => chrome.runtime.reload(), 1500);
}
tombol.onclick = async () => {
  tombol.disabled = true;
  try {
    await update();
  } catch (e) {
    info.textContent = "Gagal: " + e.message;
  }
  tombol.disabled = false;
};
