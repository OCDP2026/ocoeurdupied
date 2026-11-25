import * as React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  firstName?: string
  summary?: string
  location?: string
  manageUrl?: string
}

const Email = ({ firstName, summary, location, manageUrl }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>Votre rendez-vous chez Ô Cœur du Pied est confirmé</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Ô Cœur du Pied</Text>
        <Heading style={h1}>Votre rendez-vous est confirmé</Heading>
        <Text style={text}>{firstName ? `Bonjour ${firstName},` : 'Bonjour,'}</Text>
        <Text style={text}>
          Nous avons bien enregistré votre rendez-vous{summary ? ` : ${summary}` : ''}{location && !location.startsWith('Cabinet') ? `, qui vous rencontrera à l’adresse suivante : ${location}` : ''}.
        </Text>
        {location && location.startsWith('Cabinet') ? <Text style={text}>Lieu : {location}</Text> : null}
        {manageUrl ? (
          <>
            <Text style={text}>
              Pour modifier la date ou l’heure, ou pour annuler, utilisez ce lien personnel. Ne le
              partagez pas.
            </Text>
            <Button href={manageUrl} style={button}>
              Gérer &amp;/ou modifier mon RDV
            </Button>
            <Button href={`${manageUrl}&action=annuler`} style={cancelButton}>
              Annuler mon RDV
            </Button>
          </>
        ) : null}
        <Text style={text}>Besoin d’un ou plusieurs autres rendez-vous ?</Text>
        <Button style={button} href="https://ocoeurdupied.be/rendez-vous">Prendre un autre rdv</Button>
        <Hr style={hr} />
        <Text style={small}>
          Annulation gratuite jusqu’à 24 heures avant le rendez-vous. À moins de 24 heures, des
          frais de 25 € s’appliquent. Pour toute question : 0476 79 43 09.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Confirmation de votre rendez-vous — Ô Cœur du Pied',
  displayName: 'Confirmation de rendez-vous',
  previewData: {
    firstName: 'Marie',
    summary: 'lundi 9 novembre à 10:30 avec Lucie',
    location: 'Cabinet, Eeuwfeestlaan 6, 1860 Meise',
    manageUrl: 'https://ocoeurdupied.be/gerer-rendez-vous#cle=exemple',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const brand = { color: '#5f7a5a', fontSize: '14px', fontWeight: 700, letterSpacing: '0.04em' }
const h1 = { color: '#24332a', fontSize: '22px', margin: '12px 0 20px' }
const text = { color: '#3a4a40', fontSize: '15px', lineHeight: '1.6' }
const button = {
  backgroundColor: '#5f7a5a',
  color: '#ffffff',
  padding: '12px 20px',
  borderRadius: '8px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
  marginRight: '8px',
  marginBottom: '8px',
}
const cancelButton = {
  backgroundColor: '#b91c1c',
  color: '#ffffff',
  padding: '12px 20px',
  borderRadius: '8px',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
  marginBottom: '8px',
}
const hr = { borderColor: '#e4e8e2', margin: '28px 0 16px' }
const small = { color: '#6b766f', fontSize: '13px', lineHeight: '1.5' }
