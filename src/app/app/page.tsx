import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import type { Topic, Writer, Project } from '@/lib/types';

function daysBetween(a: Date, b: Date) {
  return Math.floor((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

export default async function DashboardHome() {
  const supabase = createClient();
  const [{ data: topics }, { data: writers }, { data: projects }] = await Promise.all([
    supabase.from('topics').select('*'),
    supabase.from('writers').select('*'),
    supabase.from('projects').select('*'),
  ]);
  const t = (topics || []) as Topic[];
  const w = (writers || []) as Writer[];
  const p = (projects || []) as Project[];

  const now = new Date();
  const overdue = t.filter(x => x.deadline && new Date(x.deadline) < now && x.status !== 'Published');
  const stuckReview = t.filter(x => x.status === 'In Review' && x.updated_at && daysBetween(now, new Date(x.updated_at)) > 7);
  const longAssigned = t.filter(x => x.status === 'Assigned' && x.assigned_at && daysBetween(now, new Date(x.assigned_at)) > 14);

  const byStatus = (s: string) => t.filter(x => x.status === s).length;
  const projectName = (id: string) => p.find(x => x.id === id)?.name || '—';
  const writerName = (id: string | null) => id ? (w.find(x => x.id === id)?.name || '—') : '—';

  const writerStats = w.map(ww => {
    const mine = t.filter(x => x.writer_id === ww.id);
    return {
      writer: ww,
      active: mine.filter(x => x.status === 'Assigned' || x.status === 'In Review').length,
      assigned: mine.filter(x => x.status === 'Assigned').length,
      review: mine.filter(x => x.status === 'In Review').length,
      published: mine.filter(x => x.status === 'Published').length,
    };
  });

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-slate-400 text-sm">Overview of all your projects and topics</p>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Kpi label="Projects" value={p.length} />
        <Kpi label="Total Topics" value={t.length} />
        <Kpi label="Ideas" value={byStatus('Idea')} accent="text-fuchsia-300" />
        <Kpi label="In Progress" value={byStatus('Assigned') + byStatus('In Review')} accent="text-amber-300" />
        <Kpi label="Published" value={byStatus('Published')} accent="text-emerald-300" />
      </div>

      {/* Notifications */}
      <section className="panel">
        <h2 className="font-semibold mb-3">🔔 Notifications</h2>
        <div className="space-y-2">
          {overdue.length === 0 && stuckReview.length === 0 && longAssigned.length === 0 && (
            <div className="text-slate-400 text-sm">All clear. No urgent items.</div>
          )}
          {overdue.length > 0 && (
            <Alert tone="rose" title={`${overdue.length} topic(s) past deadline`}>
              {overdue.slice(0, 5).map(x => (
                <TopicInline key={x.id} topic={x} projectName={projectName(x.project_id)} extra={`Due ${x.deadline}`} />
              ))}
            </Alert>
          )}
          {stuckReview.length > 0 && (
            <Alert tone="amber" title={`${stuckReview.length} topic(s) stuck "In Review" > 7 days`}>
              {stuckReview.slice(0, 5).map(x => (
                <TopicInline key={x.id} topic={x} projectName={projectName(x.project_id)} extra={`Updated ${x.updated_at?.slice(0,10)}`} />
              ))}
            </Alert>
          )}
          {longAssigned.length > 0 && (
            <Alert tone="indigo" title={`${longAssigned.length} topic(s) assigned > 14 days`}>
              {longAssigned.slice(0, 5).map(x => (
                <TopicInline key={x.id} topic={x} projectName={projectName(x.project_id)} extra={`Writer ${writerName(x.writer_id)}`} />
              ))}
            </Alert>
          )}
        </div>
      </section>

      {/* Writer workload */}
      <section className="panel">
        <h2 className="font-semibold mb-3">✍️ Writer Workload</h2>
        {writerStats.length === 0 ? (
          <p className="text-slate-400 text-sm">
            No writers yet. <Link href="/app/writers" className="text-indigo-400 hover:underline">Add one</Link>.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {writerStats.map(ws => (
              <div key={ws.writer.id} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <div className="font-semibold">{ws.writer.name}</div>
                <div className="text-xs text-slate-500 mb-3">{ws.writer.email || '—'}</div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <WstatBox label="Active" value={ws.active} />
                  <WstatBox label="Assigned" value={ws.assigned} />
                  <WstatBox label="Review" value={ws.review} />
                  <WstatBox label="Published" value={ws.published} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Project quicklinks */}
      <section className="panel">
        <h2 className="font-semibold mb-3">📁 Your Projects</h2>
        {p.length === 0 ? (
          <p className="text-slate-400 text-sm">Create your first project from the sidebar.</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {p.map(pr => {
              const mine = t.filter(x => x.project_id === pr.id);
              return (
                <Link key={pr.id} href={`/app/projects/${pr.id}`}
                  className="bg-slate-900 border border-slate-800 rounded-lg p-4 hover:border-indigo-500 transition">
                  <div className="font-semibold mb-1">{pr.name}</div>
                  <div className="text-xs text-slate-500">
                    {mine.length} topics · {mine.filter(x => x.status === 'Published').length} published ·{' '}
                    {mine.filter(x => x.status === 'Idea').length} ideas
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="panel">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${accent || ''}`}>{value}</div>
    </div>
  );
}

function WstatBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-slate-950 rounded p-2">
      <div className="text-lg font-bold">{value}</div>
      <div className="text-[10px] text-slate-500 uppercase">{label}</div>
    </div>
  );
}

function Alert({ tone, title, children }: { tone: 'rose' | 'amber' | 'indigo'; title: string; children: React.ReactNode }) {
  const color = tone === 'rose' ? 'border-rose-700/50 bg-rose-950/30' : tone === 'amber' ? 'border-amber-700/50 bg-amber-950/30' : 'border-indigo-700/50 bg-indigo-950/30';
  const titleColor = tone === 'rose' ? 'text-rose-300' : tone === 'amber' ? 'text-amber-300' : 'text-indigo-300';
  return (
    <div className={`border rounded-lg p-3 ${color}`}>
      <div className={`font-semibold text-sm mb-2 ${titleColor}`}>{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function TopicInline({ topic, projectName, extra }: { topic: Topic; projectName: string; extra: string }) {
  return (
    <Link href={`/app/topics/${topic.id}`} className="flex items-center justify-between text-sm hover:bg-slate-900/50 rounded px-2 py-1">
      <span className="truncate">{topic.title} <span className="text-slate-500 text-xs">· {projectName}</span></span>
      <span className="text-xs text-slate-500">{extra}</span>
    </Link>
  );
}
