import { Button } from './ui/button';

export function PractitionerField({ label, value, editable, onChange }: { label: string; value: string; editable: boolean; onChange: (name: 'Peggy' | 'Lucie' | 'Sophie') => void }) {
  return <div className="grid gap-2"><p className="text-sm font-semibold">{label}</p>{editable ? <div className="flex flex-wrap gap-2" aria-label={label}>{(['Peggy', 'Lucie', 'Sophie'] as const).map(name => <Button key={name} type="button" variant={value === name ? 'medical' : 'medicalOutline'} className="slot-practitioner" data-tone={name.toLowerCase()} aria-pressed={value === name} onClick={() => onChange(name)}>{name}</Button>)}</div> : <p className="text-sm">{value || 'Non renseignée'}</p>}</div>;
}