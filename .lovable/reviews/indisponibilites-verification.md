# Vérification des indisponibilités

Règle : une indisponibilité enregistrée doit être visible, modifiable par son auteur autorisé et sans doublon, avec des horaires cohérents entre l’application et Google.

| Parcours lu | Résultat |
| --- | --- |
| Agenda Admin et praticiennes, Jour/Semaine/Mois, PC/GSM (`team-workspace`, `patient-calendar`) | Même affichage partagé ; journées entières visibles. |
| Mes disponibilités, Horaires praticiennes, Demi-journées (`team-availability`) | Création, modification, retrait et renvoi Google partagés ; retrait échoué désormais réessayable depuis les plages retirées. |
| Plages hebdomadaires (`availability-calendar`, `team-calendar.functions`) | Omission corrigée : occurrences projetées sur chaque date de la période ; récurrence Google transmise. |
| Changement journée entière / heures exactes (`google-calendar.server`) | Champs Google devenus incompatibles explicitement effacés ; récurrence effacée en devenant une plage datée. |
| Google déjà existant (`google-unavailability-editor`, `updateCalendarUnavailability`) | Contrôle des dates précédentes, copies identiques modifiées ensemble, notes préservées ; aucun changement de droits. |
| Sources Google/iCal (`readCalendarSources`, `external-calendar-policy`) | Copies regroupées ; seules les indisponibilités générées par l’application sont admises en plus des rendez-vous autorisés dans l’agenda personnel Sophie. |
| Réservations publiques (`getSlots`, `createBooking`) | Utilisent `freeSlots`, puis contrôle transactionnel avant écriture Google. |
| Réservations équipe et alternatives (`saveTeamAppointment`) | Même `freeSlots` ; exception Admin existante inchangée. |
| Reports patients (`getManagedSlots`, `changeManagedBooking`) | Même `freeSlots`, token validé et réservation verrouillée. |
| Recherche par commune / dates annuelles | Passe par les fonctions de disponibilités partagées ; aucune règle parallèle ajoutée. |
| Calcul des créneaux (`availabilitySlots`, `freeSlots`) | Plages datées et hebdomadaires soustraites, zones limitées conservées, Google illisible interdit la réservation. |
| Fonctions en base : `check_booking_availability`, `protect_availability_change`, `enforce_home_priority`, `audit_availability_change` | Définitions actuelles lues : blocage par dates/heures/zones, verrou commun, rendez-vous protégés et audit ; inchangées. |
| Import automatique Doctoranytime (`doctoranytime-sync`, `syncDoctoranytimeEmails`) | Crée les fiches depuis Gmail, ne modifie aucune indisponibilité ni réservation. |
| Rappels automatiques (`booking-reminders`) | Lit les rendez-vous confirmés ; ne modifie pas les indisponibilités. |

Les dossiers, paiements, rendez-vous établis et réglages externes Doctoranytime/Cronofy restent inchangés. La création future de copies par ces services ne peut pas être exclue sans modifier leurs réglages ; elles restent regroupées dans l’application.

La vérification réelle précédente couvre la plage Peggy du 26 novembre, son renvoi Google et l’ouverture PC/GSM via le compte administratrice en vue Peggy. Cette vérification étendue ouvre les vues Peggy/Lucie Jour/Semaine/Mois et relit le 26, 00:00–23:59, sans écriture. Les trois plages visibles cette semaine correspondent à mardi après-midi, jeudi après-midi et jeudi journée entière : elles sont distinctes et ne doivent pas être effacées comme doublons. Les modifications des plages hebdomadaires et retraits sont testées sans changer de planning réel ; 41 tests réussissent. Une lecture partielle est signalée pendant l’essai (requêtes interrompues dans les journaux) : la réception de toutes les sources n’est pas confirmée. La nouvelle interface doit encore être publiée. L’alerte Historique est expliquée uniquement, sans correction hors demande.