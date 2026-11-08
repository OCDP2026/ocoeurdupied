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
    <Preview>Rappel : votre rendez-vous de demain chez Ô Cœur du Pied</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Ô Cœur du Pied</Text>
        <Heading style={h1}>Rappel de votre rendez-vous de demain</Heading>
        <Text style={text}>{firstName ? `Bonjour ${firstName},` : 'Bonjour,'}</Text>
        <Text style={text}>Nous vous attendons demain{summary ? ` : ${summary}` : ''}.</Text>
        {location ? <Text style={text}>Lieu : {location}</Text> : null}
        <Text style={text}>
          Pour modifier ou annuler, utilisez le lien personnel reçu dans votre e-mail de
          confirmation.
        </Text>
        {manageUrl ? (
          <Button href={manageUrl} style={button}>
            Retrouver mon rendez-vous
          </Button>
        ) : null}
        <Hr style={hr} />
        <Text style={small}>
          Le rendez-vous a lieu dans moins de 24 heures : une annulation entraîne des frais de
          25 €, sauf justificatif médical. Pour toute question : 0476 79 43 09.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Rappel : votre rendez-vous de demain — Ô Cœur du Pied',
  displayName: 'Rappel la veille du rendez-vous',
  previewData: {
    firstName: 'Marie',
    summary: 'mardi 10 novembre à 10:30 avec Lucie',
    location: 'Cabinet, Eeuwfeestlaan 6, 1860 Meise',
    manageUrl: 'https://ocoeurdupied.be/gerer-rendez-vous',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const brand = { color: '#5f7a5a', fontSize: '14px', fontWeight: 700, letterSpacing: '0.04em' }
const h1 = { color: '#2f3a2c', fontSize: '22px', margin: '12px 0 18px' }
const text = { color: '#3f4a3c', fontSize: '15px', lineHeight: '1.6' }
const button = {
  backgroundColor: '#5f7a5a',
  color: '#ffffff',
  borderRadius: '8px',
  padding: '12px 20px',
  fontSize: '15px',
  textDecoration: 'none',
}
const hr = { borderColor: '#e6e2d8', margin: '24px 0' }
const small = { color: '#6b7466', fontSize: '13px', lineHeight: '1.5' }
