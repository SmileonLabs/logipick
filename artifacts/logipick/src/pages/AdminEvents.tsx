import { useState } from "react";
import {
  useAdminListEvents,
  getAdminListEventsQueryKey,
  useAdminCreateEvent,
  useAdminUpdateEvent,
  useAdminDeleteEvent,
  type AdminEvent,
  type AdminEventInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Pencil, Trash2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

type FormState = {
  title: string;
  subtitle: string;
  imageUrl: string;
  bgColor: string;
  linkUrl: string;
  sortOrder: string;
  isActive: boolean;
};

const emptyForm: FormState = {
  title: "",
  subtitle: "",
  imageUrl: "",
  bgColor: "#03C75A",
  linkUrl: "",
  sortOrder: "0",
  isActive: true,
};

export default function AdminEvents() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: events, isLoading } = useAdminListEvents({
    query: { queryKey: getAdminListEventsQueryKey() },
  });

  const [editing, setEditing] = useState<AdminEvent | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AdminEvent | null>(null);

  const createMut = useAdminCreateEvent();
  const updateMut = useAdminUpdateEvent();
  const deleteMut = useAdminDeleteEvent();
  const saving = createMut.isPending || updateMut.isPending;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: getAdminListEventsQueryKey() });
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(ev: AdminEvent) {
    setEditing(ev);
    setForm({
      title: ev.title,
      subtitle: ev.subtitle ?? "",
      imageUrl: ev.imageUrl ?? "",
      bgColor: ev.bgColor,
      linkUrl: ev.linkUrl ?? "",
      sortOrder: String(ev.sortOrder),
      isActive: ev.isActive,
    });
    setDialogOpen(true);
  }

  function handleSave() {
    if (!form.title.trim()) {
      toast({ title: "제목은 필수입니다", variant: "destructive" });
      return;
    }
    const payload: AdminEventInput = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      bgColor: form.bgColor.trim() || "#03C75A",
      linkUrl: form.linkUrl.trim() || null,
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
    };
    if (editing) {
      updateMut.mutate(
        { id: editing.id, data: payload },
        { onSuccess: () => { invalidate(); setDialogOpen(false); toast({ title: "이벤트가 수정되었습니다" }); }, onError: () => toast({ title: "수정 실패", variant: "destructive" }) }
      );
    } else {
      createMut.mutate(
        { data: payload },
        { onSuccess: () => { invalidate(); setDialogOpen(false); toast({ title: "이벤트가 등록되었습니다" }); }, onError: () => toast({ title: "등록 실패", variant: "destructive" }) }
      );
    }
  }

  function handleDelete() {
    if (!deleteTarget) return;
    deleteMut.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "이벤트가 삭제되었습니다" }); },
        onError: () => { setDeleteTarget(null); toast({ title: "삭제 실패", variant: "destructive" }); },
      }
    );
  }

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-white px-4 md:px-8 pt-5 pb-3 border-b border-gray-100 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg md:text-xl font-bold text-gray-900">이벤트 관리</h1>
          <Button data-testid="button-add-event" onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" />
            이벤트 등록
          </Button>
        </div>
      </div>

      <div className="px-4 md:px-8 py-4 max-w-3xl">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !events || events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Megaphone className="w-10 h-10 text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">등록된 이벤트가 없습니다</p>
          </div>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                data-testid={`event-${ev.id}`}
                className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 p-3 overflow-hidden"
              >
                <div
                  className="w-16 h-12 rounded-lg shrink-0 flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: ev.bgColor }}
                >
                  배너
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-gray-900 text-sm truncate">{ev.title}</p>
                    {!ev.isActive && (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">비활성</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">
                    {ev.subtitle ?? "부제 없음"} · 순서 {ev.sortOrder}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    data-testid={`button-edit-event-${ev.id}`}
                    onClick={() => openEdit(ev)}
                    className="p-2 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                    aria-label="수정"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    data-testid={`button-delete-event-${ev.id}`}
                    onClick={() => setDeleteTarget(ev)}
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
            <DialogTitle>{editing ? "이벤트 수정" : "이벤트 등록"}</DialogTitle>
            <DialogDescription>홈 화면 상단 배너에 노출되는 프로모션 정보입니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label htmlFor="e-title">제목 *</Label>
              <Input id="e-title" data-testid="input-event-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="e-subtitle">부제</Label>
              <Input id="e-subtitle" data-testid="input-event-subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="e-bg">배경색</Label>
                <div className="flex items-center gap-2">
                  <Input id="e-bg" data-testid="input-event-bgColor" value={form.bgColor} onChange={(e) => setForm({ ...form, bgColor: e.target.value })} />
                  <span className="w-8 h-8 rounded shrink-0 border border-gray-200" style={{ backgroundColor: form.bgColor }} />
                </div>
              </div>
              <div>
                <Label htmlFor="e-sort">정렬 순서</Label>
                <Input id="e-sort" data-testid="input-event-sort" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
              </div>
            </div>
            <div>
              <Label htmlFor="e-img">이미지 URL</Label>
              <Input id="e-img" data-testid="input-event-imageUrl" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="선택 사항" />
            </div>
            <div>
              <Label htmlFor="e-link">링크 URL</Label>
              <Input id="e-link" data-testid="input-event-linkUrl" value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} placeholder="/category/office" />
            </div>
            <label className="flex items-center gap-2 text-sm pt-1">
              <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} data-testid="switch-event-active" />
              노출
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>취소</Button>
            <Button data-testid="button-save-event" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이벤트를 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.title}" 이벤트가 영구 삭제됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete-event" onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700">
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
