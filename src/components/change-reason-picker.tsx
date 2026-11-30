import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { OTHER_REASON, composeReason } from '@/lib/change-reasons';

export function ChangeReasonPicker({ label, reasons, onChange }: { label: string; reasons: readonly string[]; onChange: (reason: string) => void }) {
  const [choice, setChoice] = useState('');
  const [details, setDetails] = useState('');
  const pick = (c: string) => { setChoice(c); onChange(composeReason(c, details)); };
  return <fieldset className="grid gap-2"><legend className="font-semibold">{label}</legend>
    <div className="flex flex-wrap gap-2">{[...reasons, OTHER_REASON].map(r => <Button key={r} type="button" className="change-reason-choice" variant={choice === r ? 'medical' : 'medicalOutline'} aria-pressed={choice === r} onClick={() => pick(r)}>{r}</Button>)}</div>
    {choice === OTHER_REASON && <label className="grid gap-1">Précisez<textarea className="input" autoFocus maxLength={480} value={details} onChange={e => { setDetails(e.target.value); onChange(composeReason(OTHER_REASON, e.target.value)); }} /></label>}
  </fieldset>;
}
