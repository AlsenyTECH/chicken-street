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
  - **Mode Supabase** (clés dans `.env.local`) : PostgreSQL, Auth, Realtime. Schéma : `supabase/schema.sql`.
- Next 16 diffère de Next 14 : lire `node_modules/next/dist/docs/` avant d'écrire du code (voir `AGENTS.md`).

## Commandes
- `npm run dev` : serveur de développement (http://localhost:3000, back-office sur `/admin`).
- `npm run build` : build de production.
- `npm run lint` : ESLint.
- `npx tsc --noEmit` : vérification des types.

## Organisation
- `src/lib/store.tsx` : contexte React unique (état, actions, persistance démo / Supabase).
- `src/lib/demo-data.ts` : données de démo. `src/lib/utils.ts` : formatage FCFA, frais de livraison Dakar.
- `src/types/street-chicken.ts` : types partagés.
- `src/components/AdminShell.tsx` : connexion staff + navigation admin.

## Conventions
- Interface en français, montants en FCFA entiers.
- Toute nouvelle fonctionnalité marche dans les **deux modes** (démo et Supabase).
- Secrets uniquement dans `.env.local` (ignoré par Git) ; `.env.example` sert de modèle.

## État d'avancement
- [x] Socle (SPEC.md) : landing, menu, commande, suivi, KDS, livreurs, menu admin.
- [ ] Lot 1 : Caisse POS + Z de caisse (`/admin/caisse`), Dashboard, Tables + QR codes.
- [ ] Lot 2 : Stocks, Livreurs avancé, RBAC + audit.
- [ ] Lot 3 : Réseaux sociaux, Promos / Fidélité, `/mon-compte`.
- [ ] Lot 4 : Wave / Orange Money / WhatsApp API.
