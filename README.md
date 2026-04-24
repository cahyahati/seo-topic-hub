# Topic Hub

Dashboard untuk melacak topic blog SEO yang sudah/belum didelegasikan ke content writer. Mencegah duplikasi penugasan di berbagai project.

## Fitur

- **Multi-project workspace** — kelola belasan project SEO dari satu dashboard
- **Topic tracker** — tabel + Kanban view, dengan status: Idea → Ready to Assign → Assigned → In Review → Published
- **Duplicate detection lintas project** — trigram similarity judul + keyword overlap (gratis, via Postgres `pg_trgm`)
- **Import CSV** — kolom `Judul, Brief, Primary Keywords, Secondary Keywords` (separator `;` untuk multi-keyword)
- **Export CSV** per project
- **Writer management** — assign topic, lihat assigned_at otomatis
- **Writer workload stats** — aktif/assigned/review/published per writer
- **Notifications dashboard** — overdue, stuck in review >7 hari, assigned >14 hari
- **History log per topic** — siapa ubah apa kapan
- **Copy brief for writer** — tombol satu klik copy format rapi ke clipboard
- **Global search** — semua topic di semua project
- **Auth** — email/password (Supabase Auth)

## Setup Lokal

### 1. Install dependencies

```bash
cd topic-hub
npm install
```

### 2. Buat project Supabase

1. Buka https://supabase.com → New Project
2. Tunggu provisioning selesai (~2 menit)

### 3. Jalankan skema database

1. Di Supabase dashboard → **SQL Editor** → New query
2. Copy seluruh isi `supabase/schema.sql`
3. Paste → **Run**

Schema ini akan membuat: `projects`, `writers`, `topics`, `activity_log` + trigram index + RPC `find_duplicates` + Row Level Security.

### 4. Isi environment variables

1. Di Supabase → **Settings → API**
2. Copy **Project URL** dan **anon public key**
3. Buat file `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### 5. (Opsional) Matikan email confirmation untuk dev

Di Supabase → **Authentication → Providers → Email** → matikan "Confirm email" kalau mau langsung bisa login tanpa verifikasi email.

### 6. Jalankan

```bash
npm run dev
```

Buka http://localhost:3000 → Sign up → login → mulai.

## Deploy ke Vercel

1. Push repo ini ke GitHub
2. https://vercel.com → Add New Project → import repo
3. Tambahkan 2 env var yang sama (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
4. Deploy — selesai.

URL production Anda akan otomatis terhubung ke database Supabase yang sama.

## Workflow Sehari-hari

1. **Tambah project** lewat tombol `+` di sidebar (sekali per project SEO)
2. **Tambah writer** di halaman Writers (sekali per writer)
3. **Import topic list** via CSV (atau tambah manual)
   - Saat import, sistem cek duplikat lintas project dan flag yang mirip
4. Setiap topic siap delegasi → buka detail → **Copy for Writer** → paste ke WhatsApp/email
5. Ubah status ke `Assigned` — tanggal otomatis tercatat
6. Saat writer submit → ubah ke `In Review`
7. Saat publish → isi `Published URL` dan set status `Published`

Dashboard akan warn otomatis kalau:
- Deadline terlewat
- Topic nyangkut di `In Review` >7 hari
- Topic `Assigned` >14 hari belum beres

## Format CSV yang Diterima

```csv
Judul,Brief,Primary Keywords,Secondary Keywords
How to start a podcast,"Target beginners, include gear list","how to start a podcast; start podcast 2026","podcast equipment; podcast software"
```

Separator keyword: **`;` (semicolon)**. Kolom case-insensitive, aliases: `Title`, `title`, dll juga diterima.

## Tech Stack

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Supabase (Postgres + Auth + RLS)
- Postgres `pg_trgm` untuk fuzzy duplicate detection
- Papaparse untuk CSV

## Struktur

```
src/
├── app/
│   ├── login, signup      — auth pages
│   ├── app/
│   │   ├── page.tsx       — dashboard home (notifications, stats)
│   │   ├── projects/[id]  — topic table per project
│   │   ├── topics/[id]    — topic detail + history
│   │   ├── writers        — writer CRUD
│   │   ├── import         — CSV upload
│   │   └── search         — global search
├── components/
│   ├── Sidebar, TopicTable, TopicForm
└── lib/
    ├── types.ts, supabase-client.ts, supabase-server.ts
supabase/schema.sql         — paste ini ke Supabase SQL Editor
```
