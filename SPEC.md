# Cahier des Charges Technique — Guilice (Fast-Food Dakar)

## 1. Vision & Positionnement
Application web full-stack mobile-first pour **Guilice**, un restaurant fast-food moderne à Dakar (Sénégal), gérant trois canaux : **Sur place**, **À emporter** et **Livraison**.
- **Devise :** FCFA (XOF).
- **Identité visuelle :** Moderne, appétissante, dynamique (palette : Noir profond `#0F0F0F`, Orange/Ambre gourmand `#F97316`, Rouge piment `#EF4444`, Blanc cassé `#FAFAFA`).

## 2. Stack Technique
- **Frontend :** Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide Icons, Framer Motion (animations fluides).
- **Backend & BDD :** Supabase (PostgreSQL, Auth pour le staff/admin, Supabase Realtime pour le suivi live des commandes).
- **Cartographie :** `react-leaflet` + `leaflet` (tuiles OpenStreetMap) pour la sélection exacte du point de livraison par GPS ou déplacement de marqueur sur Dakar.

## 3. Modules & Fonctionnalités

### A. Landing Page Immersive & Vidéos (`/`)
- **Hero Section Vidéo :** Arrière-plan vidéo plein écran (autoplay, muted, loop, playsInline) mettant en valeur la préparation des burgers, tacos, poulet croustillant et frites de Guilice, avec bouton CTA direct « Commander maintenant ».
- **Section "L'Expérience Guilice" :** Galerie vidéo courte (format vertical/reels montés) présentant les menus stars, l'ambiance du restaurant et la rapidité de service (avec lecteur vidéo optimisé et fallback image).
- **Menu Interactif & Filtres :** Catégories (Burgers, Tacos, Poulet, Menus Combos, Boissons, Desserts), recherche rapide, personnalisation (suppléments, sauces, taille menu).
- **Infos Pratiques Dakar :** Horaires d'ouverture, localisation du restaurant à Dakar, bouton d'accès rapide.

### B. Tunnel de Commande Multi-Canal (`/commander` ou tiroir panier)
Le client choisit obligatoirement son mode de service :
1. **Sur place :** Sélection du numéro de table (ou détection automatique via paramètre URL `?table=5` pour les QR codes posés sur les tables).
2. **À emporter :** Choix de l'heure de retrait estimée + nom/téléphone.
3. **Livraison (Expérience type Yango) :**
   - Bouton **"Utiliser ma position GPS actuelle"** (API `navigator.geolocation`) qui centre la carte interactive sur le client.
   - Possibilité de déplacer manuellement le marqueur (pin) sur la carte de Dakar pour une précision au mètre près.
   - Champ complémentaire (Quartier ex: Almadies, Plateau, Mermoz, Parcelles... + repère visuel ex: "En face de la pharmacie X").
   - Calcul automatique des frais de livraison selon la zone/distance depuis le restaurant.

### C. Choix du Mode de Paiement (Par le client)
Le client choisit librement parmi :
- **Espèces** (à la livraison ou au comptoir).
- **Wave Mobile Money** (affichage du lien de paiement / QR Wave ou saisie du numéro + architecture prête pour API Wave Business / PayDunya).
- **Orange Money** (code USSD / lien de paiement + architecture prête pour API OM / CinetPay).
- **Option Confirmation WhatsApp :** Bouton permettant d'envoyer le récapitulatif formaté de la commande sur le WhatsApp du restaurant en plus de l'enregistrement en base.

### D. Suivi de Commande Client (`/suivi/[orderId]`)
- Barre de progression en temps réel (Supabase Realtime) : `Reçue` -> `En préparation` -> `Prête / En route` -> `Livrée / Servie`.

### E. Espace Administration, Cuisine & Livreur (`/admin`)
Protégé par authentification Supabase Auth (rôles : `admin`, `cuisine`, `livreur`) :
1. **Écran Cuisine / Caisse (KDS - Kitchen Display System) :**
   - Réception sonore et visuelle en temps réel des nouvelles commandes avec badge distinctif (`SUR PLACE - Table X`, `À EMPORTER`, `LIVRAISON`).
   - Changement de statut en 1 clic.
2. **Interface Livreur (`/admin/livraisons`) :**
   - Liste des commandes en livraison avec téléphone du client (bouton appel direct + bouton WhatsApp).
   - **Carte intégrée & Navigation GPS :** Affiche la position exacte du client (coordonnées lat/lng enregistrées lors de la commande) avec bouton **"Ouvrir l'itinéraire GPS"** (ouvre directement Google Maps / Apple Plans / Waze en mode navigation vers les coordonnées exactes `lat,lng` comme sur Yango).
3. **Gestion du Menu & Vidéos (`/admin/menu`) :**
   - CRUD complet : ajouter/modifier/masquer un plat, changer les prix en FCFA, gérer la disponibilité (en stock / épuisé), uploader les vidéos de la landing page.

## 4. Schéma de Base de Données (Supabase SQL)
Créer un fichier `supabase/schema.sql` contenant :
- `categories` (id, name, slug, display_order)
- `products` (id, category_id, name, description, price_fcfa, image_url, is_available, options_json)
- `orders` (id, order_number, service_type ['dine_in', 'takeaway', 'delivery'], table_number, customer_name, customer_phone, delivery_address_text, delivery_landmark, delivery_lat, delivery_lng, delivery_fee_fcfa, payment_method ['cash', 'wave', 'orange_money'], payment_status ['pending', 'paid'], order_status ['pending', 'preparing', 'ready', 'delivering', 'completed', 'cancelled'], total_fcfa, created_at)
- `order_items` (id, order_id, product_id, quantity, unit_price_fcfa, selected_options)
- `landing_videos` (id, title, video_url, thumbnail_url, section ['hero', 'reels'], is_active)