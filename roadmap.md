## Demande du 5 décembre à 14 h 36 — rendez-vous Peytier/Sonia Josse, photos et généralisation TimeTree
- [x] Enregistrer les deux rendez-vous TimeTree confirmés chez Lucie au cabinet : Dirk Peytier (né le 08/11/1973) le 14/12/2026 à 16 h 00 et Sonia Josse (née le 03/07/1971) le 09/01/2027 à 13 h 00, avec historique horodaté et reprise automatique des coordonnées protégées de Sonia (`sonia@peytier.be`, `0475370751`) sans doublon.
- [x] Généraliser l’import TimeTree : reprise automatique des coordonnées protégées d’un patient déjà connu (migration `0068`), conservation de la date/heure réelle des photos locales (repli sur la date du fichier), choix étape Avant/Après, pied gauche/droit et rendez-vous cible, et historique incluant les anciens imports sans date de naissance.
- [x] Fiabiliser l’espace Photo et l’anamnèse IA pour tous les patients : espace Photo + bouton « Pré-remplir l’anamnèse via IA » et galerie visibles dans chaque fiche d’anamnèse et dans la fenêtre Photo, accord photo prérempli à la coche, conservation de l’heure réelle de prise de vue, conversion auto des formats pour l’IA, reprise automatique en cas de conflit de version, alerte avant fermeture si photos non enregistrées, et sauvegarde non bloquée par Drive.
- [ ] Photos de Sonia Josse du 05/12/2026 à 13 h 04 : TimeTree ne permettant aucune récupération automatique externe des photos, la cliente doit enregistrer les 2 photos depuis TimeTree puis les ajouter sur la visite de Sonia du 05/12/2026 (via Photo ou l’import TimeTree Admin).

## Demande du 5 décembre à 14 h 24 — dossier de Sonia Josse
- [x] Retrouver et restaurer l’e-mail, l’adresse postale et le téléphone sur la fiche principale de Sonia Josse.
- [x] Rechercher les photos prises entre 13 h et 14 h : aucune photo ni analyse IA enregistrée dans les sept versions du dossier ou les fichiers privés.
- [x] Vérifier les rendez-vous Peytier du 14/12/2026 et Josse des 07 ou 09/01/2027 : aucune création enregistrée retrouvée ; informations exactes nécessaires pour les recréer.
- [x] Synchroniser les coordonnées non vides du dossier clinique vers le rendez-vous, sans remplacer l’adresse du cabinet ; trois tests réussis et compilation vérifiée.

## Demande du 5 décembre — disponibilités, agenda, photos et fiches patients
- [x] Disponibilités : sélecteur jour/date compact et cliquable, secteurs repliables, couleurs Cabinet/Tournée/OFF uniquement dans cet onglet, vues Jour/Semaine/Mois et OFF seuls.
- [x] Modification de plage : Cabinet et/ou Tournée à domicile, retrait de Flexible et du second choix de type, créneau/indisponibilité compact, grille planning équipe appliquée aux plages existantes sans remplacer leurs horaires réels.
- [x] Agenda : code postal/zone devant chaque patient quelle que soit la source, provenance fidèle notamment Doctoranytime.
- [x] Photos : suppression temporaire des angles obligatoires, petites commandes sans textes superflus, date/heure automatiques, deux pieds côte à côte, six photos par pied avant/après, IA et dictée conservées.
- [x] Patients : liaison Doctoranytime sans adresse bloquante, badge « Fiche à compléter » cliquable, historique horodaté complet sur chaque fiche sans inventer les heures externes inconnues.
- [x] Vérifier tests ciblés, parcours connectés et affichages téléphone/ordinateur ; couleurs de l’agenda général inchangées, aucune donnée réelle enregistrée pendant les contrôles.

## Demande du 4 décembre (12 h 30) — exclusion Off, filtre Test et latence
- [x] Exclusion stricte des jours Off, Indisponibilité/Indisponible, Réunion, congés, repères internes et jours fériés de la liste, des totaux, des récapitulatifs, des relevés mensuels, de l'import et des exports de « Ma compta ».
- [x] Vérification et renforcement du filtre `nonPatientReason()` et `isAccountingExcludedMarker()` : les vrais patients dont le nom, prénom ou commentaire commence par « test » (Testa, Testelmans, Testaert, commentaires cliniques) ne sont jamais exclus.
- [x] Réduction de la latence : suppression de la rafale d'appels d'historique sur l'Agenda (lazy mount), mise en cache et parallélisation des chargements Ma compta / Agenda / Google, découplage de Google Agenda dans Ma compta, index SQL sur `bookings` et `booking_history`, mémoïsation et simplification des cartes Ma compta.
- Vérifié : 142 tests ciblés réussis, aperçu connecté PC et mobile vérifié sans aucun « Off / Indisponible / Réunion » sur juillet, novembre et décembre 2026, EL AISSATI Adil présent sur juillet 2026, 0 requête `booking_history` parasite à l'ouverture de l'Agenda, 0 erreur console. Non publié.

## Demande du 4 décembre — ligne Ma compta, doublons et provenance
- [x] Import CSV/Excel placé avant les synthèses ; cinq montants sur une ligne avec défilement horizontal sur téléphone.
- [x] Regroupement visuel des rendez-vous et résultats patients malgré inversion, accents et doubles formats ; conservation des coordonnées et vraie naissance.
- [x] Prévention des doublons à la création et à l’import ; téléphone, e-mail, adresse et commentaires complétés sur l’entrée existante.
- [x] Pastilles D/S/I sur l’agenda et les fiches ; provenance enregistrée pour les nouvelles réservations et encodages.
- Vérifié : 98 tests ciblés, contrôle de cohérence, affichage connecté PC/GSM, pastilles sur une journée et une fiche. Deux imports fictifs inversés/décalés ont produit une seule entrée complète dans une opération entièrement annulée ; aucune donnée de test conservée. Non publié.

