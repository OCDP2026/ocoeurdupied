export const clinicalPractitioners = ['Sophie', 'Peggy', 'Lucie'] as const;
export function practitionerOptions<T extends { display_name: string; user_id: string | null }>(members: T[]) {
  return clinicalPractitioners.map(name => {
    const matches = members.filter(m => m.display_name === name);
    return { name, member: matches.find(m => m.user_id) ?? matches[0] };
  });
}