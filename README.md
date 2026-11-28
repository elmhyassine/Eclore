# Éclore — carnet de fertilité et de grossesse

Application web installable (PWA), **local-first** et **chiffrée**, pour accompagner un projet bébé :
suivi des cycles et de l’ovulation, journal quotidien contextuel, bilans hebdomadaires, bibliothèque sourcée,
puis mode grossesse (datation, calendrier du suivi prénatal français) et post-partum.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires (moteur de calcul, chiffrement, bilans)
npm run build && npm run e2e   # tests de bout en bout (mobile + ordinateur)
```

Le dossier `dist/` produit par `npm run build` est un site statique : il peut être servi par n’importe quel
hébergement HTTPS (GitHub Pages, Netlify, OVHcloud…). Aucune donnée de santé ne transite par cet hébergement.

## Architecture

```
src/
  domain/      Moteur pur, sans interface, couvert par les tests
    dates.ts         Dates « calendrier » (YYYY-MM-DD), arithmétique insensible aux changements d’heure
    cycles.ts        Cycles, statistiques, prédictions, fenêtre fertile, détection d’ovulation (LH, glaire, 3 au-dessus de 6)
    questionnaire.ts Questions du jour selon la phase, le mode, le profil (ex. suivi digestif si RCH)
    weekly.ts        Bilan hebdomadaire calculé uniquement à partir des saisies
    pregnancy.ts     Datation (priorité : professionnel > écho de datation > conception > DDR), SA, trimestre, terme 41 SA
    prenatal.ts      Calendrier du suivi prénatal français
  storage/
    crypto.ts        PBKDF2-SHA256 (600 000 itérations) → clé AES-256-GCM non extractible
    vault.ts         IndexedDB chiffrée : chaque enregistrement est chiffré séparément ; sauvegarde/restauration chiffrée
  state/       Magasin en mémoire (déchiffré pendant la session), données de démonstration fictives
  content/     Articles et conseils, avec sources
  pages/, ui/  Interface React
```

### Choix de sécurité
- Aucun serveur : les données ne quittent jamais l’appareil. Pas de télémétrie, pas de polices ou scripts tiers.
- Le mot de passe n’est jamais stocké ; un vérificateur chiffré permet de contrôler qu’il est correct.
- Verrouillage automatique après inactivité ; la clé est effacée de la mémoire au verrouillage.
- Oubli du mot de passe = données irrécupérables (assumé et expliqué à la création) → sauvegardes chiffrées.

### Fiabilité des calculs
- Moins de 3 cycles complets : prédiction marquée « approximative ».
- Cycles variables : fenêtre fertile élargie (cycle le plus court − 19 j … cycle le plus long − 13 j, avec phase lutéale de 14 j).
- Phase lutéale personnalisée dès 2 ovulations observées.
- Ovulation : « estimée » (calcul), « potentiellement détectée » (LH ou glaire), « confirmée par les observations » (décalage thermique).
- Cycles < 15 j ou > 90 j : conservés mais exclus des statistiques (souvent des règles oubliées).

## Ce qui demande un service externe
| Fonction | Pourquoi | Alternative actuelle |
|---|---|---|
| Synchronisation multi-appareils, espace partenaire connecté | Nécessite un serveur ; hébergement de données de santé → certification **HDS** | Sauvegarde chiffrée transférable ; partage par export choisi |
| Notifications push application fermée | Nécessite un serveur d’envoi (Web Push) | Rappel affiché dans l’application |
| Assistant IA générative | API externe + consentement explicite | Assistant local, répondant uniquement à partir des données (prévu) |

## Avertissement
Les contenus sont informatifs et sourcés. L’application ne pose aucun diagnostic et ne propose jamais de modifier un traitement.