## Demande du 30 novembre — Ma compta et synchronisation
- [x] Menu ⋮ de Ma compta : date/heure, annulation et adresse.
- [x] Correction de la modification depuis Patient, suggestions d’adresse et confirmation détaillée.
- [x] Réattribution Admin Peggy → Sophie/Lucie, historique et agendas Google cohérents.
- [x] Essais ZZZ Aaa, vérifications et retrait des rendez-vous fictifs.
- Vérifié : date/heure depuis Patient, adresse et annulation depuis Ma compta, transferts Peggy → Sophie → Peggy → Lucie, couleurs Google 7 et 3, préremplissage et suggestions réelles, affichage compta mobile. Dossier fictif retiré avec archive Drive et toutes les copies Google d’essai supprimées.
- 360 tests réussis ; 8 contrôles de droits directs non exécutables dans cet environnement. Après les transferts, l’ouverture complète de la fiche ZZZ Aaa a rencontré plusieurs dossiers Drive homonymes : leur rapprochement n’a pas été effectué. Aucun dossier réel modifié. Non publié.

## Corrections du 30 novembre — 12 points complémentaires
- [x] Ma compta : tri, actions, soin réalisé et en-tête.
- [x] RDV oublié : dates libres, suggestions, identité et agenda.
- [x] Accès Admin/praticiennes, suppression et GPS.
- [x] Modification, confirmation, motif Autre et dossiers annulés.
- [x] Tests et vérification GSM/PC.

- [x] Réattribution par praticienne autorisée sur ses propres rendez-vous.
- Vérifications : GSM/PC, création oubliée passée et future puis retrait Admin ; rendez-vous Peggy 11 h ouvert. Contrôle visuel de 16 h et session individuelle Peggy non confirmé.

## Corrections du 30 novembre — raccourcis RDV et « Ma compta »
- [x] Raccourcis de l’onglet « 2 RDV » : ouvrir et faire défiler directement vers date/heure, praticienne, adresse ou nouveau RDV.
- [x] Retirer les actions vertes et les exports PDF du bas de la fiche ; suppression définitive visible uniquement en vue Admin.
- [x] Renommer « Enregistrer le rdv » en « Enregistrer la modification », afficher le motif dès un changement et ordonner l’annulation en étapes claires.
- [x] Renommer « Ma facturation » en « Ma compta », filtrer Admin par praticienne et ajouter les totaux Jour/Semaine/Mois/Année avec comparaison N-1.
- [x] Ajouter l’import guidé des soins de l’agenda, l’ajout d’un soin passé oublié sans Google/e-mail et les cartes mensuelles modifiables (montant, 20 %, net et encaissement).
- [x] Conserver exports CSV/Excel/PDF et vérifier les droits, les calculs et l’affichage GSM/PC sans modifier de données réelles pendant les essais.
- Vérifié connecté sur GSM (390 px) et PC (1280 px) avec la fiche TEST Jules : focus date/heure, praticienne, adresse, création RDV, annulation non confirmée, quatre totaux, import guidé ouvert, formulaire de soin oublié ouvert et export CSV téléchargé. 292 tests réussis, aucune sauvegarde de montant ou de soin, aucun dossier réel modifié, aucun e-mail. Contrôles d’accès et de soin passé relus dans la base. Non publié.

## Corrections du 30 novembre — annulation « ⋮ » et fiche RDV mobile (A–C, F–F3)
- [x] Annulation depuis le menu « ⋮ » : acceptation/normalisation des dates ISO avec fuseau et reprise serveur du créneau existant sans erreur technique JSON.
- [x] Bouton « Patient » ouvre directement l’anamnèse podologique du patient ; bouton « Galerie photo du patient » retiré sous les onglets.
- [x] Onglet « 2 RDV » mis en valeur avec 4 actions bleues claires respectant les rôles (Modifier date & h, Modifier praticienne [Admin], Modifier adresse RDV, Créer New RDV) et barre basse nettoyée.
- [x] « Proposer un prochain rendez-vous » : choix Au cabinet / À domicile placé en tête et adresse du rendez-vous du jour / habituelle pré-remplie par défaut et modifiable.
- Vérifié sur GSM (390 px) et PC (1280 px) sans débordement ni erreur console, 28 tests unitaires réussis ; aucune donnée patient réelle modifiée ni e-mail envoyé. Non publié.

## Corrections du 28 novembre — dix images
- [x] Facturation compacte, naissance, actions nettoyées et document volontaire.
- [x] Vues praticiennes filtrées et changements compacts identifiés.
- [x] Historique réel sous les commentaires.
- [x] Guides de vues photo avant/après et défauts par cliché lors de l’analyse IA.
- [x] Vérifier sur PC/GSM sans modifier de dossier réel.

- Vérifié connecté sur GSM (390 px), écran intermédiaire (703 px) et PC (1280 px) : vues Peggy/Lucie filtrées, exports CSV/Excel/PDF téléchargés et PDF inspecté, case document décochée, historique lu et commentaire Jules enregistré puis restauré. Analyse réelle des huit photos avant : défauts identifiés par cliché, image hors sujet refusée ; aucune sauvegarde clinique, facture ou e-mail créé. 45 tests réussis. Non publié.

