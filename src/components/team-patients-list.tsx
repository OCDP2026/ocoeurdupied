import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function TeamPatientsWithoutBooking({ search }: { search: string }) {
  const { data = [] } = useQuery({ queryKey: ['team-patients'], queryFn: async () => {
    const { data, error } = await supabase.from('team_patients').select('id,last_name,first_name,practitioner,updated_at').order('updated_at', { ascending: false });
    if (error) throw error; return data;
  } });
  const rows = data.filter(p => `${p.last_name} ${p.first_name}`.toLowerCase().includes(search.toLowerCase()));
  if (!rows.length) return null;
  return <section className="grid gap-2" aria-label="Fiches patients sans rendez-vous"><h3 className="font-semibold">Fiches patients enregistrées</h3><ul className="grid gap-2">{rows.map(p => <li key={p.id} className="border-b border-border py-2">{p.last_name} {p.first_name}{p.practitioner ? ` · ${p.practitioner}` : ''} · {new Date(p.updated_at).toLocaleDateString('fr-BE')}</li>)}</ul></section>;
}
