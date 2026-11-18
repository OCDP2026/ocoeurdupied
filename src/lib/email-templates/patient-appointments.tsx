import * as React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
interface Item { when: string; practitioner: string; address: string }
const Email = ({ items = [] }: { items?: Item[] }) => (
  <Html lang="fr"><Head /><Preview>Vos prochains rendez-vous chez Ô Cœur du Pied</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif', color: '#2f3a2e' }}>
      <Container style={{ padding: '28px 24px', maxWidth: '560px' }}>
        <Heading style={{ fontSize: '22px' }}>Vos rendez-vous</Heading>
        {items.length === 0 ? <Text>Nous n’avons trouvé aucun rendez-vous à venir lié à cette adresse e-mail. Pour toute question : 0476 79 43 09.</Text> :
          items.map((i, n) => <React.Fragment key={n}><Text style={{ margin: '12px 0 2px', fontWeight: 700 }}>{i.when}</Text><Text style={{ margin: 0 }}>Praticienne : {i.practitioner}</Text><Text style={{ margin: '0 0 12px' }}>Adresse : {i.address}</Text><Hr /></React.Fragment>)}
        <Text style={{ fontSize: '13px', color: '#6b7468' }}>Pour modifier ou annuler, utilisez le lien reçu dans votre e-mail de confirmation, ou appelez le 0476 79 43 09.</Text>
      </Container>
    </Body>
  </Html>
)
export const template = { component: Email, subject: 'Vos rendez-vous — Ô Cœur du Pied', displayName: 'Mes rendez-vous (patient)', previewData: { items: [{ when: 'mardi 24 novembre 2026 à 16:00', practitioner: 'Lucie', address: 'À domicile, Avenue des Archères 14, 1180 Uccle' }] } } satisfies TemplateEntry