# Corrections du 23 novembre à 12 h 14 UTC
## Demande du 27 novembre (croquis P1–P3)
- [x] Barre de recherche patient plus compacte (34 px), nouvelle vue P3 dans la liste Patients et à l’ouverture d’un rendez-vous de l’agenda (en-tête Patient/praticienne/menu 3 points, identité + naissance + âge, date et horaire, 5 boutons Téléphone/Google Maps/Waze/Photo/Commentaire, adresse du lieu du RDV du jour).
- [x] Menu 3 points : Modifier, Copier sur plusieurs dates (calendrier mensuel avec changement de mois, points colorés, aujourd’hui en jaune, sélection/désélection orange, case e-mail décochée par défaut, bouton Valider), Supprimer (annule en gris et libère le créneau), Partager (WhatsApp et e-mail direct au patient).
- [x] Bouton Photo ouvre directement le bloc rose « Photos soins — Avant-Après » avec l’autorisation de prise de photos, retiré de « 4 Bilan podologique ». Vérifié sur GSM et PC, 19 tests réussis, aucun dossier réel modifié ni e-mail envoyé. Publication non effectuée.
## Demande du 26 novembre
- [x] 14 h 11 / précision 14 h 16 : rendez-vous Moulaert du 26 novembre transféré de Lucie vers Sophie, bleu et unique sur PC/GSM ; 12 h–12 h 30 inchangé, origine Lucie relue dans la fenêtre et dans Historique. Notes et pièces jointes préservées par transfert Google, aucune facture ni fiche médicale modifiée. Commande réutilisable Admin dans les deux agendas ; correction de couleur réessayable sans second transfert.
- [x] 14 h 11 : lieu/praticienne après Référence, Personne responsable affiné, identité non redemandée et bouton rendez-vous orange ; PC/GSM vérifiés. Fiche fictive créée sans RDV, réattribuée puis rouverte et retirée par Admin ; aucun RDV ni e-mail patient d’essai. 24 tests réussis, dernière vérification sans erreur. Copie centrale Google du rendez-vous importé confirmée ; interface non publiée.
- [x] Vérification transversale : lecture des créations agenda principal/ancien, Patients, RDV depuis fiche/anamnèse, rendez-vous passés, fiches et prises en charge, recherches, historique et sauvegardes ; correction du lien après réattribution dans les deux agendas, de la recherche Sophie et du rafraîchissement de l’ancien panneau patient. Contrôles Admin en base relus, import Doctoranytime et PDF lus : affectation et prise en charge restent séparées ; anciens documents, permissions, réglages et patients d’essai existants inchangés.
- [x] Débloquer le choix Cabinet/Domicile pour l’encodage passé Admin, sur PC et GSM ; deux choix vérifiés dans les deux formats.
- [x] Changement Admin de fiche et prise en charge datée enregistré puis rouvert sur fiche fictive ; autre date intacte, commandes absentes en vue praticienne. Contrôles en base installés ; fiche fictive retirée, aucun dossier réel modifié. Publication non demandée.
- [x] Vérification transversale : récurrences désormais visibles et synchronisables, changement journée/heures et récurrence nettoyé, retrait Google réessayable. 41 tests réussis ; vues Peggy/Lucie Jour/Semaine/Mois ouvertes, plage du 26 et heures relues sur GSM sans écriture. Fonctions actuelles en base, réservations/report/commune/année et tâches automatiques lus, droits et dossiers établis inchangés. Lecture partielle signalée pendant l’essai (requêtes interrompues), réception complète des sources non confirmée ; publication toujours à faire.
- [x] Indisponibilité Peggy du 26 novembre enregistrée à 12 h 03 retrouvée ; projection des plages datées et ligne journée entière ajoutées. Envoi depuis la vue Peggy connectée, ouverture en modification et affichage PC/GSM/Admin vérifiés ; Google confirme le 26 uniquement. 32 tests réussis ; nouvelle interface non publiée.
- [x] Copies identiques Cronofy du 23 novembre retirées dans Peggy et Lucie ; lecture Google confirme un original par praticienne, horaires inchangés. Les nouvelles copies créées par Doctoranytime/Cronofy restent regroupées dans l’application ; les réglages externes d’import/copie n’ont pas été modifiés.
- [x] Expliquer en français l’alerte de recherche Historique, sans corriger une alerte non demandée.

# Corrections du 22 novembre 2026
- [x] Panneau de réglage rappel retiré des vues praticiennes (rappels utiles conservés) ; numéro conservé après suggestion de rue et passage aux créneaux domicile vérifié. Recherche agenda inclut fiches sans RDV et réservations Google, avec statut annulé. Trilili : aucune fiche team_patients/bookings ; événement Cronofy du 23/11 14 h annulé dans Google le 22/11 à 15 h 22 belge, auteur/source de l’annulation non déterminable. Aucun rétablissement inventé.
- [x] Copies Cronofy identiques regroupées visuellement ; 16/17/19/20 novembre = une indisponibilité Peggy par date, PC/GSM. Modifications Google réservées à la praticienne affectée ou Admin avec contrôle de version et notes préservées ; toutes copies identiques actualisées ensemble. Compte Peggy réel : essai passé modifié puis relu ; Admin vérifié ; essai supprimé (Google 204), aucun rendez-vous réel modifié. 32 tests réussis ; non publié.
- [x] Liaison existante via Google confirmée : Trilili reçu via Cronofy chez Peggy et indisponibilités Cronofy reçues chez Lucie ; agendas accessibles. Actualisation chaque minute et au retour sur application installée. Pas de nouveau compte Cronofy ni réactivation indépendante nécessaire ; aucune garantie d’import de dossier clinique.
- [x] Vérification antérieure (avant annulation de 15 h 22) : rendez-vous Trilili confirmé via Cronofy dans Peggy le 23/11 à 14 h–14 h 45 ; lecture corrigée malgré deux événements historiques de durée nulle. Vue Peggy connectée GSM/PC et ouverture du rendez-vous vérifiées ; 10 tests réussis, réservations toujours bloquées sur source illisible, actualisation toutes les minutes/retour à l’application. Aucun rendez-vous modifié ni e-mail envoyé. Correction non publiée.
- [x] Rappel privé 30 minutes avant (confirmé par la cliente), heure/patient/lieu/praticienne ; agenda du jour relu chaque minute pendant l’ouverture, Google déplacé prioritaire et annulations exclues. Jules testé sur GSM par simulation de l’heure du navigateur uniquement, rappel ouvert/acquitté, zéro dossier ou RDV modifié. 7 tests réussis.
- [ ] Alertes application fermée : choix et liaison Firebase à confirmer ; aucun envoi sur écran verrouillé avec données patient.
- [x] Doctoranytime : réglages transmis et agendas Peggy/Lucie accessibles ; nouvelle réservation Trilili reçue via Cronofy dans Peggy le 22/11 à 13 h 25 (heure belge), affichage du 23/11 à 14 h vérifié après correction. Aucun import dans les dossiers ni attribution inventée.
- [x] Recherche de premières disponibilités par code postal ou commune ajoutée ; Peggy/Meise (24/11), Lucie/1080 (23/11) vérifiées sur GSM, toutes praticiennes réservées à Admin.
- [x] Recherches répétées retirées ; téléphone, Google Maps, Waze et Identité ajoutés dans les listes, fiche Jules ouverte sans modification.
- [x] Couleurs harmonisées via les boutons partagés (attribut manquant rétabli) ; GSM/PC connectés vérifiés, aucune erreur à l’écran, 16 tests réussis. Aucun patient, RDV ou e-mail modifié.
- [x] Publication autorisée ; contrôle préalable du 22/11 terminé sans alerte critique (une information sur horaires publics), corrections et rappels prêts à être publiés. Confirmation finale de mise en ligne non obtenue à ce stade.

