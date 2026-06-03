import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Package } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("올바른 이메일 주소를 입력하세요"),
  password: z.string().min(1, "비밀번호를 입력하세요"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const login = useLogin();

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  function onSubmit(data: LoginForm) {
    login.mutate(
      { data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          setLocation("/");
        },
        onError: () => {
          form.setError("password", { message: "이메일 또는 비밀번호가 올바르지 않습니다" });
        },
      }
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-primary flex-col justify-between p-12">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-primary-foreground/10 flex items-center justify-center">
            <span className="text-primary-foreground text-xs font-bold">LP</span>
          </div>
          <span className="text-primary-foreground font-bold text-lg tracking-tight">Logipick</span>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-primary-foreground leading-tight mb-4">
            기업 구매의<br />새로운 기준
          </h1>
          <p className="text-primary-foreground/70 text-lg leading-relaxed">
            쿠팡, 네이버 상품을 한 번에.<br />
            후불 여신 정산으로 더 스마트하게.
          </p>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-primary-foreground/80 text-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground/60" />
            여신 한도 실시간 모니터링
          </div>
          <div className="flex items-center gap-3 text-primary-foreground/80 text-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground/60" />
            쿠팡·네이버 통합 구매 대행
          </div>
          <div className="flex items-center gap-3 text-primary-foreground/80 text-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground/60" />
            월별 자동 정산 및 세금계산서
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-6 lg:hidden">
              <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
                <span className="text-primary-foreground text-xs font-bold">LP</span>
              </div>
              <span className="font-bold text-foreground tracking-tight">Logipick</span>
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-1">로그인</h2>
            <p className="text-muted-foreground text-sm">기업 계정으로 로그인하세요</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>이메일</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="input-email"
                        type="email"
                        autoComplete="username"
                        placeholder="admin@company.kr"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>비밀번호</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="input-password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="비밀번호 입력"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                data-testid="button-submit"
                type="submit"
                className="w-full"
                disabled={login.isPending}
              >
                {login.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                로그인
              </Button>
            </form>
          </Form>

          <div className="mt-6 p-3 rounded-md bg-muted border border-border space-y-2">
            <p className="text-xs font-medium text-muted-foreground">테스트 계정</p>
            <div>
              <p className="text-xs font-semibold text-foreground">관리자 (ADMIN)</p>
              <p className="text-xs text-foreground">admin@technosolution.kr / admin1234</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">직원 (EMPLOYEE)</p>
              <p className="text-xs text-foreground">su@technosolution.kr / pass1234</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">운영자 (SUPER_ADMIN)</p>
              <p className="text-xs text-foreground">ops@logipick.kr / logipick1234</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
