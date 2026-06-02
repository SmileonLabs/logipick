import { useState } from "react";
import {
  useAdminListCategories,
  getAdminListCategoriesQueryKey,
  useAdminCreateCategory,
  useAdminUpdateCategory,
  useAdminDeleteCategory,
  type AdminCategory,
  type AdminCategoryInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Pencil, Trash2, FolderTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

type FormState = { name: string; slug: string; icon: string; sortOrder: string };
const emptyForm: FormState = { name: "", slug: "", icon: "", sortOrder: "0" };

export default function AdminCategories() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: categories, isLoading } = useAdminListCategories({
    query: { queryKey: getAdminListCategoriesQueryKey() },
  });

  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);

  const createMut = useAdminCreateCategory();
  const updateMut = useAdminUpdateCategory();
  const deleteMut = useAdminDeleteCategory();
  const saving = createMut.isPending || updateMut.isPending;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: getAdminListCategoriesQueryKey() });
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(c: AdminCategory) {
    setEditing(c);
    setForm({ name: c.name, slug: c.slug, icon: c.icon ?? "", sortOrder: String(c.sortOrder) });
    setDialogOpen(true);
  }

  function handleSave() {
    if (!form.name.trim() || !form.slug.trim()) {
      toast({ title: "이름과 슬러그는 필수입니다", variant: "destructive" });
      return;
    }
    const payload: AdminCategoryInput = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      icon: form.icon.trim() || null,
      sortOrder: Number(form.sortOrder) || 0,
    };
    const onError = (e: unknown) => {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast({ title: msg ?? "저장 실패", variant: "destructive" });
    };
    if (editing) {
      updateMut.mutate(
        { id: editing.id, data: payload },
        { onSuccess: () => { invalidate(); setDialogOpen(false); toast({ title: "카테고리가 수정되었습니다" }); }, onError }
      );
    } else {
      createMut.mutate(
        { data: payload },
        { onSuccess: () => { invalidate(); setDialogOpen(false); toast({ title: "카테고리가 등록되었습니다" }); }, onError }
      );
    }
  }

  function handleDelete() {
    if (!deleteTarget) return;
    deleteMut.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "카테고리가 삭제되었습니다" }); },
        onError: (e) => {
          const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
          setDeleteTarget(null);
          toast({ title: msg ?? "삭제 실패", variant: "destructive" });
        },
      }
    );
  }

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-white px-4 md:px-8 pt-5 pb-3 border-b border-gray-100 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg md:text-xl font-bold text-gray-900">카테고리 관리</h1>
          <Button data-testid="button-add-category" onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" />
            카테고리 등록
          </Button>
        </div>
      </div>

      <div className="px-4 md:px-8 py-4 max-w-3xl">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !categories || categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <FolderTree className="w-10 h-10 text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">등록된 카테고리가 없습니다</p>
          </div>
        ) : (
          <div className="space-y-2">
            {categories.map((c) => (
              <div
                key={c.id}
                data-testid={`category-${c.id}`}
                className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 p-3.5"
              >
                <span className="text-2xl shrink-0 w-8 text-center">{c.icon ?? "📦"}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900 text-sm truncate">{c.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">/{c.slug} · 상품 {c.productCount}개 · 순서 {c.sortOrder}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    data-testid={`button-edit-category-${c.id}`}
                    onClick={() => openEdit(c)}
                    className="p-2 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                    aria-label="수정"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    data-testid={`button-delete-category-${c.id}`}
                    onClick={() => setDeleteTarget(c)}
                    className="p-2 rounded-md text-gray-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "카테고리 수정" : "카테고리 등록"}</DialogTitle>
            <DialogDescription>슬러그는 URL 경로에 사용됩니다 (예: /category/office).</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label htmlFor="c-name">이름 *</Label>
              <Input id="c-name" data-testid="input-category-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="c-slug">슬러그 *</Label>
              <Input id="c-slug" data-testid="input-category-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="office" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="c-icon">아이콘(이모지)</Label>
                <Input id="c-icon" data-testid="input-category-icon" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="🖥️" />
              </div>
              <div>
                <Label htmlFor="c-sort">정렬 순서</Label>
                <Input id="c-sort" data-testid="input-category-sort" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>취소</Button>
            <Button data-testid="button-save-category" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>카테고리를 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" 카테고리를 삭제합니다. 상품이 남아있으면 삭제할 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete-category" onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700">
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
