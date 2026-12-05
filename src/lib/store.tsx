"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CartItem,
  CashSession,
  Category,
  LandingVideo,
  Order,
  OrderStatus,
  PaymentMethod,
  OrderPayment,
  PaymentStatus,
  Product,
  RestaurantTable,
  SelectedOptionMap,
  ServiceType,
  StaffRole,
} from "@/types/street-chicken";
import {
  DEMO_CATEGORIES,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_VIDEOS,
} from "@/lib/demo-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  calculateDakarDeliveryFee,
  STREET_CHICKEN_COORDS,
} from "@/lib/utils";
import {
  buildPosOrder,
  closeSessionWithReport,
  computeZReport,
  isOrderInSession,
  PaymentSettlement,
  PosOrderInput,
  ZReport,
} from "@/lib/caisse";
import {
  buildDefaultTables,
  getTableOpenOrders,
  settleTable,
  validateTable,
} from "@/lib/tables";

/** Commandes avec leurs lignes et leurs encaissements (order_payments). */
const ORDER_SELECT = "*, items:order_items(*), payments:order_payments(method, amount_fcfa)";

/** Réponse des fonctions SQL place_online_order / create_pos_order. */
interface ServerOrderResult {
  id: string;
  order_number: string;
  created_at: string;
  total_fcfa: number;
  delivery_fee_fcfa?: number;
  discount_fcfa?: number;
  payment_method?: Order["payment_method"];
  items: {
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price_fcfa: number;
    selected_options: string[];
  }[];
}

/** PostgREST renvoie au plus 1000 lignes par requête. */
const PAGE_SIZE = 1000;

/**
 * Lit toutes les pages d'une requête de commandes.
 * `page(from, to)` construit la requête pour les lignes [from, to].
 */
async function fetchAllOrderPages(
  page: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
): Promise<Order[]> {
  const all: Order[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new CaisseError(`Lecture des commandes impossible : ${error.message}`);
    all.push(...((data ?? []) as Order[]));
    if (!data || data.length < PAGE_SIZE) return all;
  }
}

const STORAGE_KEYS = {
  cashSessions: "street_chicken_cash_sessions_v1",
  tables: "street_chicken_tables_v1",
  cart: "street_chicken_cart_v1",
  products: "street_chicken_products_v1",
  categories: "street_chicken_categories_v1",
  videos: "street_chicken_videos_v1",
  orders: "street_chicken_orders_v1",
  staffRole: "street_chicken_staff_role_v1",
  serviceConfig: "street_chicken_service_v1",
};

export interface ServiceConfig {
  serviceType: ServiceType;
  tableNumber: number;
  pickupTime: string;
  customerName: string;
  customerPhone: string;
  deliveryAddressText: string;
  deliveryLandmark: string;
  deliveryLat: number;
  deliveryLng: number;
  notes: string;
}

const DEFAULT_SERVICE_CONFIG: ServiceConfig = {
  serviceType: "delivery",
  tableNumber: 1,
  pickupTime: "Dès que possible (15 min)",
  customerName: "",
  customerPhone: "",
  deliveryAddressText: "Almadies",
  deliveryLandmark: "",
  deliveryLat: STREET_CHICKEN_COORDS.lat,
  deliveryLng: STREET_CHICKEN_COORDS.lng,
  notes: "",
};

interface CreateOrderInput {
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
}

interface StreetChickenContextValue {
  isDemoMode: boolean;
  isHydrated: boolean;
  categories: Category[];
  products: Product[];
  videos: LandingVideo[];
  orders: Order[];
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  deliveryQuote: { distanceKm: number; feeFcfa: number; zoneLabel: string };
  cartTotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  serviceConfig: ServiceConfig;
  updateServiceConfig: (patch: Partial<ServiceConfig>) => void;
  setTableFromUrl: (table: number) => void;
  addToCart: (
    product: Product,
    quantity: number,
    selectedOptions: SelectedOptionMap
  ) => void;
  updateCartItemQuantity: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  placeOrder: (input: CreateOrderInput) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updatePaymentStatus: (orderId: string, status: PaymentStatus) => Promise<void>;
  getOrderById: (orderId: string) => Order | undefined;
  upsertProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  toggleProductAvailability: (productId: string) => Promise<void>;
  upsertVideo: (video: LandingVideo) => Promise<void>;
  deleteVideo: (videoId: string) => Promise<void>;
  resetDemoData: () => void;
  staffRole: StaffRole | null;
  setStaffRole: (role: StaffRole | null) => void;
  /** Recharge les données depuis Supabase (ex. après connexion du staff). */
  reloadData: () => Promise<void>;
  // Caisse POS
  cashSessions: CashSession[];
  currentCashSession: CashSession | null;
  openCashSession: (openingCashFcfa: number) => Promise<CashSession>;
  placePosOrder: (
    input: PosOrderInput
  ) => Promise<{ order: Order; settlement: PaymentSettlement }>;
  /** Toutes les commandes d'une session (requête dédiée en mode Supabase). */
  fetchSessionOrders: (session: CashSession) => Promise<Order[]>;
  closeCashSession: (
    countedCashFcfa: number,
    notes: string
  ) => Promise<{ session: CashSession; report: ZReport }>;
  // Salle & tables
  tables: RestaurantTable[];
  upsertTable: (table: RestaurantTable) => Promise<void>;
  deleteTable: (tableId: string) => Promise<void>;
  /** Encaisse toute l'addition ouverte d'une table (paiement mixte possible). */
  settleTableBill: (
    tableNumber: number,
    tendered: OrderPayment[]
  ) => Promise<{ settlement: PaymentSettlement; dueFcfa: number; orders: Order[] }>;
  /**
   * Suivi client d'UNE commande. En mode Supabase, passe par la fonction
   * get_order_tracking (les commandes ne sont plus lisibles publiquement).
   */
  fetchTrackedOrder: (orderId: string) => Promise<Order | null>;
  // Dashboard
  /** Commandes créées dans [fromIso, toIso[ (requête dédiée en mode Supabase). */
  fetchOrdersBetween: (fromIso: string, toIso: string) => Promise<Order[]>;
}

