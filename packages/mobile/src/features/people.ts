import type { DirectoryEntry, OrgNode } from '@/types/employees';

/** The org chart as lookups: each person's node (with their direct reports) and who they report to. */
export function indexOrg(roots: OrgNode[] | undefined) {
  const node = new Map<string, OrgNode>();
  const managerOf = new Map<string, string>();
  // the API builds a tree from the roots down, so every node is reached once and there is no cycle to guard
  const walk = (n: OrgNode, parent?: string) => {
    node.set(n.id, n);
    if (parent) managerOf.set(n.id, parent);
    for (const c of n.children) walk(c, n.id);
  };
  for (const r of roots ?? []) walk(r);
  return { node, managerOf };
}

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * People whose name, code, role or department contain every word typed, in any order ("priya hr", "EMP01").
 * Runs on the phone: the directory comes down once, so typing never waits for the network.
 */
export function searchPeople(list: DirectoryEntry[], query: string, department: string | null): DirectoryEntry[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return list.filter((p) => {
    if (department && p.department !== department) return false;
    if (!words.length) return true;
    const hay = norm([p.fullName, p.employeeCode, p.designation, p.department].filter(Boolean).join(' '));
    return words.every((w) => hay.includes(w));
  });
}

/** Departments that have people, largest first, for the filter chips. */
export function departmentsOf(list: DirectoryEntry[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of list) if (p.department) counts.set(p.department, (counts.get(p.department) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** A phone number a dialler accepts: digits and a leading plus only. */
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
