import {Body,Button,Container,Head,Heading,Html,Preview,Text} from '@react-email/components';
import type {TemplateEntry} from './registry';
function Email({
  notice = 'Un changement a été enregistré dans l’agenda.',
  details,
  driveFolderUrl,
}: {
  notice?: string;
  details?: string;
  driveFolderUrl?: string;
}) {
  return (
    <Html lang="fr">
      <Head />
      <Preview>Changement dans votre agenda</Preview>
      <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif' }}>
        <Container style={{ padding: '28px 24px', maxWidth: '560px' }}>
          <Heading>Ô Cœur du Pied · Agenda</Heading>
          <Text>{notice}</Text>
          {details ? <Text style={{ whiteSpace: 'pre-line' }}>{details}</Text> : null}
          <Button href="https://ocoeurdupied.be/admin" style={{ backgroundColor: '#5f7a5a', color: '#ffffff', padding: '12px 20px', borderRadius: '8px', marginRight: '8px' }}>
            Ouvrir l’espace équipe
          </Button>
          {driveFolderUrl ? (
            <Button href={driveFolderUrl} style={{ backgroundColor: '#2563eb', color: '#ffffff', padding: '12px 20px', borderRadius: '8px' }}>
              Ouvrir le dossier patient (Drive)
            </Button>
          ) : null}
        </Container>
      </Body>
    </Html>
  );
}
export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    typeof d?.['subject'] === 'string' && d['subject'].trim()
      ? d['subject']
      : d?.['lastMinute']
        ? '⚠️ Rendez-vous de dernière minute — Ô Cœur du Pied'
        : 'Changement dans l’agenda — Ô Cœur du Pied',
  displayName: 'Alerte agenda',
} satisfies TemplateEntry;