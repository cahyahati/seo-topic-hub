import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { createClient } from '@/lib/supabase-server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .order('name', { ascending: true });

  return (
    <div className="flex min-h-screen">
      <Sidebar projects={projects || []} email={user.email || ''} />
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
