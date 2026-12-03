import {
  Category,
  DakarNeighborhood,
  LandingVideo,
  Order,
  Product,
} from "@/types/street-chicken";

export const DAKAR_NEIGHBORHOODS: DakarNeighborhood[] = [
  { name: "Almadies", lat: 14.7456, lng: -17.5142, feeFcfa: 500 },
  { name: "Ngor", lat: 14.7489, lng: -17.5149, feeFcfa: 500 },
  { name: "Les Mamelles", lat: 14.7252, lng: -17.5023, feeFcfa: 1000 },
  { name: "Ouakam", lat: 14.7204, lng: -17.4889, feeFcfa: 1000 },
  { name: "Mermoz / Pyrotechnie", lat: 14.7068, lng: -17.4754, feeFcfa: 1000 },
  { name: "Sacré-Cœur 3", lat: 14.7167, lng: -17.4677, feeFcfa: 1000 },
  { name: "Yoff Virage", lat: 14.7565, lng: -17.4932, feeFcfa: 1000 },
  { name: "Fann Résidence / Point E", lat: 14.6961, lng: -17.4628, feeFcfa: 1500 },
  { name: "Liberté 6", lat: 14.7219, lng: -17.4562, feeFcfa: 1500 },
  { name: "Dakar Plateau", lat: 14.6698, lng: -17.4381, feeFcfa: 1500 },
  { name: "Médina", lat: 14.6812, lng: -17.4487, feeFcfa: 1500 },
  { name: "Parcelles Assainies", lat: 14.7634, lng: -17.4418, feeFcfa: 2000 },
  { name: "Hann Maristes", lat: 14.7379, lng: -17.4317, feeFcfa: 2000 },
];

