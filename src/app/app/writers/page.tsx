'use client';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase-client';
import type { Writer } from '@/lib/types';

export default function WritersPage() {
  const [writers, setWriters] = useState<Writer[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.from('writers').select('*').order('name');
    setWriters((data || []) as Writer[]);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (editingId) {
      await supabase.from('writers').update({ name: name.trim(), email: email.trim() || null }).eq('id', editingId);
    } else {
      await supabase.from('writers').insert({ user_id: user.id, name: name.trim(), email: email.trim() || null });
    }
    setName(''); setEmail(''); setEditingId(null);
    refresh();
  }

  async function del(w: Writer) {
    if (!confirm(`Delete writer "${w.name}"? Topics assigned to them will be unassigned.`)) return;
    const supabase = createClient();
    await supabase.from('writers').delete().eq('id', w.id);
    refresh();
  }

  function edit(w: Writer) {
    setEditingId(w.id);
    setName(w.name);
    setEmail(w.email || '');
  }

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto space-y-5">
      <h1 className="text-2xl font-semibold">Writers</h1>

      <form onSubmit={save} className="panel flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="label">Name *</label>
          <input className="input" required value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="label">Email (optional)</label>
          <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <button className="btn-primary">{editingId ? 'Update' : 'Add Writer'}</button>
        {editingId && <button type="button" onClick={() => { setEditingId(null); setName(''); setEmail(''); }} className="btn">Cancel</button>}
      </form>

      <div className="panel">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-500 text-xs uppercase border-b border-slate-800">
              <th className="text-left py-2">Name</th>
              <th className="text-left py-2">Email</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {writers.map(w => (
              <tr key={w.id} className="border-b border-slate-800/60">
                <td className="py-3">{w.name}</td>
                <td className="py-3 text-slate-400">{w.email || '—'}</td>
                <td className="py-3 text-right">
                  <button onClick={() => edit(w)} className="text-slate-400 hover:text-white px-2">✎</button>
                  <button onClick={() => del(w)} className="text-slate-400 hover:text-rose-400 px-2">✕</button>
                </td>
              </tr>
            ))}
            {writers.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-slate-500">No writers yet. Add one above.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
