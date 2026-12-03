# Cahier des Charges — Gestion Complète & Réseaux Sociaux — Chicken Street (Dakar)

> **Marque :** Chicken Street® — *Naan & Fried Chicken · La Street C'est Chic*  
> **Localisation :** Dakar, Sénégal (Almadies + livraison multi-zones)  
> **Devise :** FCFA (XOF)  
> **Socle existant :** Next.js (App Router, TypeScript, Tailwind CSS), Leaflet (carte Dakar), Mode Démo Local (`localStorage` + sync inter-onglets) et Supabase (PostgreSQL + Auth + Realtime).

---

## 1. Vue d'ensemble des modules à ajouter

L'objectif est de faire évoluer l'application actuelle (prise de commande client + KDS cuisine + vue livreur + CRUD menu basique) vers une **plateforme complète de gestion du restaurant et de sa communication digitale** :

| # | Module | Route Admin / Client | Objectif principal |
|---|--------|----------------------|--------------------|
| 1 | **Caisse POS & Z de Caisse** | `/admin/caisse` | Prise de commande comptoir, remises, impression ticket, clôture de caisse |
| 2 | **Dashboard Direction & Analytics** | `/admin/dashboard` | CA en direct (FCFA), canaux, marges, top produits, heures de pointe |
| 3 | **Stocks, Recettes & Fournisseurs** | `/admin/stocks` | Inventaire ingrédients/emballages, déduction auto, alertes rupture, pertes |
| 4 | **Salles, Tables & QR Codes** | `/admin/tables` | Plan de salle, additions cumulées par table, QR codes imprimables |
| 5 | **Flotte Livreurs & Zones Dakar** | `/admin/livraisons` | Annuaire livreurs, assignation, suivi cash collecté, tarifs par quartier |
| 6 | **Équipe, Rôles (RBAC) & Audit** | `/admin/equipe` | Permissions granulaires + historique des actions sensibles |
| 7 | **Fidélité, Promos & Compte Client** | `/admin/marketing` & `/mon-compte` | Codes promo, Happy Hour, points par téléphone (`+221`), historique client |
| 8 | **Gestion Réseaux Sociaux (CM)** | `/admin/reseaux` | Calendrier éditorial, création de posts/Reels/TikTok, liens trackés, API Meta/TikTok |
| 9 | **Intégrations Paiement & WhatsApp** | API Routes / Edge Functions | Webhooks Wave Business, Orange Money et alertes WhatsApp automatiques |

---

## 2. Spécification détaillée par module

### Module 1 — Caisse Comptoir (POS) & Clôture de Caisse (`/admin/caisse`)
- **Mode POS tactile comptoir :**
  - Sélection rapide des catégories et plats (1 tap = ajout au ticket, appui long ou bouton = options/sauces).
  - Recherche rapide, notes cuisine (ex. *« sans piment »*, *« bien chaud »*).
  - Application d'une remise (% ou montant fixe FCFA) ou geste commercial avec motif obligatoire.
  - **Paiement mixte :** possibilité de régler une même commande en combinant plusieurs moyens (ex. `5 000 FCFA` Wave + `3 000 FCFA` Espèces).