- [ ] Réservation Doctoranytime future chez Lucie : attendre une nouvelle réservation réelle pour vérifier son arrivée ; seules les indisponibilités Cronofy et la lecture de son agenda sont vérifiées aujourd’hui.

# Corrections du 21 novembre 2026
- [x] Corrections publiées sur ocoeurdupied.be ; GSM connecté : recherche Jules chez Peggy, bilans 19/20/27 novembre, création RDV chez Lucie, recherche Zohra et RDV domicile à 16 h 30, GAYINA chez Sophie à 12 h vérifiés sans modification ni e-mail patient. Contrôle préalable : aucune alerte critique.
- [ ] Historique initial Doctoranytime de GAYINA : aucune trace directe accessible dans les sources consultées ; confirmation nécessaire de l’attribution voulue (Sophie actuellement), sans transfert ni doublon automatique.
- [x] GAYINA Marie-France : réservation confirmée du 21/11 à 12 h chez Sophie retrouvée et ouverte sur GSM ; création application le 17/11 à 18 h 16, Google original et copie centrale confirmés et inchangés depuis cette date. Aucune copie dans Peggy/Lucie ni entrée dans booking_history. Indisponibilité Peggy du 21/11 11–19 h créée le 20/11 à 18 h 58. Historique initial Doctoranytime non disponible ; transfert éventuel en attente de confirmation, aucune modification patient.
- [x] Colorer les commandes, recherche unique au-dessus des quatre onglets et Créer Nouveau RDV à côté de Créer patient ; GSM/PC sans débordement vérifiés.
- [x] Navigation commune vers les bilans autorisés sans copie ni fusion destructive ; Jules 19/20/27 novembre vérifié, édition par source, PDF complet 25 pages (24 photos, trois schémas), bilan seul 9 pages (huit photos, un schéma), proportions photos inspectées. Jules conservé.
- [x] Création sans RDV en vue Lucie, recherche nom/prénom dans les deux ordres, réouverture et sélection comme patient connu vérifiées ; essai supprimé par Admin, aucun RDV ni e-mail fictif. 27 tests réussis.
- [x] Tiago : fiche séparée attribuée à Lucie, horaire confirmé du 21 novembre à 10 h 30 enregistré par opération authentifiée ; fiche et agenda Lucie relus. Source copiée TimeTree mal datée et déplacement Google externe diagnostiqués ; projection Google déplacée désormais visible sans réécriture automatique, pas de synchronisation Doctoranytime inventée.
- [x] Zohra domicile chez Lucie à 16 h 30, durée domicile existante appliquée ; adresse, accès, contact fille, mutuelle Helan et référence site enregistrés et relus. Aucun e-mail patient, corrections auditées ; les alertes privées d’équipe suivent les opérations normales. Interface corrigée non publiée dans cette demande.
- Document Helan exclu à la demande de la cliente ; aucune intervention.

# Analyse photo et schéma podologique — 20 novembre 2026
- [x] Essai demandé à 13 h 04 UTC : fiche AUJOURD’HUI Jules conservée chez Peggy (bf3be000-30fa-4bfc-9b1c-507e28b276c3), identité/médical fictifs et info.ocdp@gmail.com, huit photos validées par visite (document papier exclu), dates de prise originales, visites 19/11 et 20/11 à 07 h archivées sans Google, RDV 27/11 à 09 h créé dans Google ; huit photos et dossier copiés dans chaque RDV et Drive. Aucun dossier réel modifié ni e-mail patient ; alerte équipe envoyée pour le RDV futur. Recherche/réouverture Peggy GSM, galerie 24 photos, filtre Arrière (3 photos), anamnèse du jour 8 photos et schéma vérifiés. PDF complet 22 pages et PDF du jour 9 pages, toutes pages inspectées ; constats talon de côté inconnu conservés en texte sans repère latéralisé inventé ; repères avant-pied déplacés vers dorsale uniquement dans ces fiches TEST. Pas de comparaison fictive avant/après, pas de paiement. Aucun changement du logiciel ni publication dans cette demande.
- [x] Galerie dans les fiches liées ou non à un rendez-vous et les bilans archivés, filtres date de prise/vue, agrandissement et date modifiable ; date exigée pour les nouvelles photos, anciennes dates inconnues préservées. GSM connecté : cinq photos réelles acceptées, analyse IA réussie, date modifiée et relue après enregistrement, filtre Dessous/19.11 vérifié et PDF de six pages relu avec les vues, dates et repère. Images retirées de la fiche TEST courante, archives privées conservées ; aucun patient réel ni e-mail. Non publié.
- [x] Sixième vue réelle Arrière : les deux nouvelles photos reçues à 12 h 53 UTC sont acceptées par le contrôle IA authentifié existant, depuis le navigateur GSM connecté avec Sophie. Aucun dossier modifié et aucune photo enregistrée ; analyse globale, schéma et PDF non relancés avec ces deux nouvelles images.
- [x] Contrôle IA avant ajout/remplacement, huit vues avant et huit vues libres après ; 30 tests réussis. Publication demandée puis confirmée sur GSM à ocoeurdupied.be : photo de bureau refusée dans les seize emplacements, talon accepté en Arrière et en Après libre, analyse réelle avec avertissements prudents, repère ajouté/retiré et PDF 200 (35 496 octets). Aucun patient réel modifié ni e-mail envoyé ; images d’essai non conservées.
- [ ] Comparaison textuelle avant/après : série après distincte non fournie ; pas de différence de soin inventée à partir des seules photos avant.
- [x] 11 h 33 : six titres et deux vues libres avant, autorisation datée et attribuée, résultats IA dans Patients, droits Admin/praticienne stricts ; 21 tests réussis. Publié et vérifié sur ocoeurdupied.be avec le compte Peggy sur GSM : huit photos, analyse réelle, sauvegarde sans RDV, réouverture, schéma, PDF relu. Lecture/modification/photos d’une fiche Lucie fictive refusées à Peggy ; trois fiches fictives supprimées par Admin, aucun patient réel modifié.
- Contrôle approfondi terminé : avertissements sur la validité résiduelle de cinq minutes des liens photo, la demande publique d’envoi de ses rendez-vous par e-mail et la consultation des paiements test ; non corrigés dans cette demande. Le contrôle a porté sur l’état précédant les restrictions inter-praticiennes de cette session.
- [x] Analyse privée des photos avant et comparaison avant/après, propositions à valider sans écraser les saisies.
- [x] Schéma des quatre vues, marqueurs automatiques et ajustables, légende.
- [x] Conservation dans les visites et inclusion dans les PDF ; tests et vérification GSM.