export const DEMO_CATEGORIES: Category[] = [
  {
    id: "11111111-1111-1111-1111-111111111101",
    name: "Naans Garnis",
    slug: "naans",
    display_order: 1,
  },
  {
    id: "11111111-1111-1111-1111-111111111102",
    name: "Buckets & Tenders",
    slug: "buckets",
    display_order: 2,
  },
  {
    id: "11111111-1111-1111-1111-111111111103",
    name: "Hot Wings",
    slug: "wings",
    display_order: 3,
  },
  {
    id: "11111111-1111-1111-1111-111111111104",
    name: "Burgers Poulet",
    slug: "burgers",
    display_order: 4,
  },
  {
    id: "11111111-1111-1111-1111-111111111105",
    name: "Menus à Partager",
    slug: "menus",
    display_order: 5,
  },
  {
    id: "11111111-1111-1111-1111-111111111106",
    name: "Boissons & Sauces",
    slug: "boissons",
    display_order: 6,
  },
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: "22222222-2222-2222-2222-222222222201",
    category_id: "11111111-1111-1111-1111-111111111101",
    name: "Cheese Naan Tenders Croustillant",
    description:
      "Pain naan chaud garni de fromage fondant, aiguillettes de poulet crispy, salade fraîche, oignons rouges et sauce maison.",
    price_fcfa: 4200,
    image_url:
      "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: true,
    prep_time_min: 12,
    options_json: [
      {
        id: "size",
        label: "Formule",
        type: "single",
        required: true,
        choices: [
          { label: "Naan seul", price_delta: 0 },
          { label: "Menu (+ Frites & Boisson)", price_delta: 1400 },
        ],
      },
      {
        id: "sauces",
        label: "Sauces",
        type: "multiple",
        choices: [
          { label: "Sauce Street Maison", price_delta: 0 },
          { label: "Algérienne", price_delta: 0 },
          { label: "Fromagère", price_delta: 0 },
          { label: "Piment Kani", price_delta: 0 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222202",
    category_id: "11111111-1111-1111-1111-111111111101",
    name: "Naan Poulet Tandoori & Cheddar",
    description:
      "Naan boulanger cuit minute, émincé de poulet mariné aux épices tandoori, cheddar affiné et sauce blanche menthe-ail.",
    price_fcfa: 4500,
    image_url:
      "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: true,
    prep_time_min: 13,
    options_json: [
      {
        id: "size",
        label: "Formule",
        type: "single",
        required: true,
        choices: [
          { label: "Naan seul", price_delta: 0 },
          { label: "Menu (+ Frites & Boisson)", price_delta: 1400 },
        ],
      },
      {
        id: "extras",
        label: "Suppléments",
        type: "multiple",
        choices: [
          { label: "Double Fromage dans le Naan", price_delta: 700 },
          { label: "Extra Poulet", price_delta: 1000 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222203",
    category_id: "11111111-1111-1111-1111-111111111102",
    name: "Bucket Chicken Street (10 Pièces)",
    description:
      "10 pièces de poulet frit marinées 24h aux épices maison, panure dorée ultra-croustillante et 3 sauces au choix.",
    price_fcfa: 9500,
    image_url:
      "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: true,
    prep_time_min: 14,
    options_json: [
      {
        id: "marinade",
        label: "Recette",
        type: "single",
        required: true,
        choices: [
          { label: "Original Croustillant", price_delta: 0 },
          { label: "Spicy Dakar", price_delta: 0 },
          { label: "Mixte (5 Original + 5 Spicy)", price_delta: 0 },
        ],
      },
      {
        id: "extras",
        label: "Accompagnements",
        type: "multiple",
        choices: [
          { label: "Grande Portion Frites Cajun", price_delta: 1200 },
          { label: "Coleslaw Frais", price_delta: 800 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222204",
    category_id: "11111111-1111-1111-1111-111111111102",
    name: "Box 6 Tenders Croustillants",
    description:
      "6 aiguillettes de filet de poulet tendres à l'intérieur, panure croustillante, frites maison et 2 sauces.",
    price_fcfa: 4500,
    image_url:
      "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: false,
    prep_time_min: 10,
    options_json: [
      {
        id: "size",
        label: "Formule",
        type: "single",
        required: true,
        choices: [
          { label: "Box Tenders + Frites", price_delta: 0 },
          { label: "Menu (+ Boisson fraîche)", price_delta: 1000 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222205",
    category_id: "11111111-1111-1111-1111-111111111103",
    name: "8 Hot Wings BBQ Miel",
    description:
      "8 ailes de poulet frites puis laquées au miel et sauce barbecue fumée, graines de sésame grillées.",
    price_fcfa: 4200,
    image_url:
      "https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: true,
    prep_time_min: 12,
    options_json: [
      {
        id: "glaze",
        label: "Glaçage",
        type: "single",
        required: true,
        choices: [
          { label: "BBQ Miel", price_delta: 0 },
          { label: "Spicy Dakar", price_delta: 0 },
          { label: "Ail & Parmesan", price_delta: 400 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222206",
    category_id: "11111111-1111-1111-1111-111111111104",
    name: "Street Crispy Chicken Burger",
    description:
      "Filet de poulet pané minute, cheddar fondant, pickles, laitue croquante et sauce Street dans un bun brioché toasté.",
    price_fcfa: 3800,
    image_url:
      "https://images.unsplash.com/photo-1615557960916-5f4791effe9d?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: false,
    prep_time_min: 11,
    options_json: [
      {
        id: "size",
        label: "Formule",
        type: "single",
        required: true,
        choices: [
          { label: "Burger seul", price_delta: 0 },
          { label: "Menu (+ Frites & Boisson)", price_delta: 1400 },
        ],
      },
      {
        id: "extras",
        label: "Suppléments",
        type: "multiple",
        choices: [
          { label: "Double Filet Crispy", price_delta: 1200 },
          { label: "Extra Cheddar", price_delta: 500 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222207",
    category_id: "11111111-1111-1111-1111-111111111105",
    name: "Menu Duo Naan & Tenders (2 Pers.)",
    description:
      "2 Cheese Naans Crispy + 6 Tenders + 2 Frites Cajun + 2 Boissons au choix.",
    price_fcfa: 11000,
    image_url:
      "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: true,
    prep_time_min: 16,
    options_json: [
      {
        id: "boissons",
        label: "Boissons incluses",
        type: "single",
        required: true,
        choices: [
          { label: "2x Bissap Glacé Maison", price_delta: 0 },
          { label: "2x Coca-Cola", price_delta: 0 },
          { label: "1 Bissap + 1 Gingembre", price_delta: 0 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222208",
    category_id: "11111111-1111-1111-1111-111111111105",
    name: "Bucket Teranga Family (4 Pers.)",
    description:
      "16 pièces poulet & tenders + 10 Hot Wings + 4 Frites + 2 Cheese Naans Nature + 1 Bouteille 1.5L.",
    price_fcfa: 19500,
    image_url:
      "https://images.unsplash.com/photo-1513639776629-7b61b0ac49cb?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: false,
    prep_time_min: 20,
    options_json: [
      {
        id: "boissons",
        label: "Bouteille 1.5L",
        type: "single",
        required: true,
        choices: [
          { label: "Coca-Cola 1.5L", price_delta: 0 },
          { label: "Sprite 1.5L", price_delta: 0 },
          { label: "Bissap Maison 1L", price_delta: 0 },
        ],
      },
    ],
  },
  {
    id: "22222222-2222-2222-2222-222222222209",
    category_id: "11111111-1111-1111-1111-111111111106",
    name: "Jus de Bissap Menthe Glacé (50cl)",
    description:
      "Infusion artisanale de fleurs d'hibiscus, menthe fraîche et pointe de vanille.",
    price_fcfa: 1200,
    image_url:
      "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: false,
    prep_time_min: 2,
    options_json: [],
  },
  {
    id: "22222222-2222-2222-2222-222222222210",
    category_id: "11111111-1111-1111-1111-111111111106",
    name: "Jus de Gingembre Ananas (50cl)",
    description:
      "Gingembre frais pressé à froid, pur jus d'ananas et citron vert.",
    price_fcfa: 1200,
    image_url:
      "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=80",
    is_available: true,
    is_featured: false,
    prep_time_min: 2,
    options_json: [],
  },
];

export const DEMO_VIDEOS: LandingVideo[] = [
  {
    id: "33333333-3333-3333-3333-333333333301",
    title: "Naan & Fried Chicken — Dakar",
    subtitle: "La Street C'est Chic aux Almadies.",
    video_url: "",
    thumbnail_url:
      "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=1400&q=80",
    section: "hero",
    display_order: 1,
    is_active: true,
  },
  {
    id: "33333333-3333-3333-3333-333333333302",
    title: "Cheese Naan Tenders",
    subtitle: "Naan chaud fromage fondant & tenders croustillants",
    video_url: "",
    thumbnail_url:
      "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80",
    price_tag: "4 200 FCFA",
    section: "reels",
    display_order: 1,
    is_active: true,
  },
  {
    id: "33333333-3333-3333-3333-333333333303",
    title: "Bucket 10 Pièces",
    subtitle: "Poulet mariné 24h, panure dorée & 3 sauces",
    video_url: "",
    thumbnail_url:
      "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80",
    price_tag: "9 500 FCFA",
    section: "reels",
    display_order: 2,
    is_active: true,
  },
  {
    id: "33333333-3333-3333-3333-333333333304",
    title: "Hot Wings BBQ Miel",
    subtitle: "8 ailes laquées miel-barbecue & sésame grillé",
    video_url: "",
    thumbnail_url:
      "https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80",
    price_tag: "4 200 FCFA",
    section: "reels",
    display_order: 3,
    is_active: true,
  },
  {
    id: "33333333-3333-3333-3333-333333333305",
    title: "Box 6 Tenders",
    subtitle: "Aiguillettes crispy, frites cajun & sauces",
    video_url: "",
    thumbnail_url:
      "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80",
    price_tag: "4 500 FCFA",
    section: "reels",
    display_order: 4,
    is_active: true,
  },
];

const now = Date.now();

export const DEMO_ORDERS: Order[] = [
  {
    id: "stc-1042",
    order_number: "STC-1042",
    service_type: "dine_in",
    table_number: 5,
    customer_name: "Table 5",
    customer_phone: "",
    delivery_address_text: null,
    delivery_landmark: null,
    delivery_lat: null,
    delivery_lng: null,
    delivery_fee_fcfa: 0,
    payment_method: "wave",
    payment_status: "paid",
    order_status: "preparing",
    total_fcfa: 8700,
    created_at: new Date(now - 6 * 60 * 1000).toISOString(),
    items: [
      {
        id: "oi-1",
        order_id: "stc-1042",
        product_id: "22222222-2222-2222-2222-222222222201",
        product_name: "Cheese Naan Tenders Croustillant",
        quantity: 1,
        unit_price_fcfa: 4200,
        selected_options: ["Naan seul", "Sauce Street Maison"],
      },
      {
        id: "oi-2",
        order_id: "stc-1042",
        product_id: "22222222-2222-2222-2222-222222222204",
        product_name: "Box 6 Tenders Croustillants",
        quantity: 1,
        unit_price_fcfa: 4500,
        selected_options: ["Box Tenders + Frites"],
      },
    ],
  },
  {
    id: "stc-1043",
    order_number: "STC-1043",
    service_type: "delivery",
    table_number: null,
    customer_name: "Aïssatou Ndiaye",
    customer_phone: "+221 78 321 44 55",
    delivery_address_text: "Mermoz / Pyrotechnie",
    delivery_landmark: "Immeuble beige en face de la Pharmacie Mermoz, 2e étage",
    delivery_lat: 14.7068,
    delivery_lng: -17.4754,
    delivery_fee_fcfa: 1000,
    payment_method: "orange_money",
    payment_status: "paid",
    order_status: "ready",
    total_fcfa: 12000,
    created_at: new Date(now - 11 * 60 * 1000).toISOString(),
    items: [
      {
        id: "oi-3",
        order_id: "stc-1043",
        product_id: "22222222-2222-2222-2222-222222222207",
        product_name: "Menu Duo Naan & Tenders (2 Pers.)",
        quantity: 1,
        unit_price_fcfa: 11000,
        selected_options: ["2x Bissap Glacé Maison"],
      },
    ],
  },
  {
    id: "stc-1044",
    order_number: "STC-1044",
    service_type: "delivery",
    table_number: null,
    customer_name: "Cheikh Fall",
    customer_phone: "+221 76 908 11 23",
    delivery_address_text: "Almadies",
    delivery_landmark: "Villa 14 derrière King Fahd Palace, portail noir",
    delivery_lat: 14.7492,
    delivery_lng: -17.5218,
    delivery_fee_fcfa: 500,
    payment_method: "cash",
    payment_status: "pending",
    order_status: "delivering",
    total_fcfa: 11200,
    created_at: new Date(now - 18 * 60 * 1000).toISOString(),
    items: [
      {
        id: "oi-4",
        order_id: "stc-1044",
        product_id: "22222222-2222-2222-2222-222222222203",
        product_name: "Bucket Chicken Street (10 Pièces)",
        quantity: 1,
        unit_price_fcfa: 9500,
        selected_options: ["Spicy Dakar"],
      },
      {
        id: "oi-5",
        order_id: "stc-1044",
        product_id: "22222222-2222-2222-2222-222222222209",
        product_name: "Jus de Bissap Menthe Glacé (50cl)",
        quantity: 1,
        unit_price_fcfa: 1200,
        selected_options: [],
      },
    ],
  },
  {
    id: "stc-1045",
    order_number: "STC-1045",
    service_type: "takeaway",
    table_number: null,
    pickup_time: "Dans 15 min",
    customer_name: "Fatou",
    customer_phone: "",
    delivery_address_text: null,
    delivery_landmark: null,
    delivery_lat: null,
    delivery_lng: null,
    delivery_fee_fcfa: 0,
    payment_method: "cash",
    payment_status: "pending",
    order_status: "pending",
    total_fcfa: 8400,
    created_at: new Date(now - 2 * 60 * 1000).toISOString(),
    items: [
      {
        id: "oi-6",
        order_id: "stc-1045",
        product_id: "22222222-2222-2222-2222-222222222205",
        product_name: "8 Hot Wings BBQ Miel",
        quantity: 1,
        unit_price_fcfa: 4200,
        selected_options: ["BBQ Miel"],
      },
      {
        id: "oi-7",
        order_id: "stc-1045",
        product_id: "22222222-2222-2222-2222-222222222201",
        product_name: "Cheese Naan Tenders Croustillant",
        quantity: 1,
        unit_price_fcfa: 4200,
        selected_options: ["Naan seul"],
      },
    ],
  },
];
