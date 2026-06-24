"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Check, Pencil, Archive, ArchiveRestore, X } from "lucide-react";
import type { CategoryOption } from "@/lib/categories";
import {
  createCategory,
  updateCategory,
  setCategoryArchived,
} from "@/app/actions/categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { t } from "@/lib/i18n";

export function CategoriesManager({
  categories,
}: {
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [newLabel, setNewLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setAdding(true);
    const res = await createCategory(newLabel);
    setAdding(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Catégorie ajoutée.");
    setNewLabel("");
    router.refresh();
  }

  async function saveEdit(id: string) {
    const res = await updateCategory(id, editLabel);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Catégorie renommée.");
    setEditingId(null);
    router.refresh();
  }

  async function toggleArchive(c: CategoryOption) {
    const res = await setCategoryArchived(c.id, !c.archived);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(c.archived ? "Catégorie réactivée." : "Catégorie archivée.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex gap-2">
        <Input
          placeholder={t.categories.name}
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          className="max-w-xs"
        />
        <Button type="submit" size="sm" disabled={adding || !newLabel.trim()}>
          <Plus className="size-4" />
          {t.categories.add}
        </Button>
      </form>

      <p className="text-xs text-muted-foreground">{t.categories.archivedHint}</p>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.categories.name}</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">{t.common.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id} className={c.archived ? "opacity-60" : ""}>
                <TableCell className="font-medium">
                  {editingId === c.id ? (
                    <Input
                      autoFocus
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveEdit(c.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="max-w-xs"
                    />
                  ) : (
                    c.label
                  )}
                </TableCell>
                <TableCell>
                  {c.archived ? (
                    <Badge variant="outline" className="text-muted-foreground">
                      {t.categories.archived}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-positive">
                      {t.categories.active}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {editingId === c.id ? (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t.common.save}
                          onClick={() => saveEdit(c.id)}
                        >
                          <Check className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t.common.cancel}
                          onClick={() => setEditingId(null)}
                        >
                          <X className="size-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t.common.edit}
                          onClick={() => {
                            setEditingId(c.id);
                            setEditLabel(c.label);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={
                            c.archived
                              ? t.categories.unarchive
                              : t.categories.archive
                          }
                          onClick={() => toggleArchive(c)}
                        >
                          {c.archived ? (
                            <ArchiveRestore className="size-4" />
                          ) : (
                            <Archive className="size-4" />
                          )}
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {categories.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-10 text-center text-muted-foreground"
                >
                  {t.categories.empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
