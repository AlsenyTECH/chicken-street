export type ServiceType = "dine_in" | "takeaway" | "delivery";

export type PaymentMethod = "cash" | "wave" | "orange_money";

/** Moyen enregistré sur la commande : "mixed" quand plusieurs moyens sont combinés (caisse). */
export type OrderPaymentMethod = PaymentMethod | "mixed";

export type PaymentStatus = "pending" | "paid";

/** Origine de la commande : site client ou caisse comptoir. */
export type OrderSource = "online" | "pos";

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "delivering"
  | "completed"
  | "cancelled";

export type StaffRole = "admin" | "cuisine" | "livreur";

export interface ProductOptionChoice {
  label: string;
  price_delta: number;
}

export interface ProductOptionGroup {
  id: string;
  label: string;
  type: "single" | "multiple";
  required?: boolean;
  choices: ProductOptionChoice[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  display_order: number;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_fcfa: number;
  image_url: string;
  is_available: boolean;
  is_featured?: boolean;
  prep_time_min?: number;
  options_json: ProductOptionGroup[];
}

export interface SelectedOptionMap {
  [groupId: string]: string[];
}

export interface CartItem {
  cartItemId: string;
  product: Product;
  quantity: number;
  selectedOptions: SelectedOptionMap;
  unitPriceFcfa: number;
  optionsSummary: string[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price_fcfa: number;
  selected_options: string[];
}

export interface Order {
  id: string;
  order_number: string;
  service_type: ServiceType;
  table_number: number | null;
  pickup_time?: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address_text: string | null;
  delivery_landmark: string | null;
  delivery_lat: number | null;
  delivery_lng: number | null;
  delivery_fee_fcfa: number;
  payment_method: OrderPaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  notes?: string | null;
  total_fcfa: number;
  created_at: string;
  items: OrderItem[];
  /** Absent sur les anciennes commandes : considérées comme "online". */
  source?: OrderSource;
  discount_fcfa?: number;
  discount_reason?: string | null;
  /** Détail des encaissements (paiement mixte). Absent : un seul moyen, payment_method. */
  payments?: OrderPayment[];
  cash_session_id?: string | null;
  /** Passage à "ready" (KDS) : sert au temps moyen de préparation. */
  ready_at?: string | null;
  /** Passage à "completed" (servie / livrée) : sert au temps moyen de livraison. */
  completed_at?: string | null;
}

/** Table de la salle. Son statut n'est pas stocké : il est déduit des commandes (lib/tables.ts). */
export interface RestaurantTable {
  id: string;
  table_number: number;
  label: string;
  zone: string;
  capacity: number;
  is_active: boolean;
}

export type TableStatus = "free" | "occupied" | "ready" | "billing";

export interface OrderPayment {
  method: PaymentMethod;
  amount_fcfa: number;
}

export type CashSessionStatus = "open" | "closed";

export interface CashSession {
  id: string;
  opened_by: string;
  closed_by: string | null;
  opened_at: string;
  closed_at: string | null;
  opening_cash_fcfa: number;
  expected_cash_fcfa: number | null;
  counted_cash_fcfa: number | null;
  total_cash_fcfa: number | null;
  total_wave_fcfa: number | null;
  total_om_fcfa: number | null;
  notes: string | null;
  status: CashSessionStatus;
}

export interface LandingVideo {
  id: string;
  title: string;
  subtitle: string;
  video_url: string;
  thumbnail_url: string;
  badge?: string;
  price_tag?: string;
  highlight_tags?: string[];
  accent_scheme?: "amber" | "crimson" | "gold";
  section: "hero" | "reels";
  display_order: number;
  is_active: boolean;
}

export interface DakarNeighborhood {
  name: string;
  lat: number;
  lng: number;
  feeFcfa: number;
}
