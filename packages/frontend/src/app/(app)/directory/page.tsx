'use client';
import * as React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import { PageHeader } from '@/components/common/page-header';
import { QueryBoundary } from '@/components/common/states';
import { SearchInput } from '@/components/common/search-input';
import { UserAvatar } from '@/components/common/user-avatar';
import { useDirectory } from '@/hooks/employees/use-employees';
import { useDepartments } from '@/hooks/org/use-org';

export default function DirectoryPage() {
  const [search, setSearch] = React.useState('');
  const [initial, setInitial] = React.useState<string | undefined>();
  const [dept, setDept] = React.useState('');
  // header search links here with ?q=
  React.useEffect(() => { const q = new URLSearchParams(window.location.search).get('q'); if (q) { setSearch(q); setInitial(q); } }, []);
  const depts = useDepartments();
  const q = useDirectory(search || undefined, dept || undefined);
  return (
    <>
      <PageHeader title="Directory" description="Find colleagues, their teams and contact details." actions={<><SearchInput key={initial} defaultValue={initial} onSearch={setSearch} placeholder="Search name, ID or email" className="w-64" /><NativeSelect aria-label="Department" className="w-44" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">All departments</option>{depts.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</NativeSelect></>} />
      <QueryBoundary query={q} empty={{ when: (d) => d.length === 0, title: 'No colleagues found', description: 'Try a different search.' }}>
        {(rows) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map((p) => (
              // people cards: a tinted band behind a large avatar, then name, role and how to reach them
              <Card key={p.id} className="flex flex-col overflow-hidden p-0">
                <div className="h-12 bg-primary/10" aria-hidden />
                <div className="-mt-8 flex flex-1 flex-col items-center px-5 pb-5 text-center">
                  <UserAvatar name={p.fullName} className="h-16 w-16 border-4 border-card text-body" />
                  <p className="mt-2 max-w-full truncate text-body-strong">{p.fullName}</p>
                  <p className="max-w-full truncate text-caption text-secondary-foreground">{p.designation ?? '-'}</p>
                  <p className="mt-2 rounded-full bg-muted px-3 py-0.5 text-fine text-secondary-foreground">{p.department ?? '-'} · {p.employeeCode}</p>
                  <ul className="mt-4 w-full space-y-1 text-left text-fine text-muted-foreground">
                    <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0" /><a href={`mailto:${p.email}`} className="-my-3.5 truncate py-3.5 hover:text-foreground hover:underline">{p.email}</a></li>
                    {p.phone && <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0" />{p.phone}</li>}
                    {p.workLocation && <li className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 shrink-0" />{p.workLocation}</li>}
                    {p.manager && <li>Reports to {p.manager}</li>}
                  </ul>
                </div>
              </Card>
            ))}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
