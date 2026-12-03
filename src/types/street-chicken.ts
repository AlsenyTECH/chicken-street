export type ServiceType = "dine_in" | "takeaway" | "delivery";

export type PaymentMethod = "cash" | "wave" | "orange_money";

export type PaymentStatus = "pending" | "paid";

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
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  notes?: string | null;
  total_fcfa: number;
  created_at: string;
  items: OrderItem[];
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
