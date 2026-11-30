import { Link } from '@tanstack/react-router';
import { Phone, UserRound } from 'lucide-react';
import { Button } from './ui/button';

export function PatientQuickActions({ phone, address, bookingId, onIdentity }: { phone: string; address: string; bookingId?: string; onIdentity?: () => void }) {
  void address;
  return <div className="patient-quick-actions">
    {phone ? <Button variant="medicalOutline" className="action-phone" asChild><a href={`tel:${phone.replace(/[^+\d]/g, '')}`}><Phone />Téléphoner</a></Button> : <Button variant="medicalOutline" className="action-phone" disabled><Phone />Téléphone non renseigné</Button>}
    {bookingId ? <Button variant="medicalOutline" className="action-identity" asChild><Link to="/anamnese/$bookingId" params={{ bookingId }}><UserRound />1 Identité</Link></Button> : onIdentity && <Button variant="medicalOutline" className="action-identity" onClick={onIdentity}><UserRound />1 Identité</Button>}
  </div>;
}