import { Body, Container, Head, Heading, Html, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
const Email = ({ token = '' }: { token?: string }) => <Html lang="fr"><Head /><Body><Container>
  <Heading>Confirmez votre demande — Ô Cœur du Pied</Heading>
  <Text>Pour recevoir vos rendez-vous, copiez ce code dans la page « Mes rendez-vous » où vous avez fait la demande :</Text>
  <Text>{token}</Text>
  <Text>Ce code expire dans quinze minutes et ne peut servir qu’une fois. Si vous n’avez rien demandé, ignorez ce message.</Text>
</Container></Body></Html>;
export const template = { component: Email, subject: 'Confirmez votre demande — Ô Cœur du Pied', displayName: 'Vérification e-mail des rendez-vous', previewData: { token: 'Code reçu par e-mail' } } satisfies TemplateEntry;