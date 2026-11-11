# Site Ô Cœur du Pied
## Vérification des e-mails du 11 novembre
- [x] Domaine notify.ocoeurdupied.be actif ; réservation fictive réalisée sur le site en ligne, lien personnel ouvert, déplacement puis annulation vérifiés ; trois événements d’envoi confirmés vers l’adresse de test fournie. La réception dans la boîte du destinataire reste à confirmer ; aucun ancien rendez-vous renvoyé automatiquement.
## Espace équipe et outils
- [x] Ajouter un accès visible « Admin · Équipe » dans le menu et en bas du site.
- [ ] Créer l’espace Outils réservé à toute l’équipe : agenda Google, commentaires, anamnèse progressive, photos par visite conservées dans Drive, lien dossier depuis l’événement et itinéraires Google Maps/Waze. Nécessite une connexion Drive et des accès personnels sécurisés pour les collègues ; ne pas utiliser de mot de passe collectif pour les dossiers médicaux.
- [ ] Gestion des accès par Sophie (ses 2 adresses) : ajouter une future pédicure, couper l’accès de n’importe qui à tout moment.
- [ ] « Tchat du jour » : commentaires datés et signés par praticienne, suivi à distance par Sophie.
- [x] Bouton « Dossiers patients » (Drive) en 1 clic dans l’espace Outils.
- [ ] Renommer les dossiers patients « NOM Prénom - JJ/MM/AAAA » — liste proposée, en attente de validation de Sophie avant toute modification.
- [ ] Reprendre le projet d’anamnèse fourni : inaccessible depuis cet espace de travail au contrôle ; demander un partage accessible ou des captures du formulaire, sans données patient.
## Demandes du 8 novembre — logo et spécialisations
- [x] Ajouter le logo au guide PDF existant ; page unique inspectée, conseils conservés et téléchargement vérifié.
- [x] Ajouter une petite illustration à chaque spécialisation ; dix images vérifiées à 1280, 711 et 390 px, illustrations appréciées conservées.
- [ ] Résoudre et vérifier les horaires sur le site en ligne : quatre flux HTTP 200 dans l’environnement de travail ; TypeError immédiat sur les quatre flux publiés. Publication demandée, nouvelle version non visible au contrôle du 8 novembre à 10:52 UTC ; diagnostic classifié ajouté, à lire dès sa mise en ligne. Ne pas contourner les contrôles des agendas.
## Compléments et corrections demandés le 8 novembre
- [x] Compléter les explications pédagogiques de chaque spécialisation ; ajouter mycoses et crevasses, avec signes d’alerte et orientation médicale.
- [x] Illustrer les six prestations encore sans image ; dix illustrations vérifiées sur ordinateur et téléphone.
- [x] Rendre cliquables les liens utiles et ajouter l’Association du Diabète ; liens vérifiés dans le navigateur.
- [ ] Diagnostiquer et corriger les disponibilités sur le site en ligne, puis vérifier cabinet/domicile et Peggy/Lucie.

## Corrections du 8 novembre (propriétaire)
- [x] FAQ « frais d’annulation » : « aucun prélèvement automatique » clarifié (montant dû, réglé par virement ou à la prochaine visite).
- [x] IA « message illisible » : validation assouplie (morceaux de réponse variés acceptés) + journal d’erreur ; deux questions de suite testées avec succès.
- [ ] Créneaux RDV : échec iCal confirmé sur le site publié ; correction de lecture sans Request.cache et diagnostic non confidentiel ajoutés, 35 tests réussis et Peggy/Lucie cabinet/domicile vérifiés dans l’aperçu ; contrôle après publication nécessaire.
- [x] Règlement art. 1 à 5 réécrits : prénoms retirés, prélèvements expliqués, acompte expliqué, « exclusivement » retiré, justificatif valide défini, preuve écrite (e-mail/SMS aux coordonnées du cabinet), liens SPF Économie et médiation consommateur.
- [x] Frais de parking à charge du patient : prestation domicile et note Contact.
- [x] Lien dermatologues (Doctoranytime Bruxelles) dans les affections cutanées.
- [x] Guide « Prendre soin de ses pieds » créé (/guide-pieds-a-risques.pdf, contenu rédigé par l’IA — le PDF Drive fourni n’était pas accessible publiquement ; à faire relire).
- [x] Bilan podologique : lien So Mobility Ortho + tél. 02/770.61.23 ou 0476 79 43 09.
- [x] Pied du sportif : « phlyctènes (ampoules de friction) » et « votre pratique sportive ».
- [x] Images aquarelle ajoutées aux 4 premières prestations (cabinet, domicile, ongle incarné, pied à risques).
- [x] Spécialisations : nouvelle section « Patient oncologique » ajoutée.
- [x] Contact : lien bedrijvenwijzer.be supprimé ; urgence avec lien « contactez un médecin ».
- [ ] Publier le site (demande du 7 novembre, publication annulée deux fois).
- [ ] E-mail de test depuis notify.ocoeurdupied.be — impossible tant que la vérification DNS n’est pas terminée.

