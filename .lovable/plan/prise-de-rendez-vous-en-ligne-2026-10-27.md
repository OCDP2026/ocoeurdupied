# Prise de rendez-vous en ligne

## Ce que verront les patients
- Nouvelle page « Prendre rendez-vous » (le bouton du menu y mène).
- Étape 1 : choix du soin (durée reprise des prestations) et lieu (cabinet ou domicile).
- Étape 2 : calendrier avec uniquement les créneaux libres, lundi–samedi selon les horaires du cabinet.
- Étape 3 : coordonnées obligatoires — nom, prénom, adresse, date de naissance, téléphone (+ e-mail facultatif) — et « Où avez-vous entendu parler de nous ? » (Réseaux sociaux, Recherche Google, Bouche-à-oreille, Médecin / soignant, Autre : précisez). Le bouton « Confirmer » reste bloqué tant qu'un champ obligatoire manque.
- Confirmation à l'écran.

## Ce que verra l'équipe
- Le rendez-vous s'inscrit automatiquement dans Google Agenda (donc visible dans TimeTree).
- Un e-mail récapitulatif arrive sur info.ocdp@gmail.com.
- Espace équipe protégé par mot de passe : liste des réservations et modification des horaires (jours, heures d'ouverture, jours fermés).

## À savoir
- Le site ne voit que Google Agenda. Les rendez-vous pris par téléphone doivent être notés dans Google Agenda (pas seulement TimeTree), sinon le créneau apparaîtra libre.
- Il faudra connecter le compte Google du cabinet (info.ocdp@gmail.com) une fois.

## Détails techniques
- Lovable Cloud : tables `bookings` (données patient, source, créneau) et `opening_hours`/`closures`, rôle admin pour l'équipe.
- Connecteur Google Calendar (compte du cabinet) : `freeBusy` pour calculer les créneaux, `events.insert` à la réservation, re-vérification du créneau côté serveur avant insertion.
- Connecteur Gmail pour la notification vers info.ocdp@gmail.com.
- Validation zod client + serveur ; fuseau Europe/Brussels.