# Référencement (SEO)
- [x] Reprise sécurisée des anciennes anamnèses Google : identité et naissance vérifiées, texte et originaux conservés, classement sans création en cas d’ambiguïté ; tests automatisés réalisés.
- [ ] Répartition complète des anciens tableaux dans chaque champ du nouveau formulaire : non réalisée ; texte original et photos restent consultables.
- [x] Ajustements du 16 novembre : vues Peggy/Lucie, semaine initiale, retour GSM, alertes privées avec raisons, lieux et premiers créneaux équipe ; vérifiés connecté PC/GSM. 24 rendez-vous Google complétés avec liens ; deux événements Google introuvables (404), aucune réservation recréée.
- [ ] Réception réelle des nouvelles alertes agenda : à confirmer lors du prochain changement réel ; aucun rendez-vous fictif créé pour déclencher un e-mail.
- [x] Étape 1 : adresses officielles des pages, robots.txt, plan du site, accueil (titre, H1, texte, fiche entreprise), 5 pages de soins, tarifs, mentions légales, confidentialité, pied de page, bouton Appeler, page 404
- [x] Étape 2 : /pedicure-a-domicile + pages communes, /conseils (5 articles), /contact avec carte Google, /equipe (Person), FAQ enrichie — après validation de la cliente
- [x] Images en WebP, vitesse mobile
- [ ] En attente cliente : Facebook plus tard ; www.ocoeurdupied.be (DNS) ; Search Console (la cliente le fera elle-même)

# Améliorations de l’application
- [x] 20 novembre 10 h 56 : huit photos avant/après, invitation à localiser plaies et anomalies unguéales, choix unguéaux cliquables et régions morphologiques repliables ; vérifiés connecté en vue Peggy GSM, seize photos d’essai ajoutées sans enregistrement, localisations sélectionnées et sections ouvertes ; sept tests réussis. Non publié, aucun dossier réel modifié.
- [x] 20 novembre 10 h 35 : doublons nom/prénom/naissance bloqués avec reprise autorisée du dossier ; bilan en cinq sections colorées repliables, photos avant évaluation et localisation obligatoire des griffes. GSM Peggy connecté : fiche d’essai sans rendez-vous enregistrée, doublon refusé et données relues, puis fiche supprimée depuis Admin ; 13 tests réussis, aucun rendez-vous ni e-mail. Non publié.
- [x] 20 novembre : numéro de rue obligatoire avec avertissement, suppression réservée à Admin (écran et droits), adresse dans la création depuis l’agenda et poursuite fonctionnelle, disponibilités publiques sur sept jours avec heures et autres dates sans dimanche. 25 tests réussis ; GSM Peggy vérifié connecté depuis Patients et l’agenda, fiches d’essai sans rendez-vous enregistrées, rouvertes puis supprimées depuis Admin. Aucun rendez-vous créé ni e-mail envoyé ; non publié.
- [x] 20 novembre matin : adresse uniquement à domicile, identité avant choix date/heure dans l’agenda, créneaux limités à la praticienne hors Admin ; public et GSM Peggy/Lucie/Admin vérifiés, créneau réel Peggy sélectionné sans réservation ni e-mail, 35 tests réussis. Modifications non publiées.
- [x] 20 novembre : création patient avec Identité, Dossier médical et Bilan podologique ; liste Admin par praticienne avec dernier bilan via lectures cliniques autorisées et tracées ; publication confirmée à l’écran sur ocoeurdupied.be, vues Peggy/Lucie vérifiées depuis le compte Admin sur GSM.
- [x] Essai autorisé : fiches TEST enregistrées et relues (identité, allergies, bilan), bloc Peggy du 21 décembre à 17h visible dans sa grille ; essais annulés sans e-mail patient, dossiers TEST conservés conformément à la règle de conservation. Aucun patient réel modifié. Tests ciblés réussis.
- [x] Simplifier l’agenda praticienne sur GSM et ouvrir tous les champs Identité depuis Créer patient ; réglages conservés, parcours Peggy/Lucie vérifié sans sauvegarder de patient réel. La fiche reste enregistrée avec son premier rendez-vous.
- [x] Réorganiser les clicables autour du patient selon le dessin, réglages conservés ; recherche réelle et encaissement ouverts en vue Lucie sur téléphone, création sans forçage visible et ordinateur vérifiés.
- [x] Préparer le filtre Gmail « Agenda ÔCDP » et le guide iPhone/Android téléchargeable ; installation dans la boîte de Lucie en attente de son adresse et de son autorisation.
- [x] Identification patient et tiers payant, dates des pathologies, évaluation gauche/droite côte à côte et partage à l’équipe autorisée ; ouverture vérifiée avec Sophie sur ordinateur et téléphone.
- [x] Encaissement : tarif libre, parking, moyen de paiement, facture/reçu numéroté, archivage privé et présence dans la facturation ; génération sans imposer de détails fiscaux supplémentaires, uniquement avec les données fournies.
- [x] Drive relié : dossier à accès limité, accès complets Sophie (quatre adresses demandées et son ancienne adresse), Peggy et Lucie confirmés ; copie JSON automatique à l’ouverture autorisée et à chaque enregistrement, archive et permissions privées vérifiées.
- [ ] Accès admin.ocdp@gmail.com : Google refuse cette adresse car elle n’a pas de compte Google ; compte à créer ou adresse à corriger.
- [x] Copie Drive déclenchée dès confirmation publique ou équipe, avec identification soumise uniquement ; dossier initial conservé dans l’application et nouvelle copie après ouverture/sauvegarde autorisée.
- [x] Liaison Drive et dernières modifications incluses dans la publication demandée avec la correction des accès administratifs.
- [x] Envoi PDF préparé : e-mail avec lien privé de 24 heures ; WhatsApp manuel avec téléchargement ; QR Google vérifié.
- [ ] Conformité fiscale officielle non validée : aucun renseignement fiscal inventé ; le numéro fourni pour Peggy est un compte bancaire, pas une BCE.
- [x] Contrôles avant publication : 41 tests réussis, espace privé connecté vérifié sur ordinateur et téléphone, deux pieds et QR affichés ; publication demandée pour les changements enregistrés.
- [x] Espace mobile : Agenda, Anamnèse, Facturation, AVIS PS et Site Web ; réglages et horaires rangés dans Agenda, création/modification/annulation avec contrôles existants du fauteuil unique.
- [ ] Envoi réel PDF et encaissement de fin de consultation à vérifier : aucun soin réel marqué payé ni facture fictive ajoutée à la comptabilité pour les tests.
- [ ] Agenda Sophie : sous-agenda Google dédié non fourni ; aucune confirmation de création Google pour Sophie tant que cet agenda manque.
- [x] Corriger et vérifier plusieurs échanges successifs dans la discussion IA.
- [x] Simplifier les principaux textes publics et les réponses de l’assistant.
- [x] Ajouter un historique daté des actions réalisées dans l’application ; les anciens auteurs et ceux des changements directement dans Google ne sont pas disponibles.
- [x] Ajouter les prestations mensuelles, montants et commissions/loyer modifiables, avec téléchargement.
- [x] Importer les six étapes du formulaire existant de Coeur Pied Care Compass et vérifier leur enregistrement privé depuis un rendez-vous.
- [ ] Importer les dossiers déjà remplis dans Care Compass : export nécessaire depuis l’autre projet (ses données ne sont pas incluses dans la copie du formulaire).

