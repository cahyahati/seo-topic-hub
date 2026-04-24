'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-client';
import type { Project, Topic } from '@/lib/types';

export default function SearchPage() {
  const [q, setQ] = useState('');
  const [topics, setTopics] = useState<Topic[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const [{ data: t }, { data: p }] = await Promise.all([
        supabase.from('topics').select('*').order('created_at', { ascending: false }),
        supabase.from('projects').select('*'),
      ]);
      setTopics((t || []) as Topic[]);
      setProjects((p || []) as Project[]);
    })();
  }, []);

  const nameOf = (id: string) => projects.find(p => p.id === id)?.name || '—';
  const query = q.trim().toLowerCase();
  const results = query
    ? topics.filter(t => {
        const hay = (t.title + ' ' + t.primary_keywords.join(' ') + ' ' + t.secondary_keywords.join(' ') + ' ' + t.brief).toLowerCase();
        return hay.includes(query);
      })
    : topics.slice(0, 50);

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">Global Search</h1>
      <input autoFocus className="input" placeholder="Search all topics across projects…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="panel">
        <div className="text-xs text-slate-500 mb-2">{results.length} result(s){query ? '' : ' · showing recent'}</div>
        <ul className="divide-y divide-slate-800">
          {results.map(t => (
            <li key={t.id} className="py-3">
              <Link href={`/app/topics/${t.id}`} className="block hover:bg-slate-900 rounded px-2 py-1">
                <div className="font-medium">{t.title}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {nameOf(t.project_id)} · {t.status} · {t.primary_keywords.slice(0, 3).join(', ') || 'no keywords'}
                </div>
              </Link>
            </li>
          ))}
          {results.length === 0 && <li className="py-6 text-center text-slate-500 text-sm">No topics match.</li>}
        </ul>
      </div>
    </div>
  );
}
