import * as React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  firstName?: string
  kind?: 'modification' | 'annulation'
  summary?: string
  details?: string
  manageUrl?: string
}

const Email = ({ firstName, kind, summary, details, manageUrl }: Props) => {
  const cancelled = kind === 'annulation'
  return (
    <Html lang="fr" dir="ltr">
      <Head />
      <Preview>{cancelled ? 'Votre rendez-vous est annulé' : 'Votre rendez-vous a été modifié'}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Ô Cœur du Pied</Text>
          <Heading style={h1}>
            {cancelled ? 'Votre rendez-vous est annulé' : 'Votre rendez-vous a été modifié'}
          </Heading>
          <Text style={text}>{firstName ? `Bonjour ${firstName},` : 'Bonjour,'}</Text>
          <Text style={text}>
            {cancelled
              ? `Nous confirmons l’annulation de votre rendez-vous${summary ? ` du ${summary}` : ''}.`
              : `Votre rendez-vous a bien été déplacé${summary ? ` au ${summary}` : ''}.`}
          </Text>
          {details ? <Text style={text}>{details}</Text> : null}
          {!cancelled && manageUrl ? (
            <>
              <Text style={text}>
                Pour modifier à nouveau ou annuler, cliquez ici (lien personnel, ne le partagez pas) :
              </Text>
              <Button href={manageUrl} style={button}>
                Gérer &amp;/ou modifier mon RDV
              </Button>
              <Button href={`${manageUrl}&action=annuler`} style={cancelButton}>
                Annuler mon RDV
              </Button>
              <Text style={small}>
                Si le bouton ne fonctionne pas : <a href={manageUrl}>{manageUrl}</a>
              </Text>
            </>
          ) : null}
          <Hr style={hr} />
          <Text style={small}>Pour toute question : 0476 79 43 09.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    d['kind'] === 'annulation'
      ? 'Annulation de votre rendez-vous — Ô Cœur du Pied'
      : 'Modification de votre rendez-vous — Ô Cœur du Pied',
  displayName: 'Modification ou annulation de rendez-vous',
  previewData: { firstName: 'Marie', kind: 'modification', summary: 'mardi 10 novembre à 10:30 avec Lucie' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Manrope, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const brand = { color: '#5f7a5a', fontSize: '14px', fontWeight: 700, letterSpacing: '0.04em' }
const h1 = { color: '#2f3a2c', fontSize: '22px', margin: '12px 0 18px' }
const text = { color: '#3f4a3c', fontSize: '15px', lineHeight: '1.6' }
const hr = { borderColor: '#e6e2d8', margin: '24px 0' }
const small = { color: '#6b7466', fontSize: '13px', lineHeight: '1.5' }

const button = { backgroundColor: '#5f7a5a', color: '#ffffff', padding: '12px 20px', borderRadius: '8px', textDecoration: 'none', display: 'inline-block', fontWeight: 600, marginRight: '8px', marginBottom: '8px' }
const cancelButton = { backgroundColor: '#b91c1c', color: '#ffffff', padding: '12px 20px', borderRadius: '8px', textDecoration: 'none', display: 'inline-block', fontWeight: 600, marginBottom: '8px' }
