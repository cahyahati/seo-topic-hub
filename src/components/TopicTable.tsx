'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { STATUS_VALUES, type Topic, type TopicStatus, type Writer } from '@/lib/types';
import TopicForm from './TopicForm';

const STATUS_COLORS: Record<TopicStatus, string> = {
  'Idea': 'bg-fuchsia-500/20 text-fuchsia-300',
  'Ready to Assign': 'bg-sky-500/20 text-sky-300',
  'Assigned': 'bg-amber-500/20 text-amber-300',
  'In Review': 'bg-indigo-500/20 text-indigo-300',
  'Published': 'bg-emerald-500/20 text-emerald-300',
};

type Props = {
  projectId: string;
  projectName: string;
  topics: Topic[];
  writers: Writer[];
  onRefresh: () => void;
};

export default function TopicTable({ projectId, projectName, topics, writers, onRefresh }: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [writerFilter, setWriterFilter] = useState<string>('');
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [editing, setEditing] = useState<Topic | null>(null);
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topics.filter(t => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (writerFilter && t.writer_id !== writerFilter) return false;
      if (!q) return true;
      const hay = (t.title + ' ' + t.primary_keywords.join(' ') + ' ' + t.secondary_keywords.join(' ') + ' ' + t.brief).toLowerCase();
      return hay.includes(q);
    });
  }, [topics, search, statusFilter, writerFilter]);

  const writerName = (id: string | null) => id ? (writers.find(w => w.id === id)?.name || '—') : '—';

  async function deleteTopic(t: Topic) {
    if (!confirm(`Delete "${t.title}"? This cannot be undone.`)) return;
    const supabase = createClient();
    await supabase.from('topics').delete().eq('id', t.id);
    onRefresh();
  }

  async function quickStatus(t: Topic, newStatus: TopicStatus) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('topics').update({ status: newStatus }).eq('id', t.id);
    if (user) await supabase.from('activity_log').insert({ user_id: user.id, topic_id: t.id, action: 'Status changed', detail: `${t.status} → ${newStatus}` });
    onRefresh();
  }

  function exportCsv() {
    const rows = [['Title', 'Brief', 'Primary Keywords', 'Secondary Keywords', 'Status', 'Writer', 'Assigned At', 'Deadline', 'Published URL']];
    filtered.forEach(t => rows.push([
      t.title, t.brief,
      t.primary_keywords.join('; '),
      t.secondary_keywords.join('; '),
      t.status,
      writerName(t.writer_id),
      t.assigned_at || '',
      t.deadline || '',
      t.published_url || '',
    ]));
    const csv = rows.map(r => r.map(c => `"${(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.replace(/\W+/g, '_')}_topics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{projectName}</h1>
          <p className="text-slate-400 text-sm">{topics.length} topics total · {filtered.length} shown</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="btn">Export CSV</button>
          <button onClick={() => setCreating(true)} className="btn-primary">+ New Topic</button>
        </div>
      </div>

      <div className="panel flex flex-wrap items-center gap-3">
        <input className="input flex-1 min-w-[200px]" placeholder="Search title, keyword, brief…" value={search} onChange={e => setSearch(e.target.value)} />
        <select className="input w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {STATUS_VALUES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={writerFilter} onChange={e => setWriterFilter(e.target.value)}>
          <option value="">All writers</option>
          <option value="">— Unassigned —</option>
          {writers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <div className="flex bg-slate-800 rounded">
          <button onClick={() => setView('table')} className={`px-3 py-1.5 text-sm rounded ${view === 'table' ? 'bg-indigo-500 text-white' : 'text-slate-300'}`}>Table</button>
          <button onClick={() => setView('kanban')} className={`px-3 py-1.5 text-sm rounded ${view === 'kanban' ? 'bg-indigo-500 text-white' : 'text-slate-300'}`}>Kanban</button>
        </div>
      </div>

      {view === 'table' ? (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase border-b border-slate-800">
                <th className="text-left py-2 px-2">Title</th>
                <th className="text-left py-2 px-2">Keywords</th>
                <th className="text-left py-2 px-2">Status</th>
                <th className="text-left py-2 px-2">Writer</th>
                <th className="text-left py-2 px-2">Assigned</th>
                <th className="text-left py-2 px-2">Deadline</th>
                <th className="text-left py-2 px-2">URL</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(t => (
                <tr key={t.id} className="border-b border-slate-800/60 hover:bg-slate-900/40">
                  <td className="py-3 px-2">
                    <Link href={`/app/topics/${t.id}`} className="font-medium hover:text-indigo-300">{t.title}</Link>
                  </td>
                  <td className="py-3 px-2 max-w-xs">
                    <div>{t.primary_keywords.slice(0,3).map(k => <span key={k} className="tag">{k}</span>)}</div>
                  </td>
                  <td className="py-3 px-2">
                    <select
                      value={t.status}
                      onChange={e => quickStatus(t, e.target.value as TopicStatus)}
                      className={`badge ${STATUS_COLORS[t.status]} border-0 focus:outline-none cursor-pointer`}
                    >
                      {STATUS_VALUES.map(s => <option key={s} value={s} className="bg-slate-900">{s}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-2 text-slate-300">{writerName(t.writer_id)}</td>
                  <td className="py-3 px-2 text-slate-400 text-xs">{t.assigned_at?.slice(0,10) || '—'}</td>
                  <td className="py-3 px-2 text-slate-400 text-xs">{t.deadline || '—'}</td>
                  <td className="py-3 px-2">
                    {t.published_url ? <a href={t.published_url} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline text-xs">↗ link</a> : <span className="text-slate-600">—</span>}
                  </td>
                  <td className="py-3 px-2 whitespace-nowrap">
                    <button onClick={() => setEditing(t)} className="text-slate-400 hover:text-white px-1">✎</button>
                    <button onClick={() => deleteTopic(t)} className="text-slate-400 hover:text-rose-400 px-1">✕</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-slate-500">No topics match filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {STATUS_VALUES.map(s => (
            <div key={s} className="panel min-h-[200px]">
              <div className="flex items-center justify-between mb-3">
                <span className={`badge ${STATUS_COLORS[s]}`}>{s}</span>
                <span className="text-xs text-slate-500">{filtered.filter(t => t.status === s).length}</span>
              </div>
              <div className="space-y-2">
                {filtered.filter(t => t.status === s).map(t => (
                  <div key={t.id} className="bg-slate-950 border border-slate-800 rounded p-2 text-xs">
                    <Link href={`/app/topics/${t.id}`} className="font-medium hover:text-indigo-300 block mb-1">{t.title}</Link>
                    <div className="text-slate-500">{writerName(t.writer_id)}</div>
                    <div className="mt-2 flex gap-1">
                      {STATUS_VALUES.filter(x => x !== t.status).slice(0, 2).map(ns => (
                        <button key={ns} onClick={() => quickStatus(t, ns)} className="text-[10px] px-1 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-400">→ {ns}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <TopicForm
          projectId={projectId}
          writers={writers}
          topic={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); onRefresh(); }}
        />
      )}
    </div>
  );
}
