'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import type { Project } from '@/lib/types';

export default function Sidebar({ projects, email }: { projects: Project[]; email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('projects').insert({ name: name.trim(), user_id: user.id });
    if (!error) { setName(''); setAdding(false); router.refresh(); }
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const linkCls = (href: string, exact = false) =>
    `block px-3 py-2 rounded text-sm ${
      (exact ? pathname === href : pathname.startsWith(href))
        ? 'bg-indigo-500 text-white'
        : 'text-slate-300 hover:bg-slate-800'
    }`;

  return (
    <aside className="w-64 shrink-0 bg-slate-900/80 border-r border-slate-800 min-h-screen flex flex-col">
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-indigo-400 text-xl">◎</span>
          <span className="font-semibold">Topic Hub</span>
        </div>
      </div>

      <nav className="p-2 space-y-1">
        <Link href="/app" className={linkCls('/app', true)}>📊 Dashboard</Link>
        <Link href="/app/search" className={linkCls('/app/search')}>🔎 Search</Link>
        <Link href="/app/writers" className={linkCls('/app/writers')}>✍️ Writers</Link>
        <Link href="/app/import" className={linkCls('/app/import')}>⬆️ Import CSV</Link>
      </nav>

      <div className="p-2 mt-2">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-xs uppercase text-slate-500 tracking-wider">Projects</span>
          <button onClick={() => setAdding(v => !v)} className="text-slate-400 hover:text-white text-lg leading-none">+</button>
        </div>
        {adding && (
          <form onSubmit={addProject} className="px-2 pb-2 space-y-2">
            <input autoFocus className="input" placeholder="Project name" value={name} onChange={e => setName(e.target.value)} />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary flex-1 text-xs py-1">Add</button>
              <button type="button" onClick={() => setAdding(false)} className="btn flex-1 text-xs py-1">Cancel</button>
            </div>
          </form>
        )}
        <div className="space-y-1 max-h-[50vh] overflow-y-auto">
          {projects.length === 0 && <div className="px-3 py-2 text-xs text-slate-500">No projects yet</div>}
          {projects.map(p => (
            <Link key={p.id} href={`/app/projects/${p.id}`} className={linkCls(`/app/projects/${p.id}`)}>
              📁 {p.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-auto p-4 border-t border-slate-800 text-xs text-slate-400">
        <div className="truncate mb-2">{email}</div>
        <button onClick={signOut} className="text-rose-400 hover:underline">Sign out</button>
      </div>
    </aside>
  );
}
