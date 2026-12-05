# Chicken Street — application restaurant (Dakar)

## But
Site client et back-office de **Chicken Street®** (Naan & Fried Chicken, Almadies, Dakar), en FCFA.
- Côté client : landing vidéo, menu, commande sur place / à emporter / livraison (carte de Dakar), suivi de commande.
- Côté staff (`/admin`) : écran cuisine (KDS), livreurs, menu et médias.
- Cahiers des charges : `SPEC.md` (socle) et `SPEC_GESTION_COMPLETE.md` (modules de gestion, lots 1 à 4).

Statut : projet secondaire, avancé en sessions ponctuelles (hors priorités Mathnexus / Teranga Souki).

## Stack
- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, framer-motion, lucide-react.
- Carte : leaflet + react-leaflet.
- Données : **deux modes**, choisis automatiquement dans `src/lib/supabase.ts` :
  - **Mode Démo Local** (sans clés) : `localStorage` + `BroadcastChannel` pour synchroniser les onglets ;
  - **Mode Supabase** (clés dans `.env.local`) : PostgreSQL, Auth, Realtime. Installation : `supabase/schema.sql`, puis `supabase/migrations/*` dans l'ordre (ré-exécutables), puis `supabase/seed.sql` (menu, généré par `node scripts/generate-seed.mjs` depuis `demo-data.ts`).
  - Projet Supabase de production : `chicken-street` (réf. `skhejyafekgiizyrihfi`, région Paris, organisation MathNexus, plan gratuit).
  - Les commandes passent par des fonctions SQL (`place_online_order`, `get_order_tracking`, `create_pos_order`, `settle_table`) : prix recalculés côté serveur, transactions, rôle staff vérifié. Les tables `orders` / `order_items` ne sont lisibles que par le staff.
  - Les outils MCP de cette session refusent automatiquement le DDL et les suppressions sur Supabase : ces requêtes sont collées par Alseny dans l'éditeur SQL du dashboard.
- Next 16 diffère de Next 14 : lire `node_modules/next/dist/docs/` avant d'écrire du code (voir `AGENTS.md`).

