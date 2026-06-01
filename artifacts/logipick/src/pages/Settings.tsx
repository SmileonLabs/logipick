import { useState } from "react";
import { useChangePassword } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, KeyRound } from "lucide-react";

export default function Settings() {
  const { toast } = useToast();
  const changePassword = useChangePassword();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (newPassword.length < 8) {
      toast({ variant: "destructive", title: "새 비밀번호는 8자 이상이어야 합니다" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "새 비밀번호가 일치하지 않습니다" });
      return;
    }

    changePassword.mutate(
      { data: { currentPassword, newPassword } },
      {
        onSuccess: () => {
          toast({ title: "비밀번호가 변경되었습니다" });
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
        onError: () => {
          toast({ variant: "destructive", title: "현재 비밀번호가 올바르지 않습니다" });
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

      <div className="px-4 md:px-8 py-6 max-w-lg">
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
                  data-testid="input-current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">새 비밀번호</Label>
                <Input
                  id="newPassword"
                  type="password"
                  data-testid="input-new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8자 이상"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">새 비밀번호 확인</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  data-testid="input-confirm-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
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
