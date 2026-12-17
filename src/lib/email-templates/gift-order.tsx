import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';

type Order = { offer?: string; price?: number; buyer?: string; email?: string; phone?: string; beneficiary?: string; reference?: string };
const box = { backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif' };

function Notice({ offer, price, buyer, email, phone, beneficiary, reference }: Order) {
  return (
    <Html lang="fr"><Head /><Preview>Nouvelle commande de bon : {offer ?? ''}</Preview>
      <Body style={box}><Container style={{ padding: '28px 24px', maxWidth: '560px' }}>
        <Heading>Nouvelle commande (site)</Heading>
        <Text style={{ whiteSpace: 'pre-line' }}>{`Référence : ${reference ?? ''}
Formule : ${offer ?? ''} – ${price ?? ''} €
Client : ${buyer ?? ''}
E-mail : ${email ?? ''}
Téléphone : ${phone ?? ''}
Bénéficiaire : ${beneficiary || 'le client lui-même'}`}</Text>
        <Text>À faire : envoyer les coordonnées de paiement (virement sur le compte ÔCDP ou Payconiq), puis inscrire le bon dans le registre dès le paiement reçu. Répondre à cet e-mail écrit directement au client.</Text>
      </Container></Body></Html>
  );
}

function Confirmation({ offer, price, buyer, beneficiary, reference }: Order) {
  return (
    <Html lang="fr"><Head /><Preview>Merci pour votre commande chez Ô Cœur du Pied</Preview>
      <Body style={box}><Container style={{ padding: '28px 24px', maxWidth: '560px' }}>
        <Heading>Merci pour votre commande</Heading>
        <Text>Bonjour {buyer ?? ''},</Text>
        <Text>Nous avons bien reçu votre commande : <strong>{offer ?? ''} – {price ?? ''} €</strong>{beneficiary ? ` (pour ${beneficiary})` : ''}. Référence : {reference ?? ''}.</Text>
        <Text>Vous recevez très prochainement, par e-mail, les informations de paiement (virement ou Payconiq). Dès réception du paiement, nous vous envoyons votre bon en PDF. Pour une carnet de 3 ou 5 soins, nous vous appelons pour planifier ensemble vos séances.</Text>
        <Text>Une question ? Appelez le 0476 79 43 09 du lundi au samedi de 9 h à 18 h.</Text>
        <Text>Ô Cœur du Pied · Pédicure médicale spécialisée · Eeuwfeestlaan 6, 1860 Meise</Text>
      </Container></Body></Html>
  );
}

export const noticeTemplate = {
  component: Notice,
  subject: (d: Record<string, any>) => `🎁 Commande bon/carnet : ${d?.['offer'] ?? ''} – ${d?.['buyer'] ?? ''}`,
  displayName: 'Commande de bon (équipe)',
  to: 'info.ocdp@gmail.com',
} satisfies TemplateEntry;

export const confirmationTemplate = {
  component: Confirmation,
  subject: 'Votre commande de bon – Ô Cœur du Pied',
  displayName: 'Commande de bon (client)',
} satisfies TemplateEntry;