# Étape 3 : corrections après audit
- [x] Admin retiré du menu/pied de page ; badge masqué ; adresse officielle sur toutes les pages
- [x] Menu à 6 entrées, petit bouton de discussion, aide en ligne cachée des moteurs
- [x] 8 secteurs à domicile + redirections des 63 anciennes pages
- [x] Encadré médecin, mutuelle, 1733/112, texte de partage des coordonnées, formulaire revu
- [x] 5 articles 600-900 mots, signés et datés
- [ ] En attente cliente : vraie photo équipe/cabinet ; photo, formation, expérience, langues de Peggy et Lucie ; nom et n° d’entreprise de chaque praticienne

# Espace équipe, sécurité et disponibilités
- [x] admin.ocdp@gmail.com invité avec les mêmes rôles admin et responsable et une appartenance active que sophielincz.ocdp@gmail.com ; droits comparés en base et tests de permissions réussis.
- [ ] Première connexion admin.ocdp@gmail.com : invitation envoyée, adresse non encore confirmée ; Sophie doit ouvrir l’invitation et définir son mot de passe avant de vérifier les écrans avec ce compte.
- [x] Remplacer la double vérification et la limite de deux heures par la session persistante avec mot de passe ; conserver les accès individuels, révocations et permissions cliniques.
- [x] Vérification finale : six onglets ouverts avec Sophie sans code, profils recliquables, saisie 08:30–13:00, exports CSV/Excel/PDF téléchargés, session conservée après actualisation et déconnexion explicite vérifiée.
- [x] Refonte privée implémentée : six onglets administratrice, vue filtrée par praticienne, horaires récurrents et demi-journées off, facturation par période et exports CSV/Excel/PDF, import contrôlé avec confirmation.
- [x] Session persistante sans limite automatique ; fauteuil unique verrouillé et présence cabinet affichée pour les urgences, sans affectation automatique de Sophie.
- [ ] Vérifier l’import des montants : nécessite un tableau validé par Sophie ; aucun montant réel modifié pour les tests.
- [ ] Temps de route réels entre S1–S8 : durées non fournies ; marges fixes existantes de 30 minutes conservées, aucun calcul de trajet inventé.
- [x] Ajouter la modification des heures exactes par plage et les couleurs douces ; 18 tests réussis, dont limites 08:30–13:00 et horaires à la minute.
- [ ] Vérifier l’enregistrement et la relecture des horaires réels : attendre les plages confirmées par Sophie, aucune modification de planning réel pour les tests.
- [x] Invitations administratives, rôles séparés, création libre désactivée et accès individuel par mot de passe sans double vérification.
- [x] Accès logistique distinct de la clinique, partage consenti daté et audit des dossiers et photos.
- [x] Hébergement européen confirmé par les informations du service, photos privées et liens temporaires, session persistante ; installation téléphone sans copie hors connexion.
- [x] Écran Mes disponibilités : plages cabinet/domicile/flexible/indisponible, exceptions, secteurs, renfort non public.
- [x] Jours off protégés, priorité des tournées, Sophie exclue des affectations automatiques ; règles testées.
- [x] Contrôles transactionnels des chevauchements et capacité du fauteuil ; marges domicile de 30 minutes ; tests des calculs.
- [x] Réservation avec praticienne facultative, prochaine disponibilité/autre lieu, identité dans confirmations, rapprochement des patients.
- [x] Vues mobiles de disponibilité, couverture et occupation du cabinet ; nouveaux titres Google minimaux.
- [ ] Saisir les horaires et jours off réels : données non fournies ; aucune plage inventée, les réservations restent bloquées sans plage autorisée.
- [ ] Valider les réservations simultanées avec les horaires réels confirmés : horaires à valider par Sophie ; aucun rendez-vous réel de test créé.
- [ ] Arrêt des lectures externes : confirmer le traitement des rendez-vous TimeTree/Doctoranytime déjà existants avant de retirer leur protection contre les doubles réservations.

