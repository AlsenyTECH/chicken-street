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
  - **Mode Supabase** (clés dans `.env.local`) : PostgreSQL, Auth, Realtime. Schéma : `supabase/schema.sql`, puis les migrations de `supabase/migrations/` dans l'ordre (ré-exécutables).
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

## Conventions
- Interface en français, montants en FCFA entiers.
- Toute nouvelle fonctionnalité marche dans les **deux modes** (démo et Supabase).
- Secrets uniquement dans `.env.local` (ignoré par Git) ; `.env.example` sert de modèle.

## État d'avancement
- [x] Socle (SPEC.md) : landing, menu, commande, suivi, KDS, livreurs, menu admin.
- [ ] Lot 1
  - [x] Caisse POS + Z de caisse (`/admin/caisse`), vérifiée en mode démo dans un navigateur (03/12/2026).
  - [ ] Mode Supabase de la caisse : migration `20261203_caisse_pos.sql` écrite, **pas encore testée sur une vraie base**.
  - [ ] Dashboard (`/admin/dashboard`).
  - [ ] Tables + QR codes (`/admin/tables`).
- Limites connues de la caisse :
  - en mode Supabase, commande + lignes + paiements = 3 insertions hors transaction (à passer en fonction RPC) ;
  - rôle `caissier` absent (Lot 2) : caisse ouverte à `admin` et `cuisine` ;
  - une commande appartient au Z selon sa date de création, pas sa date d'encaissement : une livraison soldée le lendemain n'apparaît pas dans le Z du lendemain.
- [ ] Lot 2 : Stocks, Livreurs avancé, RBAC + audit.
- [ ] Lot 3 : Réseaux sociaux, Promos / Fidélité, `/mon-compte`.
- [ ] Lot 4 : Wave / Orange Money / WhatsApp API.

## Sécurité : à corriger avant toute mise en ligne avec de vrais clients
- `orders` / `order_items` sont lisibles par tous (`USING (true)`) : n'importe qui avec la clé publique liste noms, téléphones et GPS. Remplacer par une fonction RPC qui renvoie une seule commande par identifiant.
- Le total est calculé par le navigateur et inséré tel quel : le recalculer côté serveur (trigger sur `order_items` + prix de `products`), sinon le Z de caisse peut être faussé.
