const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id), f = $("f");
const isian = [["pria","Nama lengkap pria"],["priaPanggil","Nama panggilan pria"],["priaOrtu","Putra keberapa dan orang tua",1],
  ["wanita","Nama lengkap wanita"],["wanitaPanggil","Nama panggilan wanita"],["wanitaOrtu","Putri keberapa dan orang tua",1],
  ["akad","Akad: hari, tanggal, jam",1],["akadAlamat","Alamat akad",1],["resepsi","Resepsi: hari, tanggal, jam",1],["alamat","Alamat resepsi",1],
  ["turutW","Turut mengundang: pihak perempuan",1],["turutP","Turut mengundang: pihak laki-laki",1],["ket","Keterangan tambahan",1],
  ["maps","Tautan Google Maps (jadi barcode)"],["denah","Denah lokasi, satu tempat per baris",1]];
$("isian").innerHTML = `<label>Isi otomatis: tempel data dari pemesan<textarea id="tempel" rows="6"></textarea></label><p><button type="button" id="isiOtomatis" class="alt">Isi formulir</button></p>` +
  isian.map(([k, l, area]) => `<label>${l}${area ? `<textarea name="${k}" rows="3"></textarea>` : `<input name="${k}">`}</label>`).join("");

function urai(teks) {
  const label = [["Nama Lengkap Pria","pria"],["Nama Panggilan Pria","priaPanggil"],["Putra Keberapa","priaOrtu"],
    ["Nama Lengkap Wanita","wanita"],["Nama Panggilan Wanita","wanitaPanggil"],["Putri Keberapa","wanitaOrtu"],
    ["Tanggal & Hari Akad","akad"],["Jam Akad","akad"],["Alamat Akad","akadAlamat"],
    ["Tanggal & Hari Resepsi","resepsi"],["Jam Resepsi","resepsi"],["Alamat Resepsi","alamat"]];
  const judul = [["Pihak Perempuan","turutW"],["Pihak laki","turutP"],["Keterangan Tambahan","ket"],["Link Lokasi","maps"],["Denah","denah"]];
  const hasil = {}; let kini = null;
  const tambah = v => { if (kini && v) hasil[kini] = hasil[kini] ? hasil[kini] + "\n" + v : v; };
  for (const baris of teks.split("\n")) {
    const t = baris.replace(/^[\s•*\-]+/, "").trim();
    if (!t) continue;
    if (/^(🔴|Calon Mempelai|Turut Mengundang)/i.test(t) || /^(Akad Nikah|Resepsi)$/i.test(t)) { kini = null; continue; }
    const j = judul.find(([a]) => t.toLowerCase().startsWith(a.toLowerCase()));
    if (j) { kini = j[1]; continue; }
    const l = label.find(([a]) => t.toLowerCase().startsWith(a.toLowerCase()));
    if (l && t.includes(":")) { kini = l[1]; tambah((l[0].startsWith("Jam") ? "Pukul " : "") + t.slice(t.indexOf(":") + 1).trim()); }
    else tambah(t);
  }
  return hasil;
}
$("isiOtomatis").onclick = () => {
  const hasil = urai($("tempel").value), n = Object.keys(hasil).length;
  for (const [k, v] of Object.entries(hasil)) f.elements[k].value = v;
  if (now) kirim();
  alert(n ? n + " kolom terisi. Periksa lagi sebelum disimpan." : "Format tidak dikenali.");
};
let now = null; // undangan yang sedang diubah

// Tombol Terbitkan di samping Simpan, menggantikan kotak centang
const terbit = document.createElement("button");
terbit.type = "button";
f.querySelector(".baris").append(terbit);
f.elements.published.closest("label").hidden = true;
terbit.onclick = () => {
  if (!f.reportValidity()) return;
  f.elements.published.checked = !now.published;
  f.requestSubmit(f.querySelector(".baris button:not([type])"));
};

const tampil = id => {
  ["awal","masuk","dasbor","editor"].forEach(s => $(s).hidden = s !== id);
  // Tombol halaman depan hanya muncul di halaman depan
  document.querySelectorAll("header nav [data-mulai], header nav [data-awal]").forEach(el => el.hidden = id !== "awal");
};
const gagal = e => e && (alert("Gagal: " + e.message), true);
const nilai = () => ({ ...Object.fromEntries(isian.map(([k]) => [k, f.elements[k].value])), foto: now.data.foto || "" });
let fotoSementara = null; // foto yang dipilih tetapi belum disimpan
const kirim = () => {
  const file = f.elements.foto.files[0];
  if (fotoSementara?.file !== file) {
    if (fotoSementara) URL.revokeObjectURL(fotoSementara.url);
    fotoSementara = file ? { file, url: URL.createObjectURL(file) } : null;
  }
  $("pratinjau").contentWindow.postMessage({ ...nilai(), ...(file && { foto: fotoSementara.url }) }, location.origin);
};
f.oninput = () => now && kirim();
addEventListener("message", e => { if (e.origin === location.origin && e.data === "siap" && now) kirim(); });