## Commandes
- `npm run dev` : serveur de développement (http://localhost:3000, back-office sur `/admin`).
- `npm run build` : build de production.
- `npm run lint` : ESLint.
- `npx tsc --noEmit` : vérification des types.
- `npm test` : tests Vitest (`src/**/*.test.ts`). Sous Windows, lancer depuis `C:\Users\...` (C majuscule) : avec `c:\` minuscule, Vitest se charge deux fois et plante sur `describe` (« reading config »).

## Organisation
- `src/lib/store.tsx` : contexte React unique (état, actions, persistance démo / Supabase).
- `src/lib/demo-data.ts` : données de démo. `src/lib/utils.ts` : formatage FCFA, frais de livraison Dakar.
- `src/lib/caisse.ts` : calculs purs de la caisse (remises, paiement mixte, Z de caisse), testés dans `caisse.test.ts`.
- `src/types/street-chicken.ts` : types partagés.
- `src/components/AdminShell.tsx` : connexion staff + navigation admin.
- `src/app/admin/caisse/page.tsx` + `src/components/caisse/` : caisse comptoir.
  - `PosTerminal` (grille, ticket, remise), `PosOptionsModal`, `PaymentModal` (paiement mixte) ;
  - `CashSessionPanels` (ouverture, Z, historique) ;
  - `PrintTickets` + `usePrintJob` : impression 80 mm via un portail `.print-root` sur `<body>` ; le CSS `@media print` de `globals.css` masque le reste.
- Notes cuisine : stockées dans `order_items.selected_options` avec le préfixe `Note : ` (pas de colonne dédiée).
- `src/lib/tables.ts` (+ tests) : statut de table **déduit des commandes** (jamais stocké), addition, répartition d'un paiement mixte sur plusieurs commandes, plan de salle.
- `src/app/admin/tables/page.tsx` + `src/components/tables/` : plan de salle, panneau de table, configuration, planche de QR codes (impression A4 via la page CSS nommée `a4`).
- `src/lib/analytics.ts` (+ tests) : calculs du dashboard (périodes en heure de Dakar, KPI, répartitions, top 10, affluence, temps moyens).
- `src/app/admin/dashboard/page.tsx` + `src/components/dashboard/` : graphiques faits main en SVG/CSS (pas de lib).
- Addition ouverte : commande sur place créée par la caisse avec `deferPayment` (payment_status `pending`), réglée ensuite depuis `/admin/tables` ; à l'encaissement, `cash_session_id` = session courante, donc elle compte dans le Z de la session d'encaissement.
- Paiement : une commande du site arrive **toujours** en `pending` (Wave / OM non vérifiés avant le Lot 4) ; c'est le staff qui confirme.

## Conventions
- Interface en français, montants en FCFA entiers.
- Toute nouvelle fonctionnalité marche dans les **deux modes** (démo et Supabase).
- Secrets uniquement dans `.env.local` (ignoré par Git) ; `.env.example` sert de modèle.

## État d'avancement
- [x] Socle (SPEC.md) : landing, menu, commande, suivi, KDS, livreurs, menu admin.
- [ ] Lot 1
  - [x] Caisse POS + Z de caisse (`/admin/caisse`), vérifiée en mode démo dans un navigateur (03/12/2026).
  - [x] Dashboard (`/admin/dashboard`) et Tables + QR codes (`/admin/tables`), relus par 3 relecteurs (calculs, sécurité, navigateur) et corrigés, vérifiés en mode démo (03/12/2026).
  - [x] Mode Supabase testé sur la vraie base (05/12/2026) : 12 tests anonymes (lecture, insertion, prix, options, zone, table, fonctions staff) et tests staff (vente, remise, paiement mixte, addition ouverte, encaissement de table, double encaissement, horodatage, clôture), plus parcours navigateur client et back-office. Bug trouvé et corrigé : la clôture de caisse était refusée par la RLS (WITH CHECK manquant).
  - [x] Sécurité : commandes lisibles par le staff seulement, prix recalculés côté serveur, transactions.
  - [ ] Mise en ligne Netlify (offre gratuite) depuis `AlsenyTECH/chicken-street` (branche `main`).
  - [ ] Impression à valider sur la vraie imprimante thermique (`@page 80mm auto` est ignoré par Chrome, le pilote impose alors son rouleau : voulu, à confirmer).
  - [ ] Contenu réel : téléphone, WhatsApp, adresse (`STREET_CHICKEN_COORDS` dans `utils.ts`, `.env`), photos et vidéos, menu et prix (puis `node scripts/generate-seed.mjs` et exécuter `seed.sql`).
- Limites connues du Lot 1 :
  - rôle `caissier` absent (Lot 2) : caisse et tables ouvertes à `admin` et `cuisine`, dashboard à `admin` ;
  - aucune limitation du nombre de commandes anonymes (spam possible via `place_online_order`) ;
  - le suivi client se rafraîchit toutes les 10 s (pas de temps réel public) ;
  - une commande sans rattachement de caisse (site) appartient au Z selon sa date de création ;
  - le dashboard ne se met pas à jour seul (bouton Actualiser) ; son top 10 est en CA « lignes » (avant remise, hors livraison) ;
  - une addition ouverte créée dans une session puis réglée dans une autre apparaît « non encaissée » dans le premier Z et encaissée dans le second.
- [ ] Lot 2 : Stocks, Livreurs avancé, RBAC + audit.
- [ ] Lot 3 : Réseaux sociaux, Promos / Fidélité, `/mon-compte`.
- [ ] Lot 4 : Wave / Orange Money / WhatsApp API.

## Sécurité
- Corrigé (migration 20261205) : commandes non lisibles publiquement (suivi par UUID via `get_order_tracking`), prix et frais recalculés côté serveur, caisse et tables en transactions avec contrôle du rôle.
- Corrigé (migration 20261204) : `ready_at` / `completed_at` posés par trigger, non falsifiables.
- Avertissements Supabase acceptés : fonctions SECURITY DEFINER appelables (voulu ; les fonctions staff vérifient `is_staff`). `is_staff` doit rester exécutable par `anon` (utilisé par les policies).
- À faire dans le dashboard Supabase : désactiver les inscriptions publiques (Authentication > Sign In / Providers > « Allow new users to sign up ») et, si disponible, la protection contre les mots de passe divulgués.
