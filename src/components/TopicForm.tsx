'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import { STATUS_VALUES, type DuplicateMatch, type Topic, type TopicStatus, type Writer } from '@/lib/types';

type Props = {
  projectId: string;
  writers: Writer[];
  topic?: Topic | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function TopicForm({ projectId, writers, topic, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(topic?.title || '');
  const [brief, setBrief] = useState(topic?.brief || '');
  const [primary, setPrimary] = useState((topic?.primary_keywords || []).join('; '));
  const [secondary, setSecondary] = useState((topic?.secondary_keywords || []).join('; '));
  const [status, setStatus] = useState<TopicStatus>(topic?.status || 'Idea');
  const [writerId, setWriterId] = useState<string>(topic?.writer_id || '');
  const [deadline, setDeadline] = useState<string>(topic?.deadline || '');
  const [publishedUrl, setPublishedUrl] = useState<string>(topic?.published_url || '');
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live duplicate check
  useEffect(() => {
    const h = setTimeout(async () => {
      if (!title.trim() && !primary.trim()) { setDuplicates([]); return; }
      const supabase = createClient();
      const kws = splitKws(primary);
      const { data } = await supabase.rpc('find_duplicates', {
        p_title: title.trim() || ' ',
        p_primary_keywords: kws.length ? kws : [''],
        p_exclude_id: topic?.id || null,
      });
      setDuplicates((data || []) as DuplicateMatch[]);
    }, 400);
    return () => clearTimeout(h);
  }, [title, primary, topic?.id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Not authenticated'); setSaving(false); return; }

    const payload: any = {
      user_id: user.id,
      project_id: projectId,
      title: title.trim(),
      brief: brief.trim(),
      primary_keywords: splitKws(primary),
      secondary_keywords: splitKws(secondary),
      status,
      writer_id: writerId || null,
      deadline: deadline || null,
      published_url: publishedUrl.trim() || null,
    };

    if (topic) {
      const { error } = await supabase.from('topics').update(payload).eq('id', topic.id);
      if (!error) await logAction(supabase, user.id, topic.id, 'Updated topic', diffSummary(topic, payload));
      if (error) setError(error.message);
    } else {
      const { data: created, error } = await supabase.from('topics').insert(payload).select().single();
      if (error) setError(error.message);
      if (created) await logAction(supabase, user.id, created.id, 'Created topic', created.title);
    }
    setSaving(false);
    if (!error) onSaved();
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 grid place-items-center p-4">
      <form onSubmit={save} className="bg-slate-900 border border-slate-700 rounded-xl p-5 w-full max-w-2xl max-h-[92vh] overflow-y-auto space-y-3">
        <div className="flex justify-between items-start">
          <h2 className="text-lg font-semibold">{topic ? 'Edit Topic' : 'New Topic'}</h2>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-white text-2xl leading-none">×</button>
        </div>

        <div>
          <label className="label">Title *</label>
          <input className="input" required value={title} onChange={e => setTitle(e.target.value)} />
        </div>

        {duplicates.length > 0 && (
          <div className="border border-amber-700/60 bg-amber-950/40 rounded-lg p-3">
            <div className="text-amber-300 text-sm font-semibold mb-1">⚠ {duplicates.length} potential duplicate(s) found</div>
            <ul className="space-y-1 text-xs">
              {duplicates.map(d => (
                <li key={d.id} className="flex justify-between gap-2">
                  <span className="truncate">{d.title}</span>
                  <span className="text-slate-400 shrink-0">{d.match_reason} ({Math.round(d.similarity * 100)}%)</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label className="label">Primary Keywords (separate with ;)</label>
          <input className="input" value={primary} onChange={e => setPrimary(e.target.value)} placeholder="e.g. keto diet; keto for beginners" />
        </div>
        <div>
          <label className="label">Secondary Keywords (separate with ;)</label>
          <input className="input" value={secondary} onChange={e => setSecondary(e.target.value)} placeholder="e.g. keto meals; keto breakfast" />
        </div>
        <div>
          <label className="label">Brief for Writer</label>
          <textarea className="input" rows={4} value={brief} onChange={e => setBrief(e.target.value)} />
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          <div>
            <label className="label">Status</label>
            <select className="input" value={status} onChange={e => setStatus(e.target.value as TopicStatus)}>
              {STATUS_VALUES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Writer</label>
            <select className="input" value={writerId} onChange={e => setWriterId(e.target.value)}>
              <option value="">— Unassigned —</option>
              {writers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Deadline</label>
            <input className="input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Published URL</label>
          <input className="input" value={publishedUrl} onChange={e => setPublishedUrl(e.target.value)} placeholder="https://…" />
        </div>

        {error && <div className="text-rose-400 text-sm">{error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}

function splitKws(s: string): string[] {
  return s.split(';').map(x => x.trim()).filter(Boolean);
}

async function logAction(supabase: any, userId: string, topicId: string, action: string, detail: string) {
  await supabase.from('activity_log').insert({ user_id: userId, topic_id: topicId, action, detail });
}

function diffSummary(prev: Topic, next: any): string {
  const parts: string[] = [];
  if (prev.title !== next.title) parts.push(`title: "${prev.title}" → "${next.title}"`);
  if (prev.status !== next.status) parts.push(`status: ${prev.status} → ${next.status}`);
  if (prev.writer_id !== next.writer_id) parts.push('writer changed');
  if ((prev.published_url || '') !== (next.published_url || '')) parts.push('published URL changed');
  return parts.join('; ') || 'Minor edit';
}
