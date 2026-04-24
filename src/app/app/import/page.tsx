'use client';
import { useCallback, useEffect, useState } from 'react';
import Papa from 'papaparse';
import { createClient } from '@/lib/supabase-client';
import type { Project } from '@/lib/types';

type ParsedRow = {
  title: string;
  brief: string;
  primary: string[];
  secondary: string[];
  duplicates?: { title: string; reason: string }[];
  imported?: boolean;
  error?: string;
};

export default function ImportPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.from('projects').select('*').order('name');
    setProjects((data || []) as Project[]);
    if (data && data.length > 0 && !projectId) setProjectId(data[0].id);
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  function handleFile(file: File) {
    setDone(false);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const parsed: ParsedRow[] = (results.data as any[]).map(r => {
          const title = (r['Judul'] || r['Title'] || r['title'] || '').trim();
          const brief = (r['Brief'] || r['brief'] || '').trim();
          const primary = splitKw(r['Primary Keywords'] || r['primary_keywords'] || r['Primary Keyword'] || '');
          const secondary = splitKw(r['Secondary Keywords'] || r['secondary_keywords'] || r['Secondary Keyword'] || '');
          return { title, brief, primary, secondary };
        }).filter(x => x.title);

        // Check duplicates for each row (cross-project)
        const supabase = createClient();
        for (const row of parsed) {
          const { data } = await supabase.rpc('find_duplicates', {
            p_title: row.title,
            p_primary_keywords: row.primary.length ? row.primary : [''],
            p_exclude_id: null,
          });
          if (data && data.length > 0) {
            row.duplicates = (data as any[]).map(d => ({ title: d.title, reason: d.match_reason }));
          }
        }
        setRows(parsed);
      },
    });
  }

  async function importAll() {
    if (!projectId) return;
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(false); return; }

    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      const r = updated[i];
      if (r.imported) continue;
      const { data: created, error } = await supabase.from('topics').insert({
        user_id: user.id,
        project_id: projectId,
        title: r.title,
        brief: r.brief,
        primary_keywords: r.primary,
        secondary_keywords: r.secondary,
        status: 'Idea',
      }).select().single();
      if (error) { updated[i] = { ...r, error: error.message }; continue; }
      await supabase.from('activity_log').insert({
        user_id: user.id,
        topic_id: created.id,
        action: 'Imported from CSV',
        detail: r.duplicates?.length ? `Potential duplicate flagged (${r.duplicates.length})` : null,
      });
      updated[i] = { ...r, imported: true };
      setRows([...updated]);
    }
    setBusy(false);
    setDone(true);
  }

  const flaggedCount = rows.filter(r => r.duplicates && r.duplicates.length).length;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Import CSV</h1>
        <p className="text-slate-400 text-sm">Upload a CSV with columns: <code className="bg-slate-800 px-1 rounded">Judul, Brief, Primary Keywords, Secondary Keywords</code> (separate multiple keywords with <code className="bg-slate-800 px-1 rounded">;</code>)</p>
      </div>

      <div className="panel space-y-3">
        <div>
          <label className="label">Import into project</label>
          <select className="input max-w-sm" value={projectId} onChange={e => setProjectId(e.target.value)}>
            <option value="">— Pick a project —</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">CSV file</label>
          <input type="file" accept=".csv" className="input" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
        </div>
      </div>

      {rows.length > 0 && (
        <div className="panel space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <strong>{rows.length}</strong> rows parsed ·{' '}
              {flaggedCount > 0 ? <span className="text-amber-300">{flaggedCount} flagged as potential duplicates</span> : <span className="text-emerald-300">No duplicates found</span>}
            </div>
            <button onClick={importAll} disabled={busy || !projectId || done} className="btn-primary">
              {busy ? 'Importing…' : done ? 'Done ✓' : `Import ${rows.length} Topics`}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-500 text-xs uppercase border-b border-slate-800">
                  <th className="text-left py-2 px-2">Title</th>
                  <th className="text-left py-2 px-2">Primary KW</th>
                  <th className="text-left py-2 px-2">Secondary KW</th>
                  <th className="text-left py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-slate-800/60 align-top">
                    <td className="py-2 px-2">
                      <div className="font-medium">{r.title}</div>
                      {r.duplicates && r.duplicates.length > 0 && (
                        <div className="mt-1 text-xs text-amber-300">
                          ⚠ Similar to: {r.duplicates.slice(0, 2).map(d => d.title).join('; ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 text-xs">{r.primary.join(', ')}</td>
                    <td className="py-2 px-2 text-xs text-slate-400">{r.secondary.join(', ')}</td>
                    <td className="py-2 px-2 text-xs">
                      {r.imported ? <span className="text-emerald-400">Imported ✓</span> :
                        r.error ? <span className="text-rose-400">Error: {r.error}</span> :
                          r.duplicates?.length ? <span className="text-amber-300">Will import with warning</span> : <span className="text-slate-500">Ready</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="panel text-sm text-slate-400">
        <h3 className="font-semibold text-slate-300 mb-2">Example CSV</h3>
        <pre className="bg-slate-950 p-3 rounded text-xs overflow-x-auto">{`Judul,Brief,Primary Keywords,Secondary Keywords
How to start a podcast,"Target beginners, 1200 words, include gear list","how to start a podcast; start podcast 2026","podcast equipment; podcast software"
Best running shoes,"Affiliate angle, include top 10","best running shoes","running shoes 2026; marathon shoes"`}</pre>
      </div>
    </div>
  );
}

function splitKw(s: string): string[] {
  return String(s || '').split(/[;|\n]/).map(x => x.trim()).filter(Boolean);
}
