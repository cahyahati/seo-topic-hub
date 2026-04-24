'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-client';
import type { Activity, Project, Topic, Writer } from '@/lib/types';
import TopicForm from '@/components/TopicForm';

export default function TopicDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [writers, setWriters] = useState<Writer[]>([]);
  const [log, setLog] = useState<Activity[]>([]);
  const [editing, setEditing] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const { data: t } = await supabase.from('topics').select('*').eq('id', id).maybeSingle();
    if (!t) return;
    setTopic(t as Topic);
    const [{ data: p }, { data: w }, { data: a }] = await Promise.all([
      supabase.from('projects').select('*').eq('id', (t as Topic).project_id).maybeSingle(),
      supabase.from('writers').select('*').order('name'),
      supabase.from('activity_log').select('*').eq('topic_id', id).order('created_at', { ascending: false }),
    ]);
    setProject((p as Project) || null);
    setWriters((w || []) as Writer[]);
    setLog((a || []) as Activity[]);
  }, [id]);

  useEffect(() => { refresh(); }, [refresh]);

  if (!topic) return <div className="p-8 text-slate-400">Loading…</div>;

  const writer = writers.find(w => w.id === topic.writer_id);

  async function copyForWriter() {
    if (!topic) return;
    const text = [
      `Title: ${topic.title}`,
      '',
      `Primary Keywords: ${topic.primary_keywords.join(', ') || '—'}`,
      `Secondary Keywords: ${topic.secondary_keywords.join(', ') || '—'}`,
      '',
      `Brief:`,
      topic.brief || '(no brief yet)',
      '',
      topic.deadline ? `Deadline: ${topic.deadline}` : '',
    ].filter(Boolean).join('\n');
    await navigator.clipboard.writeText(text);
    setCopyStatus('Copied to clipboard ✓');
    setTimeout(() => setCopyStatus(''), 2000);
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-4">
      <div className="text-sm text-slate-400">
        {project && <Link href={`/app/projects/${project.id}`} className="hover:text-white">← {project.name}</Link>}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{topic.title}</h1>
          <div className="text-sm text-slate-400 mt-1">
            <span className="badge bg-indigo-500/20 text-indigo-300">{topic.status}</span>
            {writer && <span className="ml-2">· {writer.name}</span>}
            {topic.assigned_at && <span className="ml-2">· Assigned {topic.assigned_at.slice(0, 10)}</span>}
            {topic.deadline && <span className="ml-2">· Due {topic.deadline}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={copyForWriter} className="btn">📋 Copy for Writer</button>
          <button onClick={() => setEditing(true)} className="btn-primary">Edit</button>
        </div>
      </div>
      {copyStatus && <div className="text-emerald-400 text-sm">{copyStatus}</div>}

      <section className="panel">
        <h2 className="font-semibold mb-2 text-sm text-slate-400 uppercase">Primary Keywords</h2>
        <div>{topic.primary_keywords.length ? topic.primary_keywords.map(k => <span key={k} className="tag">{k}</span>) : <span className="text-slate-500 text-sm">—</span>}</div>
      </section>

      <section className="panel">
        <h2 className="font-semibold mb-2 text-sm text-slate-400 uppercase">Secondary Keywords</h2>
        <div>{topic.secondary_keywords.length ? topic.secondary_keywords.map(k => <span key={k} className="tag">{k}</span>) : <span className="text-slate-500 text-sm">—</span>}</div>
      </section>

      <section className="panel">
        <h2 className="font-semibold mb-2 text-sm text-slate-400 uppercase">Brief</h2>
        <div className="whitespace-pre-wrap text-sm">{topic.brief || <span className="text-slate-500">No brief yet.</span>}</div>
      </section>

      {topic.published_url && (
        <section className="panel">
          <h2 className="font-semibold mb-2 text-sm text-slate-400 uppercase">Published URL</h2>
          <a href={topic.published_url} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline break-all">{topic.published_url}</a>
        </section>
      )}

      <section className="panel">
        <h2 className="font-semibold mb-3 text-sm text-slate-400 uppercase">History Log</h2>
        {log.length === 0 ? (
          <p className="text-slate-500 text-sm">No activity yet.</p>
        ) : (
          <ul className="space-y-2">
            {log.map(a => (
              <li key={a.id} className="flex gap-3 text-sm border-l-2 border-slate-700 pl-3">
                <div className="text-slate-400 text-xs w-32 shrink-0">{new Date(a.created_at).toLocaleString()}</div>
                <div>
                  <div className="font-medium">{a.action}</div>
                  {a.detail && <div className="text-slate-400 text-xs">{a.detail}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && project && (
        <TopicForm
          projectId={project.id}
          writers={writers}
          topic={topic}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); refresh(); }}
        />
      )}
    </div>
  );
}
