"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { RestaurantTable } from "@/types/street-chicken";
import { CaisseError, useStreetChickenStore } from "@/lib/store";
import { nextTableNumber } from "@/lib/tables";

/** Configuration de la salle (rôle admin) : ajout, modification, suppression. */
export default function TablesConfig() {
  const { tables, upsertTable, deleteTable } = useStreetChickenStore();
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const zones = useMemo(() => [...new Set(tables.map((t) => t.zone))], [tables]);
  const sorted = useMemo(() => [...tables].sort((a, b) => a.table_number - b.table_number), [tables]);

  const startNew = () => {
    const n = nextTableNumber(tables);
    setEditing({
      // Identifiant provisoire (mode démo) ; en mode Supabase la base génère le sien
      id: `table-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      table_number: n,
      label: `Table ${n}`,
      zone: zones[0] ?? "Salle intérieure",
      capacity: 4,
      is_active: true,
    });
  };

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof CaisseError ? e.message : "Erreur inattendue, réessayez.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = (t: RestaurantTable) => {
    if (!window.confirm(`Supprimer définitivement ${t.label} (n° ${t.table_number}) ?`)) return;
    void run(t.id, () => deleteTable(t.id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-400">
          {tables.length} table{tables.length > 1 ? "s" : ""} · {tables.filter((t) => t.is_active).length} active
          {tables.filter((t) => t.is_active).length > 1 ? "s" : ""}. Une table désactivée disparaît du plan
          (son QR code reste imprimé : les commandes passées dessus apparaissent en « Hors plan »).
        </p>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-extrabold text-black"
        >
          <Plus className="h-4 w-4" /> Ajouter une table
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-300">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#141416]">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs text-zinc-500">
            <tr>
              <th className="px-4 py-2.5 font-semibold">N°</th>
              <th className="px-4 py-2.5 font-semibold">Nom</th>
              <th className="px-4 py-2.5 font-semibold">Zone</th>
              <th className="px-4 py-2.5 font-semibold">Couverts</th>
              <th className="px-4 py-2.5 font-semibold">Active</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => (
              <tr key={t.id} className="border-b border-white/5 last:border-0">
                <td className="px-4 py-2.5 font-black text-white">{t.table_number}</td>
                <td className="px-4 py-2.5 text-zinc-200">{t.label}</td>
                <td className="px-4 py-2.5 text-zinc-400">{t.zone}</td>
                <td className="px-4 py-2.5 text-zinc-400">{t.capacity}</td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => run(t.id, () => upsertTable({ ...t, is_active: !t.is_active }))}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      t.is_active ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-zinc-500"
                    }`}
                  >
                    {t.is_active ? "Oui" : "Non"}
                  </button>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing(t)}
                      className="rounded-lg bg-white/5 p-2 text-zinc-300 hover:bg-white/10"
                      aria-label={`Modifier ${t.label}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => remove(t)}
                      className="rounded-lg bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                      aria-label={`Supprimer ${t.label}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  Aucune table configurée.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <TableForm
          // key : réinitialise le formulaire quand on passe d'une table à l'autre
          key={editing.id}
          initial={editing}
          isNew={!tables.some((t) => t.id === editing.id)}
          zones={zones}
          onSave={async (t) => {
            await upsertTable(t);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function TableForm({
  initial,
  isNew,
  zones,
  onSave,
  onClose,
}: {
  initial: RestaurantTable;
  isNew: boolean;
  zones: string[];
  /** Lance une CaisseError si la table est refusée. */
  onSave: (table: RestaurantTable) => Promise<void>;
  onClose: () => void;
}) {
  // Champs numériques gardés en texte pendant la saisie (champ vide autorisé)
  const [number, setNumber] = useState(String(initial.table_number));
  const [label, setLabel] = useState(initial.label);
  const [zone, setZone] = useState(initial.zone);
  const [capacity, setCapacity] = useState(String(initial.capacity));
  const [active, setActive] = useState(initial.is_active);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // La validation (numéro unique, capacité…) est faite par le store (validateTable)
      await onSave({
        ...initial,
        table_number: Number(number),
        label,
        zone,
        capacity: Number(capacity),
        is_active: active,
      });
    } catch (err) {
      setError(err instanceof CaisseError ? err.message : "Erreur inattendue, réessayez.");
      setBusy(false);
    }
  };

  const input = "w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2.5 text-sm text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center">
      <form onSubmit={submit} className="w-full max-w-md space-y-3 rounded-3xl border border-white/15 bg-[#141416] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">{isNew ? "Nouvelle table" : `Modifier ${initial.label}`}</h2>
          <button type="button" onClick={onClose} className="rounded-xl bg-white/5 p-2 text-zinc-300" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold text-zinc-400">
            Numéro
            <input
              inputMode="numeric"
              value={number}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "");
                // Tant que le nom est celui par défaut (« Table N »), il suit le
                // numéro ; un nom personnalisé (« Terrasse VIP ») n'est pas touché.
                if (label.trim() === `Table ${number}`) setLabel(`Table ${next}`);
                setNumber(next);
              }}
              className={input}
              required
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-zinc-400">
            Couverts
            <input
              inputMode="numeric"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
              className={input}
              required
            />
          </label>
        </div>
        <label className="block space-y-1 text-xs font-semibold text-zinc-400">
          Nom affiché
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} className={input} required />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-zinc-400">
          Zone
          <input
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            maxLength={40}
            list="table-zones"
            className={input}
            required
          />
          {/* Suggestions : zones déjà utilisées */}
          <datalist id="table-zones">
            {zones.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
          Table active (visible sur le plan de salle)
        </label>

        {error && <p className="text-sm font-semibold text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-sm font-extrabold text-white disabled:opacity-40"
        >
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
      </form>
    </div>
  );
}