async function dasbor() {
  now = null; tampil("dasbor");
  const { data, error } = await db.from("invitations").select().order("created_at", { ascending: false });
  if (gagal(error)) return;
  $("list").textContent = data.length ? "" : "Belum ada undangan. Tekan Buat undangan.";
  for (const r of data) {
    const d = document.createElement("div"); d.className = "kotak baris";
    d.textContent = ([r.data.wanitaPanggil, r.data.priaPanggil].filter(Boolean).join(" & ") || r.slug) + (r.published ? " (terbit)" : " (draf)");
    const kotak = document.createElement("span");
    for (const [teks, aksi] of [["Ubah", () => buka(r)], ["Hapus", async () => {
      if (!confirm("Hapus " + r.slug + "?")) return;
      gagal((await db.from("invitations").delete().eq("id", r.id)).error); dasbor();
    }]]) { const b = document.createElement("button"); b.className = "alt"; b.textContent = teks; b.onclick = aksi; kotak.append(b, " "); }
    d.append(kotak); $("list").append(d);
  }
}
function buka(r) {
  now = r; f.reset(); tampil("editor");
  terbit.textContent = r.published ? "Batalkan terbit" : "Terbitkan";
  f.elements.slug.value = r.slug; f.elements.published.checked = r.published;
  isian.forEach(([k]) => f.elements[k].value = r.data[k] || "");
  kirim(); segarkan();
}
$("baru").onclick = () => buka({ slug: "", published: false, data: {} });
$("kembali").onclick = dasbor;
// Tautan dibuat otomatis dari nama panggilan, ditambah kode acak agar tidak bentrok
const buatAlamat = d => (`${d.wanitaPanggil} ${d.priaPanggil}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "undangan")
  + "-" + Math.random().toString(36).slice(2, 6);
f.onsubmit = async e => {
  e.preventDefault();
  const data = nilai(), file = f.elements.foto.files[0];
  if (file) {
    const { data: { user } } = await db.auth.getUser();
    const path = `${user.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    if (gagal((await db.storage.from("foto").upload(path, file)).error)) return;
    data.foto = db.storage.from("foto").getPublicUrl(path).data.publicUrl;
  }
  const baris = { slug: now.slug || buatAlamat(data), published: f.elements.published.checked, data };
  const q = db.from("invitations");
  const res = await (now.id ? q.update(baris).eq("id", now.id) : q.insert(baris)).select().single();
  if (gagal(res.error)) return;
  buka(res.data);
  alert(res.data.published ? "Undangan sudah terbit. Tautan tamu:\n" + new URL("u.html?u=" + res.data.slug, location.href).href : "Tersimpan (masih draf)");
};
$("salin").onclick = () => {
  if (!now.published) return alert("Centang Terbitkan lalu Simpan dulu.");
  navigator.clipboard.writeText(new URL("u.html?u=" + now.slug, location.href).href).then(() => alert("Tautan disalin"));
};
// Pesan undangan per tamu
$("salin").insertAdjacentHTML("afterend", `<h3>Kirim ke tamu</h3><label>Nama tamu<input id="tamu" placeholder="Ade Susanto & Keluarga"></label>
  <label>Pesan undangan<textarea id="pesan" rows="10" readonly></textarea></label>
  <button type="button" id="salinPesan">Salin pesan</button> <button type="button" id="wa" class="alt">Kirim lewat WhatsApp</button>`);
function buatPesan() {
  const nama = $("tamu").value.trim(), d = nilai();
  const url = new URL("u.html", location.href);
  url.searchParams.set("u", now.slug);
  if (nama) url.searchParams.set("to", nama);
  return `Kepada Yth.
Bapak/Ibu/Saudara/i
${nama || "(nama tamu)"}
di tempat

Assalamu’alaikum Warahmatullahi Wabarakatuh

Dengan hormat, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara pernikahan:

${d.wanitaPanggil} & ${d.priaPanggil}

Detail lengkap mengenai informasi acara dapat diakses melalui undangan digital berikut:
${now.published ? url.href : "(terbitkan dulu untuk mendapat tautan)"}

Besar harapan kami atas kehadiran serta doa restu yang diberikan. Atas perhatian dan kehadirannya, kami ucapkan terima kasih.

Wassalamu’alaikum Warahmatullahi Wabarakatuh`;
}
const segarkan = () => $("pesan").value = buatPesan();
f.addEventListener("input", segarkan);
$("tamu").onkeydown = e => { if (e.key === "Enter") e.preventDefault(); };
const siapKirim = () => {
  if (!now.published) return alert("Tekan Terbitkan dulu."), false;
  if (!$("tamu").value.trim()) return alert("Isi nama tamu dulu."), false;
  segarkan(); return true;
};
$("salinPesan").onclick = () => { if (siapKirim()) navigator.clipboard.writeText($("pesan").value).then(() => alert("Pesan disalin")); };
$("wa").onclick = () => { if (siapKirim()) open("https://wa.me/?text=" + encodeURIComponent($("pesan").value), "_blank", "noopener"); };
$("auth").onsubmit = async e => {
  e.preventDefault();
  const akun = { email: e.target.email.value, password: e.target.password.value };
  const daftar = e.submitter.name === "daftar";
  const { data, error } = await (daftar ? db.auth.signUp({ ...akun, options: { emailRedirectTo: location.href } }) : db.auth.signInWithPassword(akun));
  if (gagal(error)) return;
  if (!data.session) return alert("Cek email Anda untuk konfirmasi, lalu masuk.");
  $("keluar").hidden = false; dasbor();
};
$("keluar").onclick = async () => { await db.auth.signOut(); location.reload(); };
// Halaman depan selalu tampil pertama
document.querySelectorAll("[data-mulai]").forEach(el => el.onclick = async e => {
  e.preventDefault();
  if ((await db.auth.getSession()).data.session) dasbor(); else tampil("masuk");
});
document.querySelectorAll("[data-awal]").forEach(el => el.onclick = e => { e.preventDefault(); tampil("awal"); $("fitur").scrollIntoView({ behavior: "smooth" }); });
$("logo").onclick = () => { tampil("awal"); scrollTo(0, 0); };
db.auth.getSession().then(({ data }) => { $("keluar").hidden = !data.session; tampil("awal"); });
