import { useState } from "react";
import {
  useAdminListProducts,
  getAdminListProductsQueryKey,
  useAdminListCategories,
  getAdminListCategoriesQueryKey,
  useAdminCreateProduct,
  useAdminUpdateProduct,
  useAdminDeleteProduct,
  type AdminProduct,
  type AdminProductInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Pencil, Trash2, Package, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { formatWon, assetUrl } from "@/lib/format";

type FormState = {
  name: string;
  description: string;
  categoryId: string;
  brand: string;
  price: string;
  imageUrl: string;
  source: "COUPANG" | "NAVER";
  externalUrl: string;
  rating: string;
  reviewCount: string;
  discountRate: string;
  isFeatured: boolean;
  isNew: boolean;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: "",
  description: "",
  categoryId: "",
  brand: "",
  price: "",
  imageUrl: "",
  source: "COUPANG",
  externalUrl: "",
  rating: "0",
  reviewCount: "0",
  discountRate: "0",
  isFeatured: false,
  isNew: false,
  isActive: true,
};

function toForm(p: AdminProduct): FormState {
  return {
    name: p.name,
    description: p.description ?? "",
    categoryId: String(p.categoryId),
    brand: p.brand ?? "",
    price: String(p.price),
    imageUrl: p.imageUrl,
    source: p.source as "COUPANG" | "NAVER",
    externalUrl: p.externalUrl,
    rating: String(p.rating),
    reviewCount: String(p.reviewCount),
    discountRate: String(p.discountRate),
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    isActive: p.isActive,
  };
}

export default function AdminProducts() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: products, isLoading } = useAdminListProducts();
  const { data: categories } = useAdminListCategories({
    query: { queryKey: getAdminListCategoriesQueryKey() },
  });

  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);
  const [query, setQuery] = useState("");

  const createMut = useAdminCreateProduct();
  const updateMut = useAdminUpdateProduct();
  const deleteMut = useAdminDeleteProduct();
  const saving = createMut.isPending || updateMut.isPending;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: getAdminListProductsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getAdminListCategoriesQueryKey() });
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(p: AdminProduct) {
    setEditing(p);
    setForm(toForm(p));
    setDialogOpen(true);
  }

  function buildPayload(): AdminProductInput | null {
    if (!form.name.trim() || !form.categoryId || !form.price || !form.imageUrl.trim() || !form.externalUrl.trim()) {
      toast({ title: "필수 항목을 입력해주세요", description: "상품명, 카테고리, 가격, 이미지 URL, 원본 URL은 필수입니다.", variant: "destructive" });
      return null;
    }
    return {
      name: form.name.trim(),
      description: form.description.trim() || null,
      categoryId: Number(form.categoryId),
      brand: form.brand.trim() || null,
      price: Number(form.price),
      imageUrl: form.imageUrl.trim(),
      source: form.source,
      externalUrl: form.externalUrl.trim(),
      rating: Number(form.rating) || 0,
      reviewCount: Number(form.reviewCount) || 0,
      discountRate: Number(form.discountRate) || 0,
      isFeatured: form.isFeatured,
      isNew: form.isNew,
      isActive: form.isActive,
    };
  }

  function handleSave() {
    const payload = buildPayload();
    if (!payload) return;
    if (editing) {
      updateMut.mutate(
        { id: editing.id, data: payload },
        {
          onSuccess: () => {
            invalidate();
            setDialogOpen(false);
            toast({ title: "상품이 수정되었습니다" });
          },
          onError: () => toast({ title: "수정 실패", variant: "destructive" }),
        }
      );
    } else {
      createMut.mutate(
        { data: payload },
        {
          onSuccess: () => {
            invalidate();
            setDialogOpen(false);
            toast({ title: "상품이 등록되었습니다" });
          },
          onError: () => toast({ title: "등록 실패", variant: "destructive" }),
        }
      );
    }
  }

  function handleDelete() {
    if (!deleteTarget) return;
    deleteMut.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => {
          invalidate();
          setDeleteTarget(null);
          toast({ title: "상품이 삭제되었습니다" });
        },
        onError: () => {
          setDeleteTarget(null);
          toast({ title: "삭제 실패", variant: "destructive" });
        },
      }
    );
  }

  const filtered = (products ?? []).filter((p) =>
    query.trim() ? p.name.toLowerCase().includes(query.trim().toLowerCase()) : true
  );

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-white px-4 md:px-8 pt-5 pb-3 border-b border-gray-100 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h1 className="text-lg md:text-xl font-bold text-gray-900">상품 관리</h1>
          <Button data-testid="button-add-product" onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" />
            상품 등록
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            data-testid="input-search-products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="상품명 검색"
            className="pl-9 w-full md:w-72"
          />
        </div>
      </div>

      <div className="px-4 md:px-8 py-4 max-w-5xl">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Package className="w-10 h-10 text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">등록된 상품이 없습니다</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => (
              <div
                key={p.id}
                data-testid={`product-${p.id}`}
                className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 p-3"
              >
                <img
                  src={assetUrl(p.imageUrl)}
                  alt={p.name}
                  className="w-14 h-14 rounded-lg object-cover bg-gray-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-gray-900 text-sm truncate">{p.name}</p>
                    {!p.isActive && (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">비활성</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">
                    {p.categoryName ?? "-"} · {p.brand ?? "브랜드 없음"} · {p.source}
                  </p>
                  <p className="text-sm font-bold text-gray-900 mt-0.5">
                    {formatWon(p.logipickPrice)}
                    <span className="text-xs font-normal text-gray-400 ml-1">(원가 {formatWon(p.price)})</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    data-testid={`button-edit-${p.id}`}
                    onClick={() => openEdit(p)}
                    className="p-2 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                    aria-label="수정"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    data-testid={`button-delete-${p.id}`}
                    onClick={() => setDeleteTarget(p)}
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
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "상품 수정" : "상품 등록"}</DialogTitle>
            <DialogDescription>로지픽 가격은 원가에 5% 마진이 자동 적용됩니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label htmlFor="p-name">상품명 *</Label>
              <Input id="p-name" data-testid="input-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="p-desc">설명</Label>
              <Textarea id="p-desc" data-testid="input-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>카테고리 *</Label>
                <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                  <SelectTrigger data-testid="select-category">
                    <SelectValue placeholder="선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories?.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>출처 *</Label>
                <Select value={form.source} onValueChange={(v) => setForm({ ...form, source: v as "COUPANG" | "NAVER" })}>
                  <SelectTrigger data-testid="select-source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="COUPANG">쿠팡</SelectItem>
                    <SelectItem value="NAVER">네이버</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="p-brand">브랜드</Label>
                <Input id="p-brand" data-testid="input-brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="p-price">원가(원) *</Label>
                <Input id="p-price" data-testid="input-price" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
            </div>
            <div>
              <Label htmlFor="p-img">이미지 URL *</Label>
              <Input id="p-img" data-testid="input-imageUrl" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="/catalog/example_1.jpg 또는 https://..." />
            </div>
            <div>
              <Label htmlFor="p-url">원본 상품 URL *</Label>
              <Input id="p-url" data-testid="input-externalUrl" value={form.externalUrl} onChange={(e) => setForm({ ...form, externalUrl: e.target.value })} placeholder="https://..." />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="p-rating">평점</Label>
                <Input id="p-rating" data-testid="input-rating" type="number" step="0.1" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="p-review">리뷰수</Label>
                <Input id="p-review" data-testid="input-reviewCount" type="number" value={form.reviewCount} onChange={(e) => setForm({ ...form, reviewCount: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="p-disc">할인율(%)</Label>
                <Input id="p-disc" data-testid="input-discountRate" type="number" value={form.discountRate} onChange={(e) => setForm({ ...form, discountRate: e.target.value })} />
              </div>
            </div>
            <div className="flex items-center gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isFeatured} onCheckedChange={(v) => setForm({ ...form, isFeatured: v })} data-testid="switch-featured" />
                추천
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isNew} onCheckedChange={(v) => setForm({ ...form, isNew: v })} data-testid="switch-new" />
                신상품
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} data-testid="switch-active" />
                노출
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>취소</Button>
            <Button data-testid="button-save-product" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>상품을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" 상품이 영구 삭제됩니다. 이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete" onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700">
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
