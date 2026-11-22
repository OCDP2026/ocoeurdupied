import { Link } from '@tanstack/react-router';
import { MapPin, Phone, UserRound } from 'lucide-react';
import { Button } from './ui/button';
import { navigationLinks } from '@/lib/navigation-links';

export function PatientQuickActions({ phone, address, bookingId, onIdentity }: { phone: string; address: string; bookingId?: string; onIdentity?: () => void }) {
  const links = navigationLinks(address);
  return <div className="patient-quick-actions">
    {phone ? <Button variant="medicalOutline" className="action-phone" asChild><a href={`tel:${phone.replace(/[^+\d]/g, '')}`}><Phone />Téléphoner</a></Button> : <Button variant="medicalOutline" className="action-phone" disabled><Phone />Téléphone non renseigné</Button>}
    {address && <><Button variant="medicalOutline" className="action-maps" asChild><a href={links.googleMaps} target="_blank" rel="noopener noreferrer"><MapPin />Google Maps</a></Button><Button variant="medicalOutline" className="action-waze" asChild><a href={links.waze} target="_blank" rel="noopener noreferrer"><MapPin />Waze</a></Button></>}
    {bookingId ? <Button variant="medicalOutline" className="action-identity" asChild><Link to="/anamnese/$bookingId" params={{ bookingId }}><UserRound />1 Identité</Link></Button> : onIdentity && <Button variant="medicalOutline" className="action-identity" onClick={onIdentity}><UserRound />1 Identité</Button>}
  </div>;
}