- **Impression Tickets (`@media print` 80mm) :**
  - Ticket client (logo Chicken Street, numéro de commande, détail, total TTC, mode de paiement, message *« La Street C'est Chic »*).
  - Bon de préparation cuisine (lisible, gros caractères, options mises en évidence).
- **Ouverture & Clôture de Caisse (Z de Caisse) :**
  - Ouverture de shift avec saisie du **fond de caisse initial** (espèces dans le tiroir).
  - Bilan de fermeture automatique ventilé par :
    - **Espèces encaissées** (hors livraisons non reversées)
    - **Wave**
    - **Orange Money**
    - **Frais de livraison** & **Remises / Annulations**
  - Saisie du montant physique compté dans le tiroir → calcul automatique de l'**écart de caisse**.
  - Export du rapport Z de Caisse en **CSV / PDF imprimable**.

---

### Module 2 — Tableau de bord Direction & Analytics (`/admin/dashboard`)
- **Indicateurs clés (KPI) filtrables** (*Aujourd'hui*, *7 derniers jours*, *Ce mois*, *Plage personnalisée*) :
  - Chiffre d'affaires total (FCFA) & évolution par rapport à la période précédente.
  - Nombre de commandes & **panier moyen** (FCFA).
  - Répartition du CA par canal : **Sur place** vs **À emporter** vs **Livraison**.
  - Répartition par mode de paiement : **Wave**, **Orange Money**, **Espèces**.
- **Analyses opérationnelles :**
  - **Top 10 des plats** (quantité vendue et CA généré).
  - **Courbe horaire d'affluence** (repérer les pics du midi et de 20h–01h à Dakar).
  - **Temps moyen de préparation** (entre `pending` et `ready` sur le KDS) et **temps moyen de livraison**.
  - **Marge brute estimée** (CA moins coût matière si fiches techniques renseignées).

---

### Module 3 — Gestion des Stocks, Fiches Techniques & Fournisseurs (`/admin/stocks`)
- **Référentiel Ingrédients & Emballages :**
  - Unité de mesure (`kg`, `g`, `L`, `pièce`, `carton`).
  - Exemples Chicken Street : *Pilons de poulet, Ailes, Filets tenders, Pâtons de naan, Cheddar, Mozzarella, Frites surgelées, Huile de friture, Boîtes Bucket, Sachets papier, Bouteilles Bissap/Soda*.
  - Prix d'achat unitaire (FCFA) et **seuil d'alerte minimum**.
- **Fiches Techniques (Recettes) :**
  - Lier chaque produit vendu aux ingrédients consommés (ex. *Bucket 10 Pièces* = 10 pièces poulet + 1 boîte bucket + 3 pots sauce).
  - **Déduction automatique du stock** à chaque commande validée.
  - **Rupture intelligente :** alerte manager quand un ingrédient passe sous le seuil, avec option de passage automatique des plats concernés en **Épuisé** sur le menu client.
- **Mouvements de stock :**
  - Entrées / Réceptions fournisseurs (avec nom du fournisseur et coût).
  - Inventaire physique (ajustement) et **Journal des pertes / casse** (péremption, erreur cuisine, repas staff).

---

### Module 4 — Gestion de Salle, Tables & QR Codes (`/admin/tables`)
- **Plan de salle interactif :**
  - Configuration du nombre de tables (ex. Salle intérieure 1–12, Terrasse Almadies 13–20).
  - Statut visuel de chaque table : **Libre**, **Occupée (commande en cours)**, **Prête à servir**, **À encaisser**.
  - **Addition ouverte par table :** possibilité d'ajouter des suppléments (boissons, desserts) sur une table déjà ouverte et d'encaisser en une seule fois à la fin du repas.
- **Générateur de QR Codes :**
  - Génération automatique d'un QR Code par table pointant vers `https://votre-domaine/?table=X`.
  - Planche d'impression prête à découper / plastifier avec le logo **Chicken Street®** et le numéro de table.

---

### Module 5 — Gestion des Livreurs, Flotte & Zones Dakar (`/admin/livraisons` étendu)
- **Annuaire Livreurs :**
  - Nom, téléphone, type d'engin (scooter/moto), statut (*Disponible*, *En course*, *Hors service*).
- **Assignation & Suivi Cash :**
  - Assigner chaque commande de livraison à un livreur précis.
  - Tableau de **réconciliation fin de service par livreur** : total des commandes livrées payées en **Espèces** que le livreur doit reverser à la caisse (avec bouton *« Cash reversé / Soldé »*).
- **Éditeur dynamique des Zones de Livraison Dakar :**
  - Interface admin pour ajouter/modifier les quartiers (*Almadies, Ngor, Mamelles, Mermoz, Plateau, Parcelles, Pikine...*), leurs rayons/coordonnées et leurs tarifs en FCFA sans modifier le code.

---

### Module 6 — Équipe, Rôles (RBAC) & Journal d'Audit (`/admin/equipe`)
- **Gestion des comptes employés :**
  - Rôles dédiés :
    - `manager` (Admin complet : tout voir, Z de caisse, prix, annulations, équipe)
    - `caissier` (Caisse POS, encaissements, tables, KDS)
    - `cuisine` (KDS uniquement + bascule rupture produit)
    - `livreur` (Ses livraisons assignées + carte GPS + confirmation livraison)
    - `community_manager` (Module Réseaux Sociaux + scènes landing page + promos)
- **Journal d'Audit (Sécurité anti-fraude) :**
  - Enregistrement automatique non modifiable de chaque action sensible : annulation de commande, remise appliquée, modification de prix, ouverture/clôture de caisse, ajustement manuel de stock (utilisateur, date/heure, ancienne/nouvelle valeur).

---

### Module 7 — Fidélité, Codes Promo & Espace Client (`/admin/marketing` & `/mon-compte`)
- **Moteur de Promotions :**
  - Codes promo (ex. `STREET10`, `ALMADIES`), réduction en `%` ou en `FCFA`, montant minimum de panier, dates de début/fin et limite d'utilisations.
  - Formules automatiques par créneau horaire (ex. *Menu Midi 12h–15h*).
- **Programme de Fidélité (par numéro de téléphone) :**
  - Cumul automatique de points à chaque commande (ex. `1 000 FCFA = 10 pts`, `500 pts = 1 Cheese Naan offert`).
- **Espace Client `/mon-compte` :**
  - Consultation rapide de ses dernières commandes par numéro de téléphone (`+221 77...`), statut en cours, solde de points fidélité et bouton **« Recommander en 1 clic »**.

---

### Module 8 — Gestion des Réseaux Sociaux du Restaurant (`/admin/reseaux`)
Module dédié pour piloter toute la visibilité digitale de **Chicken Street Dakar** au même endroit que le menu et les promotions :

1. **Comptes & Canaux gérés :**
   - **Instagram** (Posts carrés/carrousel, Reels, Stories)
   - **TikTok** (Vidéos courtes poulet crispy / coulisses cuisine)
   - **Facebook** (Page restaurant Dakar)
   - **WhatsApp Business** (Statuts quotidiens & diffusion listes clients)

2. **Calendrier Éditorial & Planification :**
   - Vue **Calendrier (Semaine / Mois)** et vue **Liste** avec statuts : `Idée / Brouillon`, `Programmé`, `Publié`, `Archivé`.
   - Création d'une publication avec :
     - Plateforme(s) cible(s) + Format (`Post`, `Reel / TikTok`, `Story`, `Statut WhatsApp`).
     - Date & heure de publication prévue (adaptées aux pics d'audience à Dakar : 11h30 avant déjeuner, 18h30 avant dîner).
     - **Produit ou Promo lié(e) :** sélectionner un plat du menu (ex. *Bucket 10 Pièces à 9 500 FCFA*) ou un code promo (`STREET10`).

3. **Studio de Création Rapide & Modèles Dakar :**
   - **Assistant de rédaction localisé :** modèles de légendes prêts à l'emploi selon l'objectif (*Lancement plat*, *Promo Week-end*, *Menu Midi*, *Livraison nocturne jusqu'à 02h*), avec émojis sobres, prix en FCFA, lien direct vers la commande et hashtags pertinents (`#ChickenStreetDakar #NaanAndFriedChicken #DakarFood #Almadies #SenegalFood`).
   - **Aperçu en direct du post** (prévisualisation format Instagram / TikTok / Story).
   - **Bibliothèque Médias unifiée :** upload et classement des photos produits, rushs vidéo `.mp4` (partagés avec la Landing Page / Reels du site !).
   - **Action immédiate sans friction :** boutons **« Copier la légende »**, **« Télécharger le visuel »** et **« Marquer comme publié »** (pour travailler dès le jour 1 même avant la validation des API Meta/TikTok).

4. **Liens Trackés & Attribution des Commandes :**
   - Génération automatique d'un lien court/UTM par publication (ex. `/?src=tiktok_bucket&promo=CHIC10`).
   - Mesure dans le dashboard du **nombre de clics**, **codes promo utilisés** et **chiffre d'affaires réel généré** par chaque post ou réseau social.

5. **Connecteurs API automatisés (Phase Production) :**
   - Architecture prête pour **Meta Graph API** (publication programmée Instagram & Facebook + récupération des statistiques vues/likes), **TikTok Content Posting API** et **WhatsApp Cloud API**.
   - Exécution des publications programmées via **Supabase Edge Functions / Cron** ou route API sécurisée.

---

### Module 9 — Intégrations Production Sénégal
- **Paiements automatiques :**
  - **Wave Business API / PayDunya :** création de session de paiement + webhook serveur pour passer automatiquement `payment_status = 'paid'`.
  - **Orange Money API / CinetPay :** génération de lien / OTP + webhook de confirmation.
- **Notifications WhatsApp Client :**
  - Envoi automatique du récapitulatif à la validation, puis alerte quand la commande passe à **Prête** ou **En route**.

---

## 3. Évolution du Schéma Base de Données (`supabase/schema.sql`)

Nouvelles tables à ajouter en complément des tables existantes (`categories`, `products`, `orders`, `order_items`, `landing_videos`, `staff_profiles`) :

- `cash_sessions` : `id, opened_by, closed_by, opened_at, closed_at, opening_cash_fcfa, expected_cash_fcfa, counted_cash_fcfa, total_wave_fcfa, total_om_fcfa, total_cash_fcfa, notes, status ['open', 'closed']`
- `ingredients` : `id, name, unit, current_stock, min_threshold, unit_cost_fcfa, supplier_name, updated_at`
- `product_recipes` : `id, product_id, ingredient_id, quantity_used`
- `stock_movements` : `id, ingredient_id, type ['purchase', 'sale', 'loss', 'adjustment'], quantity_delta, reason, created_by, created_at`
- `restaurant_tables` : `id, table_number, label, zone, capacity, status ['free', 'occupied', 'billing'], active_order_id`
- `delivery_drivers` : `id, full_name, phone, vehicle_type, is_active, created_at`
- `delivery_zones` : `id, name, center_lat, center_lng, fee_fcfa, is_active`
- `promo_codes` : `id, code, discount_type ['percent', 'fixed'], discount_value, min_order_fcfa, max_uses, current_uses, starts_at, ends_at, is_active`
- `loyalty_accounts` : `id, customer_phone, customer_name, points_balance, total_spent_fcfa, updated_at`
- `social_accounts` : `id, platform ['instagram', 'tiktok', 'facebook', 'whatsapp'], handle, is_connected, access_meta_json`
- `social_posts` : `id, title, platform ['instagram', 'tiktok', 'facebook', 'whatsapp'], format ['post', 'reel', 'story', 'status'], caption, hashtags, media_url, linked_product_id, promo_code, tracking_slug, scheduled_at, published_at, status ['draft', 'scheduled', 'published', 'failed'], clicks_count, orders_generated, revenue_fcfa, created_by, created_at`
- `audit_logs` : `id, actor_id, actor_role, action, entity_type, entity_id, details_json, created_at`

---

## 4. Proposition de découpage pour la mise en œuvre (Prochaine étape : Plan d'implémentation)

Pour garder une application propre, testable et déployable progressivement (en Mode Démo Local + compatible Supabase) :

1. **Lot 1 — Cœur Financier & Salle :**
   - Caisse POS (`/admin/caisse`) + Impression ticket 80mm + Z de Caisse
   - Dashboard Direction & Analytics (`/admin/dashboard`)
   - Gestion des Tables & Générateur QR Codes (`/admin/tables`)
2. **Lot 2 — Stocks, Équipe & Livraison avancée :**
   - Stocks, Fiches Techniques & Pertes (`/admin/stocks`)
   - Flotte Livreurs, Assignation, Cash Livreur & Zones Dakar (`/admin/livraisons`)
   - Rôles RBAC & Journal d'Audit (`/admin/equipe`)
3. **Lot 3 — Réseaux Sociaux & Fidélité :**
   - Module Réseaux Sociaux complet (`/admin/reseaux` : calendrier, studio de rédaction, bibliothèque médias, liens trackés UTM & attribution CA)
   - Codes Promo, Fidélité téléphone & Espace Client (`/admin/marketing`, `/mon-compte`)
4. **Lot 4 — Connecteurs Production Sénégal :**
   - Webhooks Wave Business / Orange Money + WhatsApp Business API + Meta/TikTok API.
