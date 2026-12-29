"use client";

import React, { useState } from "react";
import { Edit3, FolderPlus, Tags, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { CategoryDTO } from "@/types/inventory";

const COLOR_PALETTE = [
  "#2563eb",
  "#0284c7",
  "#0d9488",
  "#16a34a",
  "#ca8a04",
  "#d97706",
  "#ea580c",
  "#e11d48",
  "#9333ea",
  "#475569",
];

interface CategoriesTabProps {
  categories: CategoryDTO[];
  onChanged: () => Promise<void>;
  createTrigger: number;
}

export function CategoriesTab({
  categories,
  onChanged,
  createTrigger,
}: CategoriesTabProps) {
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  React.useEffect(() => {
    if (createTrigger > 0) {
      openCreate();
    }
  }, [createTrigger]);

  function openCreate() {
    setEditing(null);
    setName("");
    setColor(COLOR_PALETTE[0]);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(cat: CategoryDTO) {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = { name: name.trim(), color };
      if (editing) {
        const updated = await inventoryApi.updateCategory(editing.id, payload);
        showToast(`Categoria "${updated.name}" atualizada.`, "success");
      } else {
        const created = await inventoryApi.createCategory(payload);
        showToast(`Categoria "${created.name}" criada.`, "success");
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar a categoria."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deleteCategory(deleting.id);
      showToast(`Categoria "${deleting.name}" excluída.`, "info");
      setDeleting(null);
      await onChanged();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir categoria.",
        "error"
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <Tags className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Nenhuma categoria cadastrada
            </p>
            <Button size="sm" className="mt-4" onClick={openCreate}>
              <FolderPlus className="h-4 w-4" />
              Criar categoria
            </Button>
          </div>
        ) : (
          categories.map((cat) => {
            const count = cat._count?.products ?? 0;
            return (
              <article
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full ring-4 ring-slate-100"
                    style={{ backgroundColor: cat.color }}
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">
                      {cat.name}
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {count} {count === 1 ? "produto" : "produtos"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Editar ${cat.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(cat)}
                    aria-label={`Excluir ${cat.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Modal Criar / Editar Categoria */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar Categoria" : "Nova Categoria"}
        description="Escolha um nome curto e uma cor de identificação."
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <Input
            label="Nome da categoria *"
            placeholder="Ex: Bebidas, Limpeza, Escritório..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Cor
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map((swatch) => {
                const selected = color.toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    aria-label={`Selecionar cor ${swatch}`}
                    className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                      selected
                        ? "scale-110 ring-2 ring-slate-900 ring-offset-2"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Salvar alterações" : "Criar categoria"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmar Exclusão */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Excluir categoria?"
        description="Os produtos desta categoria continuarão no catálogo como Sem categoria."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir a categoria{" "}
            <strong className="text-slate-900">{deleting?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              loading={deleteBusy}
            >
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