- [x] Textes du site et formulaire de paiement en français ; le marquage test et les contrôles anti-robot du prestataire peuvent rester en anglais.
- [x] Produit acompte 20 € et formulaire français revérifiés ; aucun abonnement, aucun paiement test ne confirme de rendez-vous réel.
- [ ] Vérifier un paiement de bout en bout — contrôle anti-robot du prestataire dans le navigateur automatisé ; essai manuel requis.
- [x] Aide IA sans conservation, FAQ et conditions ajoutées ; IA et créneaux vérifiés.
- [x] Gestion sécurisée : réservation fictive créée, date modifiée puis annulation confirmée ; règles 20 €/25 €/24 h testées.
- [ ] Encaissement réel et confirmation après acompte — uniquement le mode test a été autorisé ; derniers créneaux orientés vers le cabinet.
- [ ] Envoyer le lien privé de gestion par e-mail — aucun domaine d’envoi configuré au contrôle du 7 novembre ; configuration demandée à la propriétaire avant intégration.
- [x] Réparer les horaires sur ocoeurdupied.be (lecture des agendas refusée par le serveur en ligne) ; réservation, lien privé, modification, annulation et paiement test de 20 € vérifiés en ligne le 8 novembre.
- [x] Délai d’annulation confirmé : strictement moins de 24 h = 25 € ; dès 24 h = gratuit.
- [ ] Faire valider le règlement juridiquement — relecture par un professionnel nécessaire.
- [ ] Activer les e-mails automatiques patients — configuration du domaine d’envoi par la propriétaire nécessaire avant intégration.
- [ ] Finaliser les paiements réels — compte Stripe à réclamer et activation à terminer par la propriétaire.
- [x] Ajouter la lecture sécurisée des quatre flux iCal, complétée par Google en direct ; règles d’indisponibilité, couleurs et masquage de Sophie testés.
- [x] Vérifier les limites TimeTree : affichage/import uniquement selon sa documentation ; aucune écriture sur les événements existants ni promesse de synchronisation des photos/messages.
- [ ] Synchronisation bidirectionnelle avec photos/messages modifiables — bloquée par l’absence de prise en charge dans l’intégration Google/TimeTree officielle.
- [x] Finaliser la réservation : agenda professionnel vérifié, confirmations cabinet/domicile testées, blocs cabinet 45 min / domicile minimum 60 min, adresse séparée et communes automatiques.
- [x] Réactiver les réservations cabinet et domicile sur agenda.ocdp@gmail.com ; accès propriétaire vérifié et lecture des sous-agendas Peggy, Lucie et Sophie.
- [x] Actualiser les détails des prestations selon le nouveau document Google : 10 prestations, déroulé et modalités à domicile ; conserver les règles de réservation existantes.
- [x] Consulter le lien Google fourni et intégrer les informations vérifiées (annuaire et Doctoranytime ; contenu Google inaccessible).
- [x] Créer un site professionnel clair, blanc et vert, avec pages de soins et contact.
- [x] Vérifier la navigation et l’affichage sur ordinateur et téléphone.
- [x] Intégrer le texte de présentation : diplôme, rigueur (hygiène et stérilisation), écoute, intervention sur-mesure.
- [x] Intégrer les 4 domaines d’expertise (pédicurie avancée, pieds sensibles & à risques, soins réparateurs, confort à domicile).
- [x] Intégrer les spécialisations (enfant et adulte, ongles incarnés, pied diabétique, orthonyxie, orthoplastie, pied du sportif, pied gériatrique).
- [x] Indiquer le cabinet et les déplacements à domicile (Bruxelles & Brabant flamand).
- [x] Faire relire les textes proposés par la propriétaire : les formulations des cartes « Mon approche » et « Au cabinet » sont validées.
- [x] Intégrer le détail des prestations du document Google (déroulé de la séance, 8 prestations et durées, suppléments, stationnement).
- [ ] Faire relire par la propriétaire les formulations rédigées (déroulé de la séance, prestations, note « à domicile », descriptions des spécialisations, page « L'équipe » : présentation et 4 piliers).
- [x] Intégrer le logo (en-tête, pied de page, favicon) à partir du fichier fourni sur Google Drive.
- [x] Rendre les spécialisations cliquables sur « Les soins », avec une description pour chacune.
- [x] Créer la page « L’équipe » (Peggy & Lucie) : texte de présentation et citation strictement identiques pour les deux praticiennes.
- [ ] Faire relire par la propriétaire le texte de présentation et la citation de la page « L’équipe » (rédigés par l’IA).
- [x] Prise de RDV en ligne : Peggy/Lucie, créneaux libres seulement (lun–ven 9h–18h), réservations et sauvegarde vérifiées de bout en bout.
- [x] Ajouter e-mail obligatoire et motifs multiples, limiter les réservations à Peggy/Lucie ; blocs fixes 45 min au cabinet et 60 min minimum à domicile.
- [ ] Calculer les trajets selon les distances — nécessite un service d’itinéraires ; une marge fixe de 15 min autour des visites s’ajoute provisoirement aux blocs d’une heure, sans calcul de distance.
- [x] Passage à Google Agenda partagé : agenda professionnel et sous-agendas de l’équipe accessibles ; activé sur confirmation de connexion par la propriétaire. La reprise exhaustive des anciens RDV TimeTree reste sous responsabilité de l’équipe.
