"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calculator,
  LayoutGrid,
  ChefHat,
  KeyRound,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase";
import { StaffRole } from "@/types/street-chicken";

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { staffRole, setStaffRole, isDemoMode, resetDemoData, reloadData } =
    useStreetChickenStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  // Mode Supabase : le rôle mémorisé dans le navigateur ne suffit pas, il faut
  // une session valide. Sans session (expirée, autre appareil…), on redemande
  // la connexion au lieu d'afficher un back-office vide.
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !staffRole) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) setStaffRole(null);
    });
  }, [staffRole, setStaffRole]);

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    setStaffRole(null);
  };

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setStaffRole("admin");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (error || !data.user) {
      setAuthError(error?.message || "Identifiants invalides");
      return;
    }

    const { data: profile } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    // Un compte sans profil staff n'a aucun droit : on refuse l'accès
    // (avant, il recevait « admin » par défaut à l'écran).
    if (!profile?.role) {
      await supabase.auth.signOut();
      setAuthError("Ce compte n'a pas encore de rôle staff. Demandez au gérant de vous l'attribuer.");
      return;
    }
    setStaffRole(profile.role as StaffRole);
    // Les données ont été chargées avant la connexion (en visiteur, donc sans
    // les commandes) : on les recharge avec les droits staff.
    await reloadData();
  };

  if (!staffRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#141416] p-7 shadow-2xl">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/chicken-street-logo.jpg"
              alt="Chicken Street"
              className="h-11 w-11 rounded-full border border-white/20 object-cover"
            />
            <div>
              <h1 className="font-[family-name:var(--font-syne)] text-xl font-extrabold text-white">
                CHICKEN <span className="text-[#FACC15]">STREET</span> PRO
              </h1>
              <p className="text-xs text-zinc-400">
                Cuisine KDS · Livreurs Dakar · Menu
              </p>
            </div>
          </div>

          {isDemoMode ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3.5 text-xs text-amber-200">
                <strong>Mode Démo Local actif :</strong> choisissez un profil
                ci-dessous pour tester instantanément l&apos;écran Cuisine,
                Livreur ou Admin.
              </div>

              <div className="grid gap-2.5">
                <button
                  type="button"
                  onClick={() => setStaffRole("admin")}
                  className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-left transition hover:border-[#F59E0B] hover:bg-[#F59E0B]/15"
                >
                  <span className="flex items-center gap-3">
                    <ShieldCheck className="h-5 w-5 text-[#F59E0B]" />
                    <span>
                      <strong className="block text-sm text-white">
                        Gérant / Admin Complet
                      </strong>
                      <span className="text-xs text-zinc-400">
                        Accès KDS, Caisse, Livraisons &amp; Menu/Médias
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-bold text-[#F59E0B]">
                    Entrer →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStaffRole("cuisine")}
                  className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-left transition hover:border-[#F59E0B] hover:bg-[#F59E0B]/15"
                >
                  <span className="flex items-center gap-3">
                    <ChefHat className="h-5 w-5 text-amber-400" />
                    <span>
                      <strong className="block text-sm text-white">
                        Équipe Cuisine / Caisse
                      </strong>
                      <span className="text-xs text-zinc-400">
                        KDS temps réel &amp; caisse comptoir
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-bold text-amber-400">
                    Entrer →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStaffRole("livreur")}
                  className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-left transition hover:border-[#F59E0B] hover:bg-[#F59E0B]/15"
                >
                  <span className="flex items-center gap-3">
                    <Truck className="h-5 w-5 text-emerald-400" />
                    <span>
                      <strong className="block text-sm text-white">
                        Livreur Dakar
                      </strong>
                      <span className="text-xs text-zinc-400">
                        Carte GPS client &amp; lancement itinéraire
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-bold text-emerald-400">
                    Entrer →
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSupabaseLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Email staff Supabase
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {authError && (
                <p className="text-xs font-semibold text-red-400">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-sm font-extrabold text-white"
              >
                {loading ? "Connexion..." : "Se connecter"}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-zinc-400 hover:text-white"
            >
              ← Retour au site client Street Chicken
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/admin", label: "Cuisine / KDS", icon: ChefHat },
    { href: "/admin/caisse", label: "Caisse", icon: Calculator },
    { href: "/admin/tables", label: "Tables", icon: LayoutGrid },
    { href: "/admin/dashboard", label: "Dashboard", icon: BarChart3 },
    { href: "/admin/livraisons", label: "Livraisons GPS", icon: Truck },
    { href: "/admin/menu", label: "Menu & Médias", icon: UtensilsCrossed },
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#FAFAFA]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#141416]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/chicken-street-logo.jpg"
                alt="Chicken Street"
                className="h-9 w-9 rounded-full border border-white/20 object-cover"
              />
              <span className="font-[family-name:var(--font-syne)] text-base font-extrabold text-white">
                CHICKEN <span className="text-[#FACC15]">STREET</span>
              </span>
            </Link>
            <span className="rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
              Rôle : {staffRole}
            </span>
          </div>

          <nav className="flex items-center gap-1.5 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#F59E0B] text-black shadow-lg shadow-amber-600/20"
                      : "bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isDemoMode && (
              <button
                type="button"
                onClick={resetDemoData}
                title="Réinitialiser les données de démo"
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-white/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset démo</span>
              </button>
            )}
            {!isDemoMode && (
              <button
                type="button"
                onClick={() => setShowPasswordForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-white/25"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mot de passe</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quitter</span>
            </button>
          </div>
        </div>
        {showPasswordForm && <PasswordForm onDone={() => setShowPasswordForm(false)} />}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

/** Changement du mot de passe du compte staff connecté (mode Supabase). */
function PasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) {
      setMessage({ ok: false, text: "10 caractères minimum." });
      return;
    }
    if (password !== confirm) {
      setMessage({ ok: false, text: "Les deux mots de passe diffèrent." });
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
    } else {
      setMessage({ ok: true, text: "Mot de passe modifié." });
      setPassword("");
      setConfirm("");
      setTimeout(onDone, 1500);
    }
  };

  const input = "rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white";
  return (
    <form onSubmit={submit} className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pb-3 sm:px-6">
      <input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
      <input type="password" autoComplete="new-password" placeholder="Confirmer" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      <button type="submit" disabled={busy} className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-extrabold text-black disabled:opacity-40">
        {busy ? "…" : "Enregistrer"}
      </button>
      {message && (
        <span className={`text-xs font-semibold ${message.ok ? "text-emerald-300" : "text-red-300"}`}>{message.text}</span>
      )}
    </form>
  );
}
