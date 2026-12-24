# Sistem Informasi Presensi Siswa — SDN Pasawahan 1

Jl. Sayati Hilir No. 111, Kec. Margahayu, Kab. Bandung.  
Next.js 16 (App Router, TypeScript, Tailwind CSS v4) + Supabase (Postgres, Auth, RLS).

## 1. Konfigurasi Environment

Salin `.env.example` menjadi `.env.local` lalu isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

## 2. Eksekusi Database Supabase

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push --remote --yes
npx supabase db query --remote --file supabase/seed.sql
```

> Untuk lokal (butuh Docker): `npx supabase start && npx supabase db reset`.

Akun demo dari `seed.sql` (password `Password123!`):
- `admin@sdnpasawahan1.sch.id` (admin)
- `guru1a@sdnpasawahan1.sch.id` (guru kelas 1A)
- `guru4a@sdnpasawahan1.sch.id` (guru kelas 4A)
- `wali.alya@sdnpasawahan1.sch.id` (wali murid Alya)
- `wali.fajar@sdnpasawahan1.sch.id` (wali murid Fajar)

## 3. Jalankan & Deploy

```bash
npm install
npm run dev
npm run build
```

Deploy ke Vercel: import repository, set dua env var di atas, lalu deploy. HTTPS aktif otomatis di Vercel (wajib untuk Geolocation GPS & Kamera).

## Catatan Next.js 16

Next.js 16 menggunakan konvensi `src/proxy.ts` (menggantikan `middleware.ts` yang deprecated). Proteksi seluruh route berjalan di `src/proxy.ts` → `src/lib/supabase/middleware.ts`. Jangan menambahkan `middleware.ts` karena Next.js 16 akan menolaknya saat build/dev.
# sp-presensi
