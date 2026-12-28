const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id), f = $("f");
const isian = [["wanita","Nama lengkap mempelai wanita"],["wanitaPanggil","Nama panggilan wanita"],["wanitaOrtu","Orang tua wanita",1],
  ["pria","Nama lengkap mempelai pria"],["priaPanggil","Nama panggilan pria"],["priaOrtu","Orang tua pria",1],
  ["akad","Akad: hari, tanggal, jam",1],["resepsi","Resepsi: hari, tanggal, jam",1],["alamat","Alamat acara",1],["maps","Tautan Google Maps"]];
$("isian").innerHTML = isian.map(([k, l, area]) => `<label>${l}${area ? `<textarea name="${k}" rows="2"></textarea>` : `<input name="${k}">`}</label>`).join("");
let now = null; // undangan yang sedang diubah

const tampil = id => ["masuk","dasbor","editor"].forEach(s => $(s).hidden = s !== id);
const gagal = e => e && (alert("Gagal: " + e.message), true);
const nilai = () => ({ ...Object.fromEntries(isian.map(([k]) => [k, f.elements[k].value])), foto: now.data.foto || "" });
const kirim = () => $("pratinjau").contentWindow.postMessage(nilai(), location.origin);
f.oninput = () => now && kirim();
addEventListener("message", e => { if (e.origin === location.origin && e.data === "siap" && now) kirim(); });

async function dasbor() {
  now = null; tampil("dasbor");
  const { data, error } = await db.from("invitations").select().order("created_at", { ascending: false });
  if (gagal(error)) return;
  $("list").textContent = data.length ? "" : "Belum ada undangan. Tekan Buat undangan.";
  for (const r of data) {
    const d = document.createElement("div"); d.className = "kotak baris";
    d.textContent = r.slug + (r.published ? " (terbit)" : " (draf)");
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
  f.elements.slug.value = r.slug; f.elements.published.checked = r.published;
  isian.forEach(([k]) => f.elements[k].value = r.data[k] || "");
  kirim();
}
$("baru").onclick = () => buka({ slug: "", published: false, data: {} });
$("kembali").onclick = dasbor;
f.onsubmit = async e => {
  e.preventDefault();
  const data = nilai(), file = f.elements.foto.files[0];
  if (file) {
    const { data: { user } } = await db.auth.getUser();
    const path = `${user.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    if (gagal((await db.storage.from("foto").upload(path, file)).error)) return;
    data.foto = db.storage.from("foto").getPublicUrl(path).data.publicUrl;
  }
  const baris = { slug: f.elements.slug.value, published: f.elements.published.checked, data };
  const q = db.from("invitations");
  const res = await (now.id ? q.update(baris).eq("id", now.id) : q.insert(baris)).select().single();
  if (gagal(res.error)) return;
  buka(res.data); alert("Tersimpan");
};
$("salin").onclick = () => {
  if (!now.published) return alert("Centang Terbitkan lalu Simpan dulu.");
  navigator.clipboard.writeText(new URL("u.html?u=" + now.slug, location.href).href).then(() => alert("Tautan disalin"));
};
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
db.auth.getSession().then(({ data }) => { if (data.session) { $("keluar").hidden = false; dasbor(); } else tampil("masuk"); });
