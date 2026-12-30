// Kotak lisensi di popup: isi kode dan lihat sisa masa pakai
{
  const info = document.getElementById("lisInfo");
  const isian = document.getElementById("lisKode");
  const tombolAktif = document.getElementById("lisTombol");

  function teks({ _kode, _lic }) {
    if (!_kode) return "Belum ada kode lisensi";
    const habis = Date.parse(_lic?.sampai) < Date.now();
    if (_lic?.valid && !habis) {
      const jenis = _lic.status === "trial" ? "Trial" : "Aktif";
      if (!_lic.sampai) return jenis + ": tanpa batas waktu";
      const hari = Math.ceil((Date.parse(_lic.sampai) - Date.now()) / 86400000);
      const tanggal = new Date(_lic.sampai).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      return `${jenis}: sisa ${hari} hari (sampai ${tanggal})`;
    }
    if (habis || _lic?.alasan === "habis") return "Masa pakai sudah habis";
    if (_lic?.alasan === "nonaktif") return "Lisensi dinonaktifkan";
    if (_lic?.alasan === "tidak_ditemukan") return "Kode tidak ditemukan";
    if (_lic?.alasan === "dipakai") return "Kode sudah dipakai di perangkat lain";
    return "Lisensi belum aktif";
  }
  async function tampil() {
    info.textContent = teks(await chrome.storage.local.get(["_kode", "_lic"]));
  }
  async function aktifkan() {
    const kode = isian.value.trim().toUpperCase();
    if (!kode) return;
    tombolAktif.disabled = true;
    info.textContent = "Mengecek...";
    const berhasil = await chrome.runtime.sendMessage({ jenis: "aktifkan", kode });
    tombolAktif.disabled = false;
    if (berhasil) tampil();
    else info.textContent = "Gagal menghubungi server, coba lagi";
  }
  tombolAktif.onclick = aktifkan;
  isian.onkeydown = e => { if (e.key === "Enter") aktifkan(); };
  chrome.storage.local.get("_kode").then(({ _kode }) => { if (_kode) isian.value = _kode; });
  chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c._lic) tampil(); });
  tampil();
}

// Pemberitahuan versi baru
fetch("https://raw.githubusercontent.com/temenyawasita28-ai/pabzTheme/main/manifest.json", { cache: "no-store" })
  .then(r => r.json())
  .then(({ version }) => {
    if (version.localeCompare(chrome.runtime.getManifest().version, undefined, { numeric: true }) <= 0) return;
    const b = document.createElement("button");
    b.textContent = "Versi " + version + " tersedia - Update";
    b.style.cssText = "width:100%;margin-top:6px;background:#178a55;color:#fff";
    b.onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("update.html") });
    document.getElementById("lisensi")?.append(b);
  })
  .catch(() => {});