# Correctifs post-tests du 15 novembre 2026
- [x] Historique des rendez-vous ajouté et vérifié connecté dans les vues admin et praticienne, avec date, praticienne, statut et anamnèse ; ordinateur et téléphone, 19 tests ciblés réussis.
- [ ] Publication demandée pour ocoeurdupied.be après contrôles ; mise en ligne à confirmer.
- [x] Facture existante du dossier LACORRECTION actualisée avec logo sans changer le numéro, l’identité ni les montants ; ancien PDF conservé et envoi accepté à l’adresse privée enregistrée.
- [ ] Réception de la facture dans la boîte privée à confirmer par la cliente : aucun accès à sa messagerie, le service confirme seulement l’envoi.
- [x] Facturation adaptée ordinateur/téléphone sans retirer les champs, exports, import et documents ; affichage connecté sans débordement vérifié.
- [x] Nouveaux liens privés de rendez-vous vers le domaine officiel ; page publique accessible. Les anciens e-mails ne peuvent être réécrits.
- [x] Factures avec logo, remerciement, coordonnées, paiement à réception et règles belges au verso ; nouveaux liens e-mail sans expiration automatique.
- [x] WhatsApp ouvre le numéro belge du destinataire ; PDF téléchargé à joindre manuellement, aucun envoi automatique annoncé.
- [x] PDF quotidien présent dans Drive ; versions détaillées conservées dans l’application, export PDF/e-mail, date et heure des photos modifiables. Les anciennes heures de prise non renseignées ne sont pas inventées.
- [ ] Déployer et vérifier les nouveaux liens financiers sur le site public : nouvelle publication nécessaire ; anciens liens de 24 h déjà envoyés inchangés.
- [x] Fiche rendez-vous corrigée : cinq coordonnées, anamnèse et enregistrement vérifiés connecté ; rendez-vous existant explicitement TEST annulé via l’écran, dossier conservé.
- [x] Renvoi au patient enregistré et e-mails de modification/annulation ajoutés ; envois de test acceptés, réception en boîte personnelle non vérifiable.
- [x] QR dirigé vers rédaction d’avis en français (connexion Google requise) ; annulation gris très clair vérifiée à l’écran. 148 tests réussis.
- [x] Agenda remplacé par une grille patients Jour/Semaine/Mois, couleurs par praticienne, ouverture au jour courant et réglages repliés dessous ; vérifié avec Sophie sur ordinateur et téléphone, ouverture d’un rendez-vous et 146 tests réussis.
- [x] Créneaux indisponibles : message et recherche automatique d’alternatives datées avec praticienne, dans les réservations publiques et équipe ; 143 tests réussis, choix réel d’une alternative puis coordonnées vérifié sur téléphone sans réserver.
- [x] Sans préférence : choix distincts et rotation des praticiennes admissibles ; 140 tests réussis et date du 10 décembre vérifiée avec Peggy/Lucie. Sophie incluse dans la recherche mais non proposée tant que son agenda Google manque.
- [x] Nouveau parcours adresse → créneaux → identité pour patients et équipe ; confirmation avec lien privé reliée aux deux validations.
- [x] Agenda Jour/Semaine/Mois vérifié connecté ; anciennes plages noires et réattribution autorisée, conservation des notes et pièces jointes testée.
- [x] Zones officielles Z1–Z8 ; coordonnées Google testées, accès d’écriture Drive et sous-dossier existant vérifiés.
- [x] Œil du mot de passe, vue Sophie et activation Peggy/Lucie ; premières connexions vérifiées, changement obligatoire confirmé en base et à l’écran.
- [x] 135 tests réussis ; agenda, facturation, QR et premier créneau réel Lucie du 16 novembre à 9 h vérifiés sans créer de rendez-vous fictif.
- [x] Recherche chronologique du prochain créneau public et équipe, Z1 détecté depuis l’adresse sur téléphone ; règles existantes préservées.
- [x] Noms Z1–Z8 avec communes reprises des secteurs existants, sans changer les correspondances postales.
- [x] Coordonnées complètes dans les créations et modifications Google ; conservation des notes hors bloc géré.
- [x] Sous-dossiers Drive : dépôt réel d’une archive existante vérifié via Google Drive, droits nominatifs uniquement ; déclenchement immédiat nouveau rendez-vous couvert par test.
- [x] QR vers rédaction d’avis, trois praticiennes sans doublon, choix Facture dans l’encaissement sans déclarer le paiement reçu.
- [x] 54 tests ciblés réussis ; Sophie connectée, QR, sélection Facture et secteur automatique vérifiés sur téléphone sans débordement.
- [x] Comptes Peggy/Lucie associés et rôles praticiennes attribués ; elles doivent choisir leur mot de passe personnel avant d’accéder aux dossiers.
- [ ] Validation réelle nouvelle réservation jusqu’à Google/Drive et nouvelle facture : attendre un rendez-vous/soin réel autorisé, sans créer de faux rendez-vous ni de document comptable pour tester.

# Finalisation équipe (15/11)
- [x] Agendas Google de Peggy et Lucie affichés dans l’agenda de l’application (lecture seule)
- [ ] TimeTree 2026 reporté par la cliente : attendre ses captures d’écran.
- [x] Factures et reçus copiés dans le dossier Drive du patient
- [x] Ajout d’un rendez-vous en touchant une heure du calendrier (PC et téléphone)
- [x] Logo net sur factures et reçus
- [x] Facturation : liste de tous les documents avec loupe (nom de famille / date de naissance)
- [x] Facture fictive envoyée à l’adresse privée (réception à confirmer)
- [x] 18.11 : référence (Doctoranytime par défaut côté équipe) + mutuelle dans l'anamnèse, « Annuler et reporter », recherche patient connu avec créneaux selon son adresse, prises en charge passées admin depuis 01.2025 (sans agenda Google ni e-mail). Pas encore essayé à l'écran.
- [x] Anamnèse: identité CP/commune/info, Dossier médical, Bilan podologique, Consultation historique, rappel enregistrement
- [x] Fiche du 19.11 : âge, étapes Facturation/Avis, historique encaissements, allergies avant médecin, bilan anatomie/dermatologie/pathologie, motifs multiples et visites datées ; vérification connectée sans sauvegarde de données patient.
- [x] Suggestions de médecins connectées à Health PRO officiel : recherche par nom, adresse et téléphone si publiés ; sélection vérifiée connecté sans sauvegarder la fiche patient.

