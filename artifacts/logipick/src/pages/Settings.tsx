import { useState } from "react";
import { useChangePassword, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, KeyRound, Building2 } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "운영 관리자",
  ADMIN: "기업 관리자",
  EMPLOYEE: "임직원",
};

export default function Settings() {
  const { toast } = useToast();
  const changePassword = useChangePassword();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nextErrors: { current?: string; next?: string; confirm?: string } = {};
    if (!currentPassword) nextErrors.current = "현재 비밀번호를 입력하세요";
    if (newPassword.length < 8) nextErrors.next = "새 비밀번호는 8자 이상이어야 합니다";
    if (confirmPassword !== newPassword) nextErrors.confirm = "새 비밀번호가 일치하지 않습니다";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    changePassword.mutate(
      { data: { currentPassword, newPassword } },
      {
        onSuccess: () => {
          toast({ title: "비밀번호가 변경되었습니다" });
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
          setErrors({});
        },
        onError: () => {
          setErrors({ current: "현재 비밀번호가 올바르지 않습니다" });
        },
      },
    );
  }

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-white px-4 md:px-8 pt-5 pb-4 border-b border-gray-100">
        <h1 className="text-lg font-bold text-gray-900">설정</h1>
        <p className="text-sm text-gray-500 mt-0.5">계정 보안을 관리합니다</p>
      </div>

      <div className="px-4 md:px-8 py-6 max-w-lg space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                <Building2 className="w-4 h-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">계정 정보</CardTitle>
                <CardDescription>내 계정 및 회사 정보</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <ProfileRow label="회사명" value={me?.company?.name ?? "-"} testId="text-profile-company" />
              <ProfileRow label="사업자번호" value={me?.company?.businessNumber ?? "-"} testId="text-profile-business-number" />
              <ProfileRow label="담당자" value={me?.name ?? "-"} testId="text-profile-name" />
              <ProfileRow label="이메일" value={me?.email ?? "-"} testId="text-profile-email" />
              <ProfileRow label="권한" value={(me?.role && ROLE_LABEL[me.role]) ?? me?.role ?? "-"} testId="text-profile-role" />
              <ProfileRow
                label="여신 한도"
                value={me?.company ? `${me.company.creditLimit.toLocaleString("ko-KR")}원` : "-"}
                testId="text-profile-credit"
              />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                <KeyRound className="w-4 h-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">비밀번호 변경</CardTitle>
                <CardDescription>안전을 위해 주기적으로 변경하세요</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">현재 비밀번호</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  data-testid="input-current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (errors.current) setErrors((p) => ({ ...p, current: undefined }));
                  }}
                  aria-invalid={!!errors.current}
                />
                {errors.current && (
                  <p className="text-xs text-red-500" data-testid="error-current-password">{errors.current}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">새 비밀번호</Label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  data-testid="input-new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (errors.next) setErrors((p) => ({ ...p, next: undefined }));
                  }}
                  placeholder="8자 이상"
                  aria-invalid={!!errors.next}
                />
                {errors.next && (
                  <p className="text-xs text-red-500" data-testid="error-new-password">{errors.next}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">새 비밀번호 확인</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  data-testid="input-confirm-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }));
                  }}
                  aria-invalid={!!errors.confirm}
                />
                {errors.confirm && (
                  <p className="text-xs text-red-500" data-testid="error-confirm-password">{errors.confirm}</p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                data-testid="button-change-password"
                disabled={changePassword.isPending}
              >
                {changePassword.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                비밀번호 변경
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ProfileRow({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="font-medium text-foreground text-right truncate" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
