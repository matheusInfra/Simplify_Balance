"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Edit3,
  FolderPlus,
  Loader2,
  Tags,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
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

export default function CategoriesPage() {
  const { showToast } = useToast();

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/categories");
      if (res.ok) {
        setCategories(await res.json());
      }
    } catch {
      showToast("Erro ao carregar categorias.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    setName("");
    setColor(COLOR_PALETTE[0]);
    setDescription("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(cat: CategoryDTO) {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setDescription(cat.description ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const url = editing
        ? `/api/categories/${editing.id}`
        : "/api/categories";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          color,
          description: description.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Não foi possível salvar a categoria.");
        return;
      }

      await loadCategories();
      setModalOpen(false);
      showToast(
        editing
          ? `Categoria "${data.name}" atualizada.`
          : `Categoria "${data.name}" criada!`,
        "success"
      );
    } catch {
      setFormError("Erro de conexão ao salvar categoria.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      const res = await fetch(`/api/categories/${deleting.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error ?? "Erro ao excluir categoria.", "error");
        return;
      }

      setCategories((prev) => prev.filter((c) => c.id !== deleting.id));
      showToast(`Categoria "${deleting.name}" excluída.`, "info");
      setDeleting(null);
    } catch {
      showToast("Erro de conexão ao excluir categoria.", "error");
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Categorias
          </h1>
          <p className="text-sm text-slate-500">
            Separe seus itens em grupos simples para encontrar tudo mais rápido.
          </p>
        </div>

        <Button onClick={openCreate}>
          <FolderPlus className="h-4 w-4" />
          Nova categoria
        </Button>
      </div>

      {/* Category Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Carregando categorias...</span>
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Tags className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Nenhuma categoria cadastrada
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Crie categorias como Bebidas, Limpeza ou Escritório para organizar
            seu estoque.
          </p>
          <Button size="sm" className="mt-4" onClick={openCreate}>
            <FolderPlus className="h-4 w-4" />
            Criar primeira categoria
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const count = cat._count?.items ?? 0;

            return (
              <article
                key={cat.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-colors hover:border-slate-300"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full ring-4 ring-slate-100"
                        style={{ backgroundColor: cat.color }}
                      />
                      <h2 className="truncate text-base font-semibold text-slate-900">
                        {cat.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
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
                  </div>

                  {cat.description ? (
                    <p className="text-xs leading-relaxed text-slate-500">
                      {cat.description}
                    </p>
                  ) : (
                    <p className="text-xs italic text-slate-400">
                      Sem descrição
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {count} {count === 1 ? "item" : "itens"}
                  </span>

                  <Link
                    href={`/items?categoryId=${encodeURIComponent(cat.id)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Ver itens
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar Categoria" : "Nova Categoria"}
        description="Escolha um nome curto e uma cor de identificação."
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <Input
            label="Nome da categoria *"
            placeholder="Ex: Bebidas, Limpeza, Ferramentas..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Cor de identificação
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

          <Input
            label="Descrição (opcional)"
            placeholder="Ex: Produtos de reposição diária"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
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

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Excluir categoria"
        description="Os itens desta categoria não serão excluídos — apenas ficarão sem categoria."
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
              disabled={deletingBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              loading={deletingBusy}
            >
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
