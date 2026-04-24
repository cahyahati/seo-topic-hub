'use client';
import { use, useCallback, useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';
import TopicTable from '@/components/TopicTable';
import type { Project, Topic, Writer } from '@/lib/types';

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<Project | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [writers, setWriters] = useState<Writer[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFoundState, setNotFoundState] = useState(false);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [{ data: p }, { data: t }, { data: w }] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).maybeSingle(),
      supabase.from('topics').select('*').eq('project_id', id).order('created_at', { ascending: false }),
      supabase.from('writers').select('*').order('name'),
    ]);
    if (!p) { setNotFoundState(true); return; }
    setProject(p as Project);
    setTopics((t || []) as Topic[]);
    setWriters((w || []) as Writer[]);
    setLoading(false);
  }, [id]);

  useEffect(() => { refresh(); }, [refresh]);

  if (notFoundState) notFound();
  if (loading || !project) return <div className="p-8 text-slate-400">Loading…</div>;

  return (
    <TopicTable
      projectId={project.id}
      projectName={project.name}
      topics={topics}
      writers={writers}
      onRefresh={refresh}
    />
  );
}
