"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { InventorySummaryDTO } from "@/types/inventory";

interface NewInventoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (inventory: InventorySummaryDTO) => void;
}

function getSuggestedName() {
  const now = new Date();
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(now);
  const capitalized = month.charAt(0).toUpperCase() + month.slice(1);
  return `Inventário ${capitalized}`;
}

export function NewInventoryModal({
  open,
  onClose,
  onCreated,
}: NewInventoryModalProps) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(getSuggestedName());
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Informe um nome para a sessão de inventário.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await inventoryApi.createInventory(name.trim());
      onCreated(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível criar o inventário."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Inventário"
      description="Dê um nome curto para esta sessão de contagem."
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <Input
          label="Nome da sessão *"
          placeholder="Ex: Inventário Dezembro, Prateleira A..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Iniciar contagem
          </Button>
        </div>
      </form>
    </Modal>
  );
}