# Ajustements du 19 novembre au soir
- [x] Ajouter CBIP et connecter les suggestions de médecins vérifiables.
- [x] Déplacer le partage dans Dossier médical, près de Nouveau RDV.
- [x] Rendre les quatre onglets lisibles sur GSM et afficher seulement la praticienne choisie dans ses disponibilités.
- [x] Ajouter Nouvelle indisponibilité datée, heures/demi-journée/journée et zones, avec historique.
- [x] Mettre Prestations avant Documents et clarifier les prestations sur GSM ; essais connectés.

- Vérification : vues Lucie/Peggy/Sophie sur GSM, onglets colorés, formulaires et prestations sans débordement, recherche réelle Health PRO ; 40 tests réussis. Aucun planning ni dossier patient réel modifié pendant les essais ; enregistrement d’une indisponibilité réelle non essayé.

# Publication et impression du 19 novembre
- [x] Impression du PDF privé depuis la facturation et l’encaissement ; PDF réel ouvert sans modifier ses montants.
- [x] Suivi des encaissements séparé par information sur GSM ; Health PRO réel déjà connecté, 41 tests ciblés réussis.
- [x] Publication confirmée à l’écran sur ocoeurdupied.be : vues Peggy/Lucie depuis le compte administrateur, quatre onglets dans l’ordre et colorés, seule la bonne praticienne dans ses disponibilités, choix 13:00–18:00, prestations sans débordement et impression présente. Aucun horaire réel enregistré pendant l’essai.

# Corrections demandées à 10 h 07
- [x] Patients et recherche Peggy, alerte du numéro, suppression Admin uniquement, Google Maps et dates glissables sur une année : 31 tests réussis ; fiche TEST sans rendez-vous enregistrée, recherchée, rouverte puis supprimée depuis Admin. Aucun rendez-vous ni e-mail.
- [x] Publication demandée puis corrections constatées sur ocoeurdupied.be : vue Peggy GSM, alerte visible, fiche TEST-PUBLIE sans rendez-vous sauvegardée et rouverte via recherche, suppression absente chez Peggy et effectuée depuis Admin, Google Maps ouvert, dates jusqu’au 20 novembre 2027. Fiche d’essai supprimée ; aucun rendez-vous ni e-mail.

- [x] 21/11 : GAYINA (21/11 12 h, cabinet) non annulée, transférée de Sophie à Peggy en encodage forcé, sans e-mail patient ; vue Peggy publiée vérifiée sur GSM.

# Doctoranytime automatique (22/11)
- [ ] Créer automatiquement une fiche « Fiche à compléter » dès qu'une réservation Doctoranytime arrive (nom, téléphone, e-mail, date de naissance si présents ; adresse reprise du commentaire si donnée, jamais bloquante), avec anamnèse et dossier Drive.

## Corrections du 1er décembre — disponibilités L à L5
- [x] Consultation équipe et modification limitée à ses horaires ou Admin.
- [x] Agenda mensuel coloré et modification directe.
- [x] Nettoyage des écrans, commandes en tête et secteurs compacts.
- [x] Vérifications des droits et affichage PC/téléphone.

- Vérifié : 49 tests réussis, agenda Admin coloré et clic direct, vues Peggy et consultation Lucie, PC 1280/703 px et téléphone 390 px sans débordement. Indisponibilité Peggy du 28 novembre réenregistrée sans changement (11:30–13:00), Google actualisé puis heures relues. Droits enregistrés contrôlés ; comptes individuels Peggy/Lucie non utilisés pour une écriture réelle. Non publié.

## Demande du 3 décembre — imports et comptes historiques
- [x] Nettoyage non-patients, réparation CSV et doublons conservés hors facturation.
- [x] Tarifs datés et validation/type/commission modifiables avec sauvegarde protégée.
- [x] Relevés mensuels séparés, exports et totaux actualisés.
- [x] Tests ciblés et parcours connecté sans modifier les comptes réels.

- Vérifié : 67 tests réussis ; comptes complets d’octobre/novembre relus, sauvegarde de type/tarif/validation et exclusion d’un doublon sur un compte fictif puis restauration exacte ; relevés mensuels et affichage PC contrôlés. Aucun compte patient réel modifié. Non publié.

## Demande du 4 décembre — cinq affichages compacts
- [x] Période sur une ligne et relevés lisibles sans mots coupés.
- [x] Factures et reçus en lignes, détails et actions conservés.
- [x] Vue praticienne épurée et zones compactes sans changer les droits.
- [x] Photos gauche/droite côte à côte, avant/après séparés.
- [x] Vérifier les cinq affichages dans l’espace connecté sur téléphone et ordinateur : périodes alignées à 390/636/1280 px, exports sans coupure, documents en lignes et actions accessibles, filtres praticiennes repliés, 16 emplacements avant et après côte à côte. 138 tests réussis ; aucun dossier modifié, non publié.

## Demande du 4 décembre — Ma compta, jours fériés et encaissement (-80 %)
- [x] Grille 2×2 des 4 encadrés sur mobile sans débordement ni chevauchement.
- [x] Alignement des champs de période et accordéon CSV/Excel placé en haut de la gestion Ma compta.
- [x] Purge et exclusion des jours fériés / fêtes et masquage des fausses dates 01/01/1900 / 126 ans / Invalid Date.
- [x] Cohérence de l’encaissement sur la date/mois réel du soin (ex. juin 2026) et calcul part ÔCDP (+20 % ou -80 % si encaissé chez Sophie) et net praticienne.

- Vérifié : 103 tests réussis, 50 fiches jours fériés purgées en base (0 restante) sans toucher aux vrais patients, affichage vérifié à 390 px, 704 px et 1280 px sans débordement, enregistrement Facturation (-80 % encaissé chez Sophie) vérifié puis relu dans Ma compta sur un compte fictif restauré ensuite. Non publié.