/** Erreur métier de la caisse, affichable telle quelle à l'utilisateur. */
export class CaisseError extends Error {}

const StreetChickenContext = createContext<StreetChickenContextValue | null>(
  null
);

export function computeUnitPriceAndSummary(
  product: Product,
  selectedOptions: SelectedOptionMap
): { unitPriceFcfa: number; optionsSummary: string[] } {
  let delta = 0;
  const summary: string[] = [];

  for (const group of product.options_json) {
    const chosen = selectedOptions[group.id] || [];
    for (const label of chosen) {
      const choice = group.choices.find((c) => c.label === label);
      if (choice) {
        delta += choice.price_delta;
        summary.push(choice.label);
      }
    }
  }

  return {
    unitPriceFcfa: Math.max(100, product.price_fcfa + delta),
    optionsSummary: summary,
  };
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private mode
  }
}

export function StreetChickenProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isDemoMode = !isSupabaseConfigured();
  const [isHydrated, setIsHydrated] = useState(false);
  const [categories, setCategories] = useState<Category[]>(DEMO_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [videos, setVideos] = useState<LandingVideo[]>(DEMO_VIDEOS);
  const [orders, setOrders] = useState<Order[]>(DEMO_ORDERS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [serviceConfig, setServiceConfig] = useState<ServiceConfig>(
    DEFAULT_SERVICE_CONFIG
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [staffRole, setStaffRoleState] = useState<StaffRole | null>(null);
  const [cashSessions, setCashSessions] = useState<CashSession[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>(buildDefaultTables);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const broadcastSync = useCallback((type: string) => {
    if (channelRef.current) {
      channelRef.current.postMessage({ type, ts: Date.now() });
    }
  }, []);

  const loadLocalState = useCallback(() => {
    setCategories(readStorage(STORAGE_KEYS.categories, DEMO_CATEGORIES));
    setProducts(readStorage(STORAGE_KEYS.products, DEMO_PRODUCTS));
    setVideos(readStorage(STORAGE_KEYS.videos, DEMO_VIDEOS));
    setOrders(readStorage(STORAGE_KEYS.orders, DEMO_ORDERS));
    setCart(readStorage(STORAGE_KEYS.cart, []));
    setCashSessions(readStorage<CashSession[]>(STORAGE_KEYS.cashSessions, []));
    setTables(readStorage<RestaurantTable[]>(STORAGE_KEYS.tables, buildDefaultTables()));

    const storedService = readStorage<Partial<ServiceConfig>>(
      STORAGE_KEYS.serviceConfig,
      DEFAULT_SERVICE_CONFIG
    );
    setServiceConfig({
      ...DEFAULT_SERVICE_CONFIG,
      ...storedService,
      deliveryLat: Number.isFinite(storedService.deliveryLat)
        ? (storedService.deliveryLat as number)
        : DEFAULT_SERVICE_CONFIG.deliveryLat,
      deliveryLng: Number.isFinite(storedService.deliveryLng)
        ? (storedService.deliveryLng as number)
        : DEFAULT_SERVICE_CONFIG.deliveryLng,
    });

    setStaffRoleState(readStorage<StaffRole | null>(STORAGE_KEYS.staffRole, null));
  }, []);

  const loadSupabaseState = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const [catRes, prodRes, vidRes, ordRes, cashRes, tablesRes, openTableRes] = await Promise.all([
      supabase.from("categories").select("*").order("display_order"),
      supabase.from("products").select("*").order("name"),
      supabase.from("landing_videos").select("*").order("display_order"),
      supabase
        .from("orders")
        .select(ORDER_SELECT)
        .order("created_at", { ascending: false })
        .limit(50),
      // RLS : renvoie une liste vide si l'utilisateur n'est pas staff caisse
      supabase
        .from("cash_sessions")
        .select("*")
        .order("opened_at", { ascending: false })
        .limit(30),
      supabase.from("restaurant_tables").select("*").order("table_number"),
      // Additions de table encore ouvertes, quel que soit leur âge : sans
      // cette requête, une commande sortie des 50 dernières ferait apparaître
      // sa table « Libre » et ne serait jamais encaissée.
      supabase
        .from("orders")
        .select(ORDER_SELECT)
        .eq("service_type", "dine_in")
        .neq("order_status", "cancelled")
        .or("payment_status.eq.pending,order_status.neq.completed"),
    ]);

    if (catRes.data?.length) setCategories(catRes.data as Category[]);
    if (prodRes.data?.length) setProducts(prodRes.data as Product[]);
    if (vidRes.data?.length) setVideos(vidRes.data as LandingVideo[]);
    if (ordRes.data) {
      // Fusion sans doublon des 50 récentes et des additions ouvertes
      const byId = new Map<string, Order>();
      for (const o of [...(ordRes.data as Order[]), ...((openTableRes.data ?? []) as Order[])]) {
        byId.set(o.id, o);
      }
      setOrders(
        [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at))
      );
    } else if (ordRes.error) {
      // Migration caisse pas encore appliquée : on charge sans order_payments
      const fallback = await supabase
        .from("orders")
        .select("*, items:order_items(*)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (fallback.data) setOrders(fallback.data as Order[]);
    }
    if (cashRes.data) setCashSessions(cashRes.data as CashSession[]);
    // Migration tables pas appliquée (erreur) : on garde le plan par défaut
    if (tablesRes.data) setTables(tablesRes.data as RestaurantTable[]);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      loadLocalState();
      if (!isDemoMode) {
        void loadSupabaseState();
      }
      setIsHydrated(true);
    });

    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const ch = new BroadcastChannel("street-chicken-sync");
      channelRef.current = ch;
      ch.onmessage = () => {
        loadLocalState();
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key && Object.values(STORAGE_KEYS).includes(e.key)) {
        loadLocalState();
      }
    };
    window.addEventListener("storage", onStorage);

    const supabase = getSupabaseClient();
    const realtimeSub = supabase
      ? supabase
          .channel("street-chicken-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "orders" },
            () => void loadSupabaseState()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "products" },
            () => void loadSupabaseState()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "landing_videos" },
            () => void loadSupabaseState()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "cash_sessions" },
            () => void loadSupabaseState()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "restaurant_tables" },
            () => void loadSupabaseState()
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      channelRef.current?.close();
      if (realtimeSub && supabase) {
        void supabase.removeChannel(realtimeSub);
      }
    };
  }, [isDemoMode, loadLocalState, loadSupabaseState]);

  const updateServiceConfig = useCallback((patch: Partial<ServiceConfig>) => {
    setServiceConfig((prev) => {
      const next = { ...prev, ...patch };
      writeStorage(STORAGE_KEYS.serviceConfig, next);
      return next;
    });
  }, []);

  const setTableFromUrl = useCallback((table: number) => {
    if (!Number.isFinite(table) || table <= 0) return;
    setServiceConfig((prev) => {
      if (prev.serviceType === "dine_in" && prev.tableNumber === table) {
        return prev;
      }
      const next: ServiceConfig = {
        ...prev,
        serviceType: "dine_in",
        tableNumber: table,
      };
      writeStorage(STORAGE_KEYS.serviceConfig, next);
      return next;
    });
  }, []);

  const addToCart = useCallback(
    (
      product: Product,
      quantity: number,
      selectedOptions: SelectedOptionMap
    ) => {
      const { unitPriceFcfa, optionsSummary } = computeUnitPriceAndSummary(
        product,
        selectedOptions
      );
      const signature = `${product.id}::${optionsSummary.slice().sort().join("|")}`;

      setCart((prev) => {
        const existing = prev.find((item) => item.cartItemId === signature);
        const next = existing
          ? prev.map((item) =>
              item.cartItemId === signature
                ? { ...item, quantity: item.quantity + quantity }
                : item
            )
          : [
              ...prev,
              {
                cartItemId: signature,
                product,
                quantity,
                selectedOptions,
                unitPriceFcfa,
                optionsSummary,
              },
            ];
        writeStorage(STORAGE_KEYS.cart, next);
        return next;
      });
    },
    []
  );

  const updateCartItemQuantity = useCallback(
    (cartItemId: string, delta: number) => {
      setCart((prev) => {
        const next = prev
          .map((item) =>
            item.cartItemId === cartItemId
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0);
        writeStorage(STORAGE_KEYS.cart, next);
        return next;
      });
    },
    []
  );

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => {
      const next = prev.filter((item) => item.cartItemId !== cartItemId);
      writeStorage(STORAGE_KEYS.cart, next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    writeStorage(STORAGE_KEYS.cart, []);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (acc, item) => acc + item.unitPriceFcfa * item.quantity,
        0
      ),
    [cart]
  );

  const deliveryQuote = useMemo(() => {
    if (serviceConfig.serviceType !== "delivery") {
      return { distanceKm: 0, feeFcfa: 0, zoneLabel: "Sans frais" };
    }
    return calculateDakarDeliveryFee(
      serviceConfig.deliveryLat,
      serviceConfig.deliveryLng
    );
  }, [
    serviceConfig.serviceType,
    serviceConfig.deliveryLat,
    serviceConfig.deliveryLng,
  ]);

  const cartTotal = useMemo(
    () => cartSubtotal + (cart.length > 0 ? deliveryQuote.feeFcfa : 0),
    [cartSubtotal, cart.length, deliveryQuote.feeFcfa]
  );

  const placeOrder = useCallback(
    async ({ paymentMethod, paymentStatus }: CreateOrderInput): Promise<Order> => {
      const randNum = Math.floor(1100 + Math.random() * 8800);
      const orderNumber = `STC-${randNum}`;
      const orderId = orderNumber.toLowerCase();
      const fee =
        serviceConfig.serviceType === "delivery" ? deliveryQuote.feeFcfa : 0;
      const totalFcfa = cartSubtotal + fee;

      const newOrder: Order = {
        id: orderId,
        order_number: orderNumber,
        service_type: serviceConfig.serviceType,
        table_number:
          serviceConfig.serviceType === "dine_in"
            ? serviceConfig.tableNumber
            : null,
        pickup_time:
          serviceConfig.serviceType === "takeaway"
            ? serviceConfig.pickupTime
            : null,
        customer_name:
          serviceConfig.customerName.trim() ||
          (serviceConfig.serviceType === "dine_in"
            ? `Table ${serviceConfig.tableNumber}`
            : serviceConfig.serviceType === "takeaway"
            ? "Client Comptoir"
            : "Client Chicken Street"),
        customer_phone:
          serviceConfig.serviceType === "delivery"
            ? serviceConfig.customerPhone.trim()
            : serviceConfig.customerPhone.trim() || "",
        delivery_address_text:
          serviceConfig.serviceType === "delivery"
            ? serviceConfig.deliveryAddressText || "Dakar"
            : null,
        delivery_landmark:
          serviceConfig.serviceType === "delivery"
            ? serviceConfig.deliveryLandmark || null
            : null,
        delivery_lat:
          serviceConfig.serviceType === "delivery"
            ? serviceConfig.deliveryLat
            : null,
        delivery_lng:
          serviceConfig.serviceType === "delivery"
            ? serviceConfig.deliveryLng
            : null,
        delivery_fee_fcfa: fee,
        payment_method: paymentMethod,
        payment_status:
          paymentStatus || (paymentMethod === "cash" ? "pending" : "paid"),
        order_status: "pending",
        notes: serviceConfig.notes || null,
        total_fcfa: totalFcfa,
        created_at: new Date().toISOString(),
        items: cart.map((c, idx) => ({
          id: `${orderId}-item-${idx + 1}`,
          order_id: orderId,
          product_id: c.product.id,
          product_name: c.product.name,
          quantity: c.quantity,
          unit_price_fcfa: c.unitPriceFcfa,
          selected_options: c.optionsSummary,
        })),
      };

      let saved = newOrder;
      const supabase = getSupabaseClient();
      if (supabase) {
        // Le serveur recalcule prix, frais de livraison et numéro : le
        // navigateur n'envoie que les choix du client (place_online_order).
        const { data, error } = await supabase.rpc("place_online_order", {
          p: {
            service_type: newOrder.service_type,
            table_number: newOrder.table_number,
            pickup_time: newOrder.pickup_time,
            customer_name: serviceConfig.customerName.trim(),
            customer_phone: newOrder.customer_phone,
            delivery_address_text: newOrder.delivery_address_text,
            delivery_landmark: newOrder.delivery_landmark,
            delivery_lat: newOrder.delivery_lat,
            delivery_lng: newOrder.delivery_lng,
            payment_method: paymentMethod,
            notes: newOrder.notes,
            items: cart.map((c) => ({
              product_id: c.product.id,
              quantity: c.quantity,
              options: c.optionsSummary,
            })),
          },
        });
        if (error || !data) {
          throw new CaisseError(
            error?.message ?? "La commande n'a pas pu être enregistrée, réessayez."
          );
        }
        const server = data as ServerOrderResult;
        saved = {
          ...newOrder,
          id: server.id,
          order_number: server.order_number,
          created_at: server.created_at,
          delivery_fee_fcfa: server.delivery_fee_fcfa ?? 0,
          total_fcfa: server.total_fcfa,
          payment_status: "pending",
          items: server.items.map((l, idx) => ({
            id: `${server.id}-item-${idx + 1}`,
            order_id: server.id,
            product_id: l.product_id,
            product_name: l.product_name,
            quantity: l.quantity,
            unit_price_fcfa: l.unit_price_fcfa,
            selected_options: l.selected_options,
          })),
        };
      }

      setOrders((prev) => {
        const next = [saved, ...prev];
        writeStorage(STORAGE_KEYS.orders, next);
        return next;
      });
      broadcastSync("orders");
      clearCart();
      return saved;
    },
    [
      cart,
      cartSubtotal,
      clearCart,
      deliveryQuote.feeFcfa,
      serviceConfig,
      broadcastSync,
    ]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase
          .from("orders")
          .update({ order_status: status })
          .eq("id", orderId);
      }

      // Horodatage local (mode démo). En mode Supabase, un trigger SQL fait
      // la même chose côté serveur (migration 20261204).
      const now = new Date().toISOString();
      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                order_status: status,
                // Comme le trigger SQL : "delivering" implique que c'était prêt
                ready_at:
                  (status === "ready" || status === "delivering") && !o.ready_at
                    ? now
                    : o.ready_at,
                completed_at:
                  status === "completed" && !o.completed_at ? now : o.completed_at,
              }
            : o
        );
        writeStorage(STORAGE_KEYS.orders, next);
        return next;
      });
      broadcastSync("orders");
    },
    [broadcastSync]
  );

  const updatePaymentStatus = useCallback(
    async (orderId: string, status: PaymentStatus) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase
          .from("orders")
          .update({ payment_status: status })
          .eq("id", orderId);
      }

      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId ? { ...o, payment_status: status } : o
        );
        writeStorage(STORAGE_KEYS.orders, next);
        return next;
      });
      broadcastSync("orders");
    },
    [broadcastSync]
  );

  const getOrderById = useCallback(
    (orderId: string) =>
      orders.find(
        (o) =>
          o.id.toLowerCase() === orderId.toLowerCase() ||
          o.order_number.toLowerCase() === orderId.toLowerCase()
      ),
    [orders]
  );

  const upsertProduct = useCallback(
    async (product: Product) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("products").upsert(product);
      }
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        const next = exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev];
        writeStorage(STORAGE_KEYS.products, next);
        return next;
      });
      broadcastSync("products");
    },
    [broadcastSync]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("products").delete().eq("id", productId);
      }
      setProducts((prev) => {
        const next = prev.filter((p) => p.id !== productId);
        writeStorage(STORAGE_KEYS.products, next);
        return next;
      });
      broadcastSync("products");
    },
    [broadcastSync]
  );

  const toggleProductAvailability = useCallback(
    async (productId: string) => {
      setProducts((prev) => {
        const next = prev.map((p) =>
          p.id === productId ? { ...p, is_available: !p.is_available } : p
        );
        writeStorage(STORAGE_KEYS.products, next);
        const target = next.find((p) => p.id === productId);
        const supabase = getSupabaseClient();
        if (supabase && target) {
          void supabase
            .from("products")
            .update({ is_available: target.is_available })
            .eq("id", productId);
        }
        return next;
      });
      broadcastSync("products");
    },
    [broadcastSync]
  );

  const upsertVideo = useCallback(
    async (video: LandingVideo) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("landing_videos").upsert(video);
      }
      setVideos((prev) => {
        const exists = prev.some((v) => v.id === video.id);
        const next = exists
          ? prev.map((v) => (v.id === video.id ? video : v))
          : [...prev, video];
        writeStorage(STORAGE_KEYS.videos, next);
        return next;
      });
      broadcastSync("videos");
    },
    [broadcastSync]
  );

  const deleteVideo = useCallback(
    async (videoId: string) => {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("landing_videos").delete().eq("id", videoId);
      }
      setVideos((prev) => {
        const next = prev.filter((v) => v.id !== videoId);
        writeStorage(STORAGE_KEYS.videos, next);
        return next;
      });
      broadcastSync("videos");
    },
    [broadcastSync]
  );

  // -------------------------------------------------------------------------
  // Caisse POS
  // -------------------------------------------------------------------------

  const currentCashSession = useMemo(
    () => cashSessions.find((s) => s.status === "open") ?? null,
    [cashSessions]
  );

  /** Nom enregistré dans les sessions : email Supabase, sinon le rôle démo. */
  const getActorName = useCallback(async (): Promise<string> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user?.email) return data.user.email;
    }
    return staffRole ?? "inconnu";
  }, [staffRole]);

  const openCashSession = useCallback(
    async (openingCashFcfa: number): Promise<CashSession> => {
      if (!Number.isInteger(openingCashFcfa) || openingCashFcfa < 0) {
        throw new CaisseError("Fond de caisse invalide : entier positif attendu.");
      }
      if (currentCashSession) {
        throw new CaisseError("Une caisse est déjà ouverte.");
      }
      const openedBy = await getActorName();
      let session: CashSession = {
        id: `cs-${Date.now()}`,
        opened_by: openedBy,
        closed_by: null,
        opened_at: new Date().toISOString(),
        closed_at: null,
        opening_cash_fcfa: openingCashFcfa,
        expected_cash_fcfa: null,
        counted_cash_fcfa: null,
        total_cash_fcfa: null,
        total_wave_fcfa: null,
        total_om_fcfa: null,
        notes: null,
        status: "open",
      };

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase
          .from("cash_sessions")
          .insert({
            opened_by: openedBy,
            opening_cash_fcfa: openingCashFcfa,
            status: "open",
          })
          .select()
          .single();
        if (error || !data) {
          // 23505 = violation d'unicité : une autre caisse est déjà ouverte
          throw new CaisseError(
            error?.code === "23505"
              ? "Une caisse est déjà ouverte (sur un autre poste)."
              : `Ouverture refusée : ${error?.message ?? "erreur inconnue"}`
          );
        }
        session = data as CashSession;
      }

      setCashSessions((prev) => {
        const next = [session, ...prev];
        writeStorage(STORAGE_KEYS.cashSessions, next);
        return next;
      });
      broadcastSync("cash");
      return session;
    },
    [currentCashSession, getActorName, broadcastSync]
  );

  const placePosOrder = useCallback(
    async (input: PosOrderInput) => {
      const orderNumber = `STC-${Math.floor(1100 + Math.random() * 8800)}`;
      const result = buildPosOrder(input, currentCashSession, {
        orderId: orderNumber.toLowerCase(),
        orderNumber,
        createdAt: new Date().toISOString(),
      });
      if (!result.ok) throw new CaisseError(result.error);
      let order = result.order;

      const supabase = getSupabaseClient();
      if (supabase) {
        // Une seule transaction côté serveur (create_pos_order) : commande,
        // lignes et paiements sont enregistrés ensemble ou pas du tout. Le
        // serveur recalcule les prix depuis le menu et vérifie le rôle staff.
        const { data, error } = await supabase.rpc("create_pos_order", {
          p: {
            cash_session_id: order.cash_session_id,
            service_type: input.serviceType,
            table_number: order.table_number,
            customer_name: input.customerName,
            customer_phone: input.customerPhone,
            notes: input.notes,
            defer_payment: input.deferPayment === true,
            discount: input.discount,
            payments: order.payments ?? [],
            items: input.lines.map((l) => ({
              product_id: l.productId,
              quantity: l.quantity,
              options: l.options,
              note: l.note ?? "",
            })),
          },
        });
        if (error || !data) {
          throw new CaisseError(
            `Commande refusée par le serveur : ${error?.message ?? "erreur inconnue"}`
          );
        }
        const server = data as ServerOrderResult;
        order = {
          ...order,
          id: server.id,
          order_number: server.order_number,
          created_at: server.created_at,
          total_fcfa: server.total_fcfa,
          discount_fcfa: server.discount_fcfa ?? order.discount_fcfa,
          payment_method: server.payment_method ?? order.payment_method,
          items: server.items.map((l, idx) => ({
            id: `${server.id}-item-${idx + 1}`,
            order_id: server.id,
            product_id: l.product_id,
            product_name: l.product_name,
            quantity: l.quantity,
            unit_price_fcfa: l.unit_price_fcfa,
            selected_options: l.selected_options,
          })),
        };
      }

      const saved = order;
      setOrders((prev) => {
        const next = [saved, ...prev];
        writeStorage(STORAGE_KEYS.orders, next);
        return next;
      });
      broadcastSync("orders");
      return { order: saved, settlement: result.settlement };
    },
    [currentCashSession, broadcastSync]
  );

  const fetchSessionOrders = useCallback(
    async (session: CashSession): Promise<Order[]> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return orders.filter((o) => isOrderInSession(o, session));
      }
      // Deux familles, comme isOrderInSession :
      //  1. les commandes rattachées à la session (caisse, additions de table
      //     réglées pendant la session, même créées avant son ouverture) ;
      //  2. les commandes sans rattachement (site) créées pendant la session.
      const [attached, byTime] = await Promise.all([
        fetchAllOrderPages((from, to) =>
          supabase
            .from("orders")
            .select(ORDER_SELECT)
            .eq("cash_session_id", session.id)
            .order("created_at", { ascending: true })
            .range(from, to)
        ),
        fetchAllOrderPages((from, to) => {
          let q = supabase
            .from("orders")
            .select(ORDER_SELECT)
            .is("cash_session_id", null)
            .gte("created_at", session.opened_at);
          if (session.closed_at) q = q.lte("created_at", session.closed_at);
          return q.order("created_at", { ascending: true }).range(from, to);
        }),
      ]);
      return [...attached, ...byTime].filter((o) => isOrderInSession(o, session));
    },
    [orders]
  );

  const closeCashSession = useCallback(
    async (countedCashFcfa: number, notes: string) => {
      if (!Number.isInteger(countedCashFcfa) || countedCashFcfa < 0) {
        throw new CaisseError("Montant compté invalide : entier positif attendu.");
      }
      const session = currentCashSession;
      if (!session) throw new CaisseError("Aucune caisse ouverte.");

      const closedAt = new Date().toISOString();
      const closedBy = await getActorName();
      const sessionOrders = await fetchSessionOrders(session);
      const report = computeZReport(
        session,
        sessionOrders,
        countedCashFcfa,
        new Date(closedAt)
      );
      const closed = closeSessionWithReport(session, report, closedBy, notes, closedAt);

      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = await supabase
          .from("cash_sessions")
          .update({
            status: "closed",
            closed_by: closed.closed_by,
            closed_at: closed.closed_at,
            counted_cash_fcfa: closed.counted_cash_fcfa,
            expected_cash_fcfa: closed.expected_cash_fcfa,
            total_cash_fcfa: closed.total_cash_fcfa,
            total_wave_fcfa: closed.total_wave_fcfa,
            total_om_fcfa: closed.total_om_fcfa,
            notes: closed.notes,
          })
          .eq("id", session.id);
        if (error) throw new CaisseError(`Clôture refusée : ${error.message}`);
      }

      setCashSessions((prev) => {
        const next = prev.map((s) => (s.id === session.id ? closed : s));
        writeStorage(STORAGE_KEYS.cashSessions, next);
        return next;
      });
      broadcastSync("cash");
      return { session: closed, report };
    },
    [currentCashSession, getActorName, fetchSessionOrders, broadcastSync]
  );

  // -------------------------------------------------------------------------
  // Salle & tables
  // -------------------------------------------------------------------------

  const upsertTable = useCallback(
    async (table: RestaurantTable) => {
      const err = validateTable(table, tables);
      if (err) throw new CaisseError(err);
      const clean: RestaurantTable = {
        ...table,
        label: table.label.trim(),
        zone: table.zone.trim(),
      };
      const supabase = getSupabaseClient();
      let saved = clean;
      if (supabase) {
        const isNew = !tables.some((t) => t.id === clean.id);
        const payload = {
          table_number: clean.table_number,
          label: clean.label,
          zone: clean.zone,
          capacity: clean.capacity,
          is_active: clean.is_active,
        };
        const { data, error } = isNew
          ? await supabase.from("restaurant_tables").insert(payload).select().single()
          : await supabase
              .from("restaurant_tables")
              .update(payload)
              .eq("id", clean.id)
              .select()
              .single();
        if (error || !data) {
          throw new CaisseError(`Table refusée : ${error?.message ?? "erreur inconnue"}`);
        }
        saved = data as RestaurantTable;
      }
      setTables((prev) => {
        const exists = prev.some((t) => t.id === table.id);
        const next = (exists
          ? prev.map((t) => (t.id === table.id ? saved : t))
          : [...prev, saved]
        ).sort((a, b) => a.table_number - b.table_number);
        writeStorage(STORAGE_KEYS.tables, next);
        return next;
      });
      broadcastSync("tables");
    },
    [tables, broadcastSync]
  );

  const deleteTable = useCallback(
    async (tableId: string) => {
      const table = tables.find((t) => t.id === tableId);
      if (!table) return;
      if (getTableOpenOrders(orders, table.table_number).length > 0) {
        throw new CaisseError(
          `La table ${table.table_number} a une addition ouverte : encaissez-la avant de la supprimer.`
        );
      }
      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = await supabase.from("restaurant_tables").delete().eq("id", tableId);
        if (error) throw new CaisseError(`Suppression refusée : ${error.message}`);
      }
      setTables((prev) => {
        const next = prev.filter((t) => t.id !== tableId);
        writeStorage(STORAGE_KEYS.tables, next);
        return next;
      });
      broadcastSync("tables");
    },
    [tables, orders, broadcastSync]
  );

  const settleTableBill = useCallback(
    async (tableNumber: number, tendered: OrderPayment[]) => {
      const open = getTableOpenOrders(orders, tableNumber);
      const result = settleTable(open, tendered, currentCashSession);
      if (!result.ok) throw new CaisseError(result.error);
      const sessionId = currentCashSession?.id ?? null;
      let updates = result.updates;

      const supabase = getSupabaseClient();
      if (supabase) {
        // settle_table : verrouille les commandes de la table, vérifie que
        // l'addition n'a pas changé (montant attendu), répartit les paiements
        // et enregistre tout en une transaction. Un 2e poste qui encaisse la
        // même table reçoit « Rien à encaisser » : pas de double paiement.
        const { data, error } = await supabase.rpc("settle_table", {
          p_table: tableNumber,
          p_expected_due: result.dueFcfa,
          p_payments: result.settlement.recordedPayments,
        });
        if (error || !data) {
          throw new CaisseError(`Encaissement refusé : ${error?.message ?? "erreur inconnue"}`);
        }
        const server = data as {
          orders: { order_id: string; payments: OrderPayment[]; payment_method: Order["payment_method"] }[];
        };
        updates = server.orders.map((o) => ({
          orderId: o.order_id,
          payments: o.payments,
          payment_method: o.payment_method,
        }));
      }

      const byId = new Map(updates.map((u) => [u.orderId, u]));
      setOrders((prev) => {
        const next = prev.map((o) => {
          const u = byId.get(o.id);
          if (!u) return o;
          return {
            ...o,
            payment_status: "paid" as const,
            payment_method: u.payment_method,
            payments: u.payments,
            cash_session_id: sessionId,
          };
        });
        writeStorage(STORAGE_KEYS.orders, next);
        return next;
      });
      broadcastSync("orders");
      return {
        settlement: result.settlement,
        dueFcfa: result.dueFcfa,
        // Reconstruit hors du setState (qui peut s'exécuter plus tard)
        orders: open
          .filter((o) => byId.has(o.id))
          .map((o) => {
            const u = byId.get(o.id)!;
            return {
              ...o,
              payment_status: "paid" as const,
              payment_method: u.payment_method,
              payments: u.payments,
              cash_session_id: sessionId,
            };
          }),
      };
    },
    [orders, currentCashSession, broadcastSync]
  );

  const fetchTrackedOrder = useCallback(
    async (orderId: string): Promise<Order | null> => {
      const supabase = getSupabaseClient();
      if (!supabase) return getOrderById(orderId) ?? null;
      // Les identifiants Supabase sont des UUID : inutile d'interroger sinon
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) {
        return null;
      }
      const { data, error } = await supabase.rpc("get_order_tracking", { p_id: orderId });
      if (error) throw new CaisseError(`Suivi indisponible : ${error.message}`);
      return (data as Order | null) ?? null;
    },
    [getOrderById]
  );

  // -------------------------------------------------------------------------
  // Dashboard
  // -------------------------------------------------------------------------

  const fetchOrdersBetween = useCallback(
    async (fromIso: string, toIso: string): Promise<Order[]> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return orders.filter((o) => o.created_at >= fromIso && o.created_at < toIso);
      }
      return fetchAllOrderPages((from, to) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .gte("created_at", fromIso)
          .lt("created_at", toIso)
          .order("created_at", { ascending: true })
          .range(from, to)
      );
    },
    [orders]
  );

  const resetDemoData = useCallback(() => {
    setCategories(DEMO_CATEGORIES);
    setProducts(DEMO_PRODUCTS);
    setVideos(DEMO_VIDEOS);
    setOrders(DEMO_ORDERS);
    setCashSessions([]);
    writeStorage(STORAGE_KEYS.categories, DEMO_CATEGORIES);
    writeStorage(STORAGE_KEYS.products, DEMO_PRODUCTS);
    writeStorage(STORAGE_KEYS.videos, DEMO_VIDEOS);
    writeStorage(STORAGE_KEYS.orders, DEMO_ORDERS);
    writeStorage(STORAGE_KEYS.cashSessions, []);
    setTables(buildDefaultTables());
    writeStorage(STORAGE_KEYS.tables, buildDefaultTables());
    broadcastSync("reset");
  }, [broadcastSync]);

  const setStaffRole = useCallback((role: StaffRole | null) => {
    setStaffRoleState(role);
    writeStorage(STORAGE_KEYS.staffRole, role);
  }, []);

  const value: StreetChickenContextValue = {
    isDemoMode,
    isHydrated,
    categories,
    products,
    videos,
    orders,
    cart,
    cartCount,
    cartSubtotal,
    deliveryQuote,
    cartTotal,
    isCartOpen,
    setIsCartOpen,
    serviceConfig,
    updateServiceConfig,
    setTableFromUrl,
    addToCart,
    updateCartItemQuantity,
    removeFromCart,
    clearCart,
    placeOrder,
    updateOrderStatus,
    updatePaymentStatus,
    getOrderById,
    upsertProduct,
    deleteProduct,
    toggleProductAvailability,
    upsertVideo,
    deleteVideo,
    resetDemoData,
    staffRole,
    setStaffRole,
    reloadData: loadSupabaseState,
    cashSessions,
    currentCashSession,
    openCashSession,
    placePosOrder,
    fetchSessionOrders,
    closeCashSession,
    tables,
    upsertTable,
    deleteTable,
    settleTableBill,
    fetchOrdersBetween,
    fetchTrackedOrder,
  };

  return (
    <StreetChickenContext.Provider value={value}>
      {children}
    </StreetChickenContext.Provider>
  );
}

export function useStreetChickenStore(): StreetChickenContextValue {
  const ctx = useContext(StreetChickenContext);
  if (!ctx) {
    throw new Error(
      "useStreetChickenStore must be used within StreetChickenProvider"
    );
  }
  return ctx;
}
