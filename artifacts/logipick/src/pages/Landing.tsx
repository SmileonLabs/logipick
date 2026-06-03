import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  ShoppingCart,
  CreditCard,
  FileText,
  Laptop,
  Smartphone,
  Share2,
  TrendingDown,
  Building2,
  ShieldCheck,
  Wallet,
  MousePointerClick,
  Sparkles,
  ShieldAlert,
  Gauge,
  Search,
  Replace,
  Bot,
  RefreshCcw,
  Clock,
  ThumbsUp,
  Cloud,
  CalendarDays,
  ArrowLeftRight,
  MessageSquareText,
  Zap,
  Package,
  BarChart2,
  Coffee,
  Download,
  Plus,
  Monitor,
  Globe,
} from "lucide-react";
import BookmarkletButton from "@/components/BookmarkletButton";

const fadeIn = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" as const },
  },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
    },
  },
};

export default function LandingPage() {
  const [installPrompt, setInstallPrompt] = React.useState<
    (Event & { prompt: () => Promise<void> }) | null
  >(null);
  const [installed, setInstalled] = React.useState(false);

  React.useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as Event & { prompt: () => Promise<void> });
    };
    const installedHandler = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-300 font-sans selection:bg-[#03C75A]/30 overflow-x-hidden">
      {/* Background Glow */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#03C75A] rounded-full blur-[150px] opacity-[0.15]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[#03C75A] rounded-full blur-[150px] opacity-[0.1]" />
      </div>

      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#0F172A]/80 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-[#03C75A] to-emerald-400 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-slate-900" />
            </div>
            <span className="text-xl font-bold text-white tracking-tight">
              로지픽
            </span>
          </div>
          <nav>
            <Link
              href="/login"
              className="px-6 py-2.5 rounded-full bg-[#03C75A]/10 text-[#03C75A] hover:bg-[#03C75A]/20 transition-colors font-medium border border-[#03C75A]/30"
            >
              로그인 / 시작하기
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 pt-20">
        {/* 1. Hero Section */}
        <section className="relative min-h-[90vh] flex items-center justify-center pt-20 pb-32 px-6">
          <div className="max-w-5xl mx-auto text-center">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="space-y-8"
            >
              <motion.div
                variants={fadeIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-800/50 border border-slate-700 text-sm font-medium text-slate-300"
              >
                <span className="flex h-2 w-2 rounded-full bg-[#03C75A] animate-pulse"></span>
                AI CART · AI 구매 사원 내장 · B2B 후불 정산 플랫폼
              </motion.div>

              <motion.h1
                variants={fadeIn}
                className="text-5xl md:text-7xl font-extrabold text-white leading-tight tracking-tight"
              >
                쿠팡·네이버 쇼핑{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#03C75A] to-emerald-300">
                  그대로
                </span>
                ,<br />
                결제는 한 달 뒤{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#03C75A] to-emerald-300">
                  후불 정산으로!
                </span>
              </motion.h1>

              <motion.p
                variants={fadeIn}
                className="text-xl md:text-2xl text-slate-400 max-w-3xl mx-auto leading-relaxed"
              >
                AI 구매 사원이 재고 소진을 예측하고, 최저가를 소싱해, 결의서를
                자동 작성합니다.
                <br className="hidden md:block" />
                법인카드 선결제와 영수증 처리의 늪에서 벗어나세요.
              </motion.p>

              <motion.div
                variants={fadeIn}
                className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-4"
              >
                <Link
                  href="/login"
                  className="group px-8 py-4 rounded-full bg-[#03C75A] text-slate-900 font-bold text-lg hover:bg-emerald-400 transition-all hover:shadow-[0_0_30px_rgba(3,199,90,0.4)] flex items-center gap-2"
                >
                  AI 구매 사원 체험하기
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
                {installed ? (
                  <div className="px-8 py-4 rounded-full bg-slate-800 text-[#03C75A] font-medium text-lg border border-[#03C75A]/30 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    설치 완료!
                  </div>
                ) : installPrompt ? (
                  <button
                    onClick={handleInstall}
                    className="group px-8 py-4 rounded-full bg-slate-800 text-white font-medium text-lg border border-slate-700 hover:border-[#03C75A]/50 hover:bg-slate-700 transition-all flex items-center gap-2"
                  >
                    <Download className="w-5 h-5 text-[#03C75A] group-hover:scale-110 transition-transform" />
                    앱으로 설치하기
                  </button>
                ) : null}
                <div className="px-8 py-4 rounded-full bg-slate-800 text-white font-medium text-lg border border-slate-700 flex items-center gap-2">
                  월 통합 세금계산서 1건
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* 2. Problem Section */}
        <section className="py-24 bg-slate-900/50 border-y border-slate-800">
          <div className="max-w-7xl mx-auto px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-16"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                기존 기업 소모품 구매의 3대 페인 포인트
              </h2>
              <p className="text-lg text-slate-400">
                왜 우리는 더 비싸게, 더 불편하게 구매해야 했을까요?
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="bg-slate-800/40 border border-slate-700 rounded-2xl p-8 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-red-500/10 rounded-lg">
                    <Building2 className="w-6 h-6 text-red-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white">
                    기존 MRO 폐쇄몰
                  </h3>
                </div>
                <ul className="space-y-4">
                  <li className="flex gap-3 text-slate-300">
                    <XCircle className="w-6 h-6 text-red-400 shrink-0" />
                    <span>한정된 품목 공급으로 원하는 상품 찾기 어려움</span>
                  </li>
                  <li className="flex gap-3 text-slate-300">
                    <XCircle className="w-6 h-6 text-red-400 shrink-0" />
                    <span>
                      폐쇄몰 특유의 <strong>고가 정책</strong>으로 불필요한 비용
                      지출 지속
                    </span>
                  </li>
                </ul>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="bg-slate-800/40 border border-slate-700 rounded-2xl p-8 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-red-500/10 rounded-lg">
                    <ShoppingCart className="w-6 h-6 text-red-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white">
                    일반 쇼핑몰 직접 구매
                  </h3>
                </div>
                <ul className="space-y-4">
                  <li className="flex gap-3 text-slate-300">
                    <XCircle className="w-6 h-6 text-red-400 shrink-0" />
                    <span>매번 법인카드로 선결제해야 하는 번거로움</span>
                  </li>
                  <li className="flex gap-3 text-slate-300">
                    <XCircle className="w-6 h-6 text-red-400 shrink-0" />
                    <span>
                      수십 장의 카드 영수증 수집, 증빙 누락 및 지출결의 리스크
                    </span>
                  </li>
                </ul>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mt-16 max-w-4xl mx-auto text-center"
            >
              <div className="inline-block relative">
                <div className="absolute inset-0 bg-[#03C75A]/20 blur-xl rounded-full"></div>
                <blockquote className="relative text-xl md:text-2xl font-medium text-white italic px-8 py-4 border-l-4 border-[#03C75A] bg-slate-800/30 rounded-r-xl">
                  "쿠팡·네이버가 훨씬 저렴하고 다양하지만,{" "}
                  <span className="text-[#03C75A]">증빙의 한계</span> 때문에
                  쓰지 못했던 현실"
                </blockquote>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. Solution Comparison */}
        <section className="py-24 relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 relative z-10">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-16"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                로지픽 도입 후의 변화
              </h2>
              <p className="text-lg text-slate-400">
                모든 구매 프로세스가 단순하고 명확해집니다.
              </p>
            </motion.div>

            <div className="max-w-5xl mx-auto overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/80 shadow-2xl backdrop-blur-sm">
              <div className="grid grid-cols-3 bg-slate-800/50 p-6 border-b border-slate-700">
                <div className="font-semibold text-slate-400">구분</div>
                <div className="font-semibold text-slate-400">
                  기존 방식 (직접 구매/폐쇄몰)
                </div>
                <div className="font-bold text-[#03C75A] text-lg">
                  로지픽(Logipick)
                </div>
              </div>

              <div className="divide-y divide-slate-800">
                <div className="grid grid-cols-3 p-6 items-center hover:bg-slate-800/30 transition-colors">
                  <div className="font-medium text-white flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5 text-slate-400" /> 상품
                    다양성
                  </div>
                  <div className="text-slate-400">
                    폐쇄몰의 한정된 품목 공급
                  </div>
                  <div className="text-white font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                    <span>
                      쿠팡·네이버 쇼핑 수억 개 상품{" "}
                      <strong>제한 없이 소싱</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 p-6 items-center hover:bg-slate-800/30 transition-colors">
                  <div className="font-medium text-white flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-slate-400" /> 결제 방식
                  </div>
                  <div className="text-slate-400">
                    법인카드 선결제 또는 개인 청구
                  </div>
                  <div className="text-white font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                    <span>
                      개별 결제 제로화, 부여된 여신 한도 내{" "}
                      <strong>후불 구매</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 p-6 items-center hover:bg-slate-800/30 transition-colors">
                  <div className="font-medium text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-slate-400" /> 회계/증빙
                  </div>
                  <div className="text-slate-400">
                    수십 장의 영수증 수집, 지출 결의
                  </div>
                  <div className="text-white font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                    <span>
                      월말 <strong>단 1건의 통합 세금계산서</strong>로 정산 끝
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 p-6 items-center hover:bg-slate-800/30 transition-colors">
                  <div className="font-medium text-white flex items-center gap-2">
                    <TrendingDown className="w-5 h-5 text-slate-400" /> 구매
                    단가
                  </div>
                  <div className="text-slate-400">폐쇄몰 전용 고가 정책</div>
                  <div className="text-white font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                    <span>
                      쿠팡 와우 회원가, 네이버{" "}
                      <strong>최저가 경쟁력 유지</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. How it Works (PC & Mobile UX) */}
        <section className="py-24 bg-slate-900/50 border-y border-slate-800">
          <div className="max-w-7xl mx-auto px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-16"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                놀랍도록 쉬운 로지픽 AI CART 담기
              </h2>
              <p className="text-lg text-slate-400">
                AI가 쿠팡 네이버 쇼핑에 있는 원하는 상품을 로지픽 장바구니로
                가져와요!
              </p>
            </motion.div>

            <div className="grid lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
              {/* PC Flow */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-slate-800/30 rounded-3xl p-8 lg:p-12 border border-slate-700 relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Laptop className="w-32 h-32 text-[#03C75A]" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-[#03C75A]/20 rounded-xl">
                      <Laptop className="w-8 h-8 text-[#03C75A]" />
                    </div>
                    <h3 className="text-2xl font-bold text-white">
                      PC 환경 (북마클릿)
                    </h3>
                  </div>

                  <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-700 mb-8">
                    <p className="text-sm font-medium text-slate-400 mb-4 text-center">
                      아래 버튼을 브라우저 북마크바로 드래그해서 설치하세요
                    </p>
                    <div className="flex justify-center">
                      <BookmarkletButton className="bg-[#03C75A] text-slate-900 font-bold px-8 py-3 rounded-full shadow-[0_0_20px_rgba(3,199,90,0.3)] hover:shadow-[0_0_30px_rgba(3,199,90,0.5)] cursor-grab active:cursor-grabbing border-2 border-emerald-300/50 flex items-center gap-2 transition-all">
                        <MousePointerClick className="w-5 h-5" />
                        AI CART
                      </BookmarkletButton>
                    </div>
                  </div>

                  <div className="space-y-6 relative before:absolute before:inset-0 before:ml-[1.125rem] before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-700 before:to-transparent">
                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-900 bg-slate-800 text-slate-400 group-hover:text-[#03C75A] group-hover:border-[#03C75A]/30 transition-colors shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow">
                        1
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] p-4 rounded-xl bg-slate-800/50 border border-slate-700 group-hover:border-slate-600 transition-colors">
                        <p className="font-semibold text-white">
                          쿠팡/네이버 상품 탐색
                        </p>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-900 bg-[#03C75A] text-slate-900 font-bold shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_15px_rgba(3,199,90,0.5)]">
                        2
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] p-4 rounded-xl bg-[#03C75A]/10 border border-[#03C75A]/30">
                        <p className="font-semibold text-white">
                          북마크 '로지픽에 담기' 클릭
                        </p>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-900 bg-slate-800 text-slate-400 group-hover:text-[#03C75A] group-hover:border-[#03C75A]/30 transition-colors shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow">
                        3
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] p-4 rounded-xl bg-slate-800/50 border border-slate-700 group-hover:border-slate-600 transition-colors">
                        <p className="font-semibold text-white">
                          장바구니 자동 담기 완료
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Mobile Flow */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 }}
                className="bg-slate-800/30 rounded-3xl p-8 lg:p-12 border border-slate-700 relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Smartphone className="w-32 h-32 text-[#03C75A]" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-[#03C75A]/20 rounded-xl">
                      <Smartphone className="w-8 h-8 text-[#03C75A]" />
                    </div>
                    <h3 className="text-2xl font-bold text-white">
                      모바일 환경 (PWA 공유)
                    </h3>
                  </div>

                  <div className="bg-[#03C75A]/5 border border-[#03C75A]/20 p-6 rounded-2xl mb-8 flex items-start gap-4">
                    <Share2 className="w-6 h-6 text-[#03C75A] shrink-0 mt-1" />
                    <div>
                      <p className="text-white font-medium mb-1">
                        URL 복사만 하면 끝 — iOS·Android 모두 작동
                      </p>
                      <p className="text-sm text-slate-400">
                        쿠팡·네이버 앱에서 상품 URL을 복사한 뒤 로지픽으로 돌아오면
                        자동으로 감지해 담기 버튼이 나타납니다.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {[
                      { step: 1, text: "쿠팡·네이버 앱에서 상품 URL 복사", active: false },
                      { step: 2, text: "로지픽 앱으로 전환", active: false },
                      { step: 3, text: "「이 상품 가져오기」 버튼 탭 → 완료", active: true },
                    ].map(({ step, text, active }) => (
                      <div key={step} className="flex items-center gap-4">
                        <div className={`flex items-center justify-center w-9 h-9 rounded-full font-bold shrink-0 text-sm ${active ? "bg-[#03C75A] text-slate-900 shadow-[0_0_15px_rgba(3,199,90,0.5)]" : "bg-slate-800 border border-slate-700 text-slate-400"}`}>
                          {step}
                        </div>
                        <div className={`flex-1 p-3.5 rounded-xl border ${active ? "bg-[#03C75A]/10 border-[#03C75A]/30" : "bg-slate-800/50 border-slate-700"}`}>
                          <p className="font-semibold text-white text-sm">{text}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-slate-500 mt-5">
                    ※ Android Chrome에서 로지픽을 홈 화면에 설치하면 쿠팡·네이버 브라우저 공유 목록에도 '로지픽'이 나타납니다.
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 5. PWA Install */}
        <section className="py-24 bg-slate-900/60">
          <div className="max-w-5xl mx-auto px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-14"
            >
              <div className="inline-flex items-center gap-2 bg-[#03C75A]/10 border border-[#03C75A]/30 text-[#03C75A] text-sm font-medium px-4 py-1.5 rounded-full mb-5">
                <Download className="w-4 h-4" />앱 설치 불필요 · 브라우저에서
                바로
              </div>
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                로지픽을 앱처럼 설치하세요
              </h2>
              <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-8">
                PWA(Progressive Web App) 기술로 앱 스토어 없이 홈 화면에
                추가하면 앱과 똑같이 실행됩니다.
              </p>
              {installed ? (
                <div className="inline-flex items-center gap-2 bg-[#03C75A]/10 border border-[#03C75A]/30 text-[#03C75A] font-semibold px-6 py-3 rounded-full">
                  <CheckCircle2 className="w-5 h-5" /> 로지픽 앱 설치 완료!
                </div>
              ) : installPrompt ? (
                <button
                  onClick={handleInstall}
                  className="inline-flex items-center gap-2 bg-[#03C75A] hover:bg-emerald-400 text-slate-900 font-bold px-8 py-4 rounded-full text-lg transition-all hover:shadow-[0_0_30px_rgba(3,199,90,0.4)]"
                >
                  <Download className="w-5 h-5" />
                  지금 바로 설치하기 (Android / PC)
                </button>
              ) : null}
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8 mb-10">
              {/* Android */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 relative overflow-hidden group"
              >
                <div className="absolute top-4 right-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Globe className="w-24 h-24 text-[#03C75A]" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-[#03C75A]/20 rounded-xl">
                      <Globe className="w-7 h-7 text-[#03C75A]" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">
                        Android (크롬)
                      </h3>
                      <p className="text-sm text-slate-400">
                        Chrome 브라우저 권장
                      </p>
                    </div>
                  </div>
                  <ol className="space-y-4">
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-[#03C75A] text-slate-900 font-bold text-sm flex items-center justify-center shadow-[0_0_12px_rgba(3,199,90,0.4)]">
                        1
                      </span>
                      <div>
                        <p className="text-white font-medium">
                          크롬으로 로지픽 접속
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          주소창에{" "}
                          <span className="font-mono text-[#03C75A]">
                            logipick.replit.app
                          </span>{" "}
                          입력
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-slate-700 text-white font-bold text-sm flex items-center justify-center">
                        2
                      </span>
                      <div>
                        <p className="text-white font-medium">
                          주소창 우측 설치 아이콘 탭
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          또는 우측 상단 메뉴(⋮) →{" "}
                          <strong className="text-slate-300">앱 설치</strong>{" "}
                          선택
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-slate-700 text-white font-bold text-sm flex items-center justify-center">
                        3
                      </span>
                      <div>
                        <p className="text-white font-medium">
                          「설치」 버튼 탭 → 완료!
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          홈 화면에 로지픽 아이콘이 생깁니다
                        </p>
                      </div>
                    </li>
                  </ol>
                  <div className="mt-6 flex items-center gap-2 bg-[#03C75A]/10 border border-[#03C75A]/20 rounded-xl p-3">
                    <Share2 className="w-4 h-4 text-[#03C75A] shrink-0" />
                    <p className="text-sm text-slate-300">
                      설치 후 쿠팡·네이��� 상��� 페이지에서{" "}
                      <strong>공유 → 로지픽</strong> 선택하면 장바구니로 바로!
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* iOS */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 relative overflow-hidden group"
              >
                <div className="absolute top-4 right-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Smartphone className="w-24 h-24 text-sky-400" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-sky-500/20 rounded-xl">
                      <Smartphone className="w-7 h-7 text-sky-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">
                        iPhone / iPad (사파리)
                      </h3>
                      <p className="text-sm text-slate-400">
                        Safari 브라우저 필수
                      </p>
                    </div>
                  </div>
                  <ol className="space-y-4">
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-sky-500 text-white font-bold text-sm flex items-center justify-center shadow-[0_0_12px_rgba(14,165,233,0.4)]">
                        1
                      </span>
                      <div>
                        <p className="text-white font-medium">
                          Safari로 로지픽 접속
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          크롬·카카오 등 다른 앱은 홈 화면 추가 불가
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-slate-700 text-white font-bold text-sm flex items-center justify-center">
                        2
                      </span>
                      <div>
                        <p className="text-white font-medium">
                          하단 공유 버튼(□↑) 탭
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          화면 하단 가운데 공유 아이콘을 누르세요
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-slate-700 text-white font-bold text-sm flex items-center justify-center">
                        3
                      </span>
                      <div>
                        <p className="text-white font-medium flex items-center gap-1">
                          <Plus className="w-4 h-4 text-sky-400" />
                          <strong className="text-slate-200">
                            홈 화면에 추가
                          </strong>{" "}
                          선택 → 추가
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5">
                          홈 화면에 로지픽 아이콘이 생깁니다
                        </p>
                      </div>
                    </li>
                  </ol>
                  <div className="mt-6 flex items-center gap-2 bg-sky-500/10 border border-sky-500/20 rounded-xl p-3">
                    <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
                    <p className="text-sm text-slate-300">
                      iOS에서는 URL 붙여넣기로 상품 가져오기를 이용하세요
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

          </div>
        </section>

        {/* 6. Dashboard Value Prop */}
        <section className="py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 md:p-16 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#03C75A] to-transparent opacity-50"></div>

              <div className="grid md:grid-cols-2 gap-12 items-center">
                <motion.div
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                >
                  <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
                    구매팀을 위한 완벽한 통제력
                  </h2>
                  <p className="text-lg text-slate-400 mb-8 leading-relaxed">
                    실시간 한도 관리부터 부서별 예산 배정, 원클릭 세금계산서
                    발행까지. 투명하고 효율적인 구매 관리가 가능해집니다.
                  </p>

                  <ul className="space-y-5">
                    <li className="flex items-start gap-4">
                      <div className="p-2 bg-[#03C75A]/10 rounded-lg mt-1">
                        <Wallet className="w-5 h-5 text-[#03C75A]" />
                      </div>
                      <div>
                        <h4 className="text-white font-bold text-lg">
                          실시간 잔여 여신 한도
                        </h4>
                        <p className="text-slate-400">
                          이번 달 쓸 수 있는 한도를 한눈에 파악
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-4">
                      <div className="p-2 bg-[#03C75A]/10 rounded-lg mt-1">
                        <Building2 className="w-5 h-5 text-[#03C75A]" />
                      </div>
                      <div>
                        <h4 className="text-white font-bold text-lg">
                          부서/팀별 한도 설정
                        </h4>
                        <p className="text-slate-400">
                          조직 구조에 맞춘 유연한 예산 통제
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-4">
                      <div className="p-2 bg-[#03C75A]/10 rounded-lg mt-1">
                        <ShieldCheck className="w-5 h-5 text-[#03C75A]" />
                      </div>
                      <div>
                        <h4 className="text-white font-bold text-lg">
                          원클릭 세금계산서
                        </h4>
                        <p className="text-slate-400">
                          수십 건의 구매도 월말 1건으로 통합 정산
                        </p>
                      </div>
                    </li>
                  </ul>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  className="relative"
                >
                  <div className="absolute inset-0 bg-gradient-to-tr from-[#03C75A]/20 to-transparent blur-3xl rounded-full"></div>
                  <div className="relative bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
                    <div className="h-12 border-b border-slate-800 bg-slate-900/50 flex items-center px-4 gap-2">
                      <div className="w-3 h-3 rounded-full bg-slate-700"></div>
                      <div className="w-3 h-3 rounded-full bg-slate-700"></div>
                      <div className="w-3 h-3 rounded-full bg-slate-700"></div>
                    </div>
                    <div className="p-6">
                      <div className="flex justify-between items-end mb-8">
                        <div>
                          <p className="text-slate-400 text-sm font-medium mb-1">
                            11월 잔여 한도
                          </p>
                          <h3 className="text-3xl font-bold text-white">
                            ₩ 15,400,000
                          </h3>
                        </div>
                        <div className="px-3 py-1 bg-[#03C75A]/20 text-[#03C75A] rounded-full text-sm font-bold">
                          정상 상태
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="bg-slate-800 p-4 rounded-xl">
                          <div className="flex justify-between mb-2">
                            <span className="text-white font-medium">
                              영업팀
                            </span>
                            <span className="text-slate-400">
                              ₩ 2,100,000 사용
                            </span>
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-[#03C75A] w-[45%] rounded-full"></div>
                          </div>
                        </div>

                        <div className="bg-slate-800 p-4 rounded-xl">
                          <div className="flex justify-between mb-2">
                            <span className="text-white font-medium">
                              마케팅팀
                            </span>
                            <span className="text-slate-400">
                              ₩ 4,500,000 사용
                            </span>
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-400 w-[70%] rounded-full"></div>
                          </div>
                        </div>

                        <div className="mt-6 flex justify-between items-center border-t border-slate-700 pt-6">
                          <div className="text-slate-400">
                            세금계산서 1건 발행 대기
                          </div>
                          <button className="px-4 py-2 bg-white text-slate-900 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors">
                            발행하기
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* 5.5 AI 에이전트 Section */}
        <section className="py-24 bg-slate-900/50 border-y border-slate-800 relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 relative z-10">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#03C75A]/10 border border-[#03C75A]/30 text-sm font-medium text-[#03C75A] mb-6">
                <Sparkles className="w-4 h-4" />
                AI 에이전트 내장
              </div>
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                단순 쇼핑몰이 아닙니다, 구매를 돕는 AI 에이전트
              </h2>
              <p className="text-lg text-slate-400 max-w-2xl mx-auto">
                로지픽의 AI가 새는 비용을 잡고, 더 저렴한 대안을 찾아 구매팀의
                일을 대신합니다.
              </p>
            </motion.div>

            <div className="grid lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
              {/* 재무 가드너 */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 lg:p-10 hover:border-[#03C75A]/40 transition-colors"
              >
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-3 bg-[#03C75A]/10 rounded-xl">
                    <ShieldAlert className="w-8 h-8 text-[#03C75A]" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">
                      재무 가드너
                    </h3>
                    <p className="text-sm text-slate-400">
                      새는 비용을 지키는 AI
                    </p>
                  </div>
                </div>
                <ul className="space-y-6">
                  <li className="flex items-start gap-4">
                    <div className="p-2 bg-slate-900/60 rounded-lg mt-0.5">
                      <Sparkles className="w-5 h-5 text-[#03C75A]" />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-lg mb-1">
                        이상 지출 자동 탐지
                      </h4>
                      <p className="text-slate-400 leading-relaxed">
                        AI가 모든 주문을 검토해 사내 소모품에 부적합한 고가·사적
                        지출을 자동으로 플래그하고, 구매팀장의 검수를 거치기
                        전까지 진행을 막습니다.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="p-2 bg-slate-900/60 rounded-lg mt-0.5">
                      <Gauge className="w-5 h-5 text-[#03C75A]" />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-lg mb-1">
                        부서 예산 번레이트 예측
                      </h4>
                      <p className="text-slate-400 leading-relaxed">
                        부서별 소비 속도를 분석해 예산 소진 시점을 예측하고,
                        적정 한도를 AI가 제안합니다. 한도 조정은 매니저가 직접
                        승인합니다.
                      </p>
                    </div>
                  </li>
                </ul>
              </motion.div>

              {/* 스마트 소싱 에이전트 */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 lg:p-10 hover:border-[#03C75A]/40 transition-colors"
              >
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-3 bg-[#03C75A]/10 rounded-xl">
                    <Search className="w-8 h-8 text-[#03C75A]" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">
                      스마트 소싱 에이전트
                    </h3>
                    <p className="text-sm text-slate-400">
                      더 싸게 사는 길을 찾는 AI
                    </p>
                  </div>
                </div>
                <ul className="space-y-6">
                  <li className="flex items-start gap-4">
                    <div className="p-2 bg-slate-900/60 rounded-lg mt-0.5">
                      <TrendingDown className="w-5 h-5 text-[#03C75A]" />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-lg mb-1">
                        실시간 최저가 비교
                      </h4>
                      <p className="text-slate-400 leading-relaxed">
                        키워드만 입력하면 네이버 쇼핑 최저가를 자동으로 검색해
                        자사 가격과의 절감액·스프레드를 계산하고 소싱 기록으로
                        남깁니다.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="p-2 bg-slate-900/60 rounded-lg mt-0.5">
                      <Replace className="w-5 h-5 text-[#03C75A]" />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-lg mb-1">
                        AI 대체 상품 추천
                      </h4>
                      <p className="text-slate-400 leading-relaxed">
                        상품 상세에서 같은 분류의 더 저렴하거나 유사한 대안을
                        AI가 골라 절감액과 함께 제시합니다. 한 번의 클릭으로 더
                        합리적인 구매로 이동하세요.
                      </p>
                    </div>
                  </li>
                </ul>
              </motion.div>
            </div>

            {/* AI 구매 사원 — full-width card */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="mt-8 max-w-6xl mx-auto bg-gradient-to-br from-slate-800/60 to-[#03C75A]/5 border border-[#03C75A]/30 rounded-3xl p-8 lg:p-12 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-[#03C75A]/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10">
                <div className="flex flex-col lg:flex-row lg:items-center gap-10">
                  {/* 왼쪽: 설명 */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="p-3 bg-[#03C75A]/15 rounded-xl">
                        <Bot className="w-8 h-8 text-[#03C75A]" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-white">
                          AI 구매 사원
                        </h3>
                        <p className="text-sm text-slate-400">
                          반복 구매를 대신 챙기는 AI
                        </p>
                      </div>
                    </div>
                    <p className="text-slate-300 leading-relaxed mb-6">
                      팀이 자주 구매하는 소모품을 AI가 스스로 파악해{" "}
                      <strong className="text-white">
                        재주문이 필요한 시점
                      </strong>
                      을 알리고 결의서를 자동 작성합니다. 매니저가 한 번
                      승인하면 발주까지 완료 — 구매팀의 반복 업무를 획기적으로
                      줄입니다.
                    </p>
                    <ul className="space-y-4">
                      <li className="flex items-start gap-3">
                        <RefreshCcw className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-slate-300">
                          <strong className="text-white">
                            재주문 주기 분석
                          </strong>{" "}
                          — 과거 구매 이력으로 품목별 소비 주기를 계산해 적절한
                          발주 시점을 예측
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Clock className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-slate-300">
                          <strong className="text-white">긴급도 알림</strong> —
                          OVERDUE / DUE_SOON 등급으로 재주문 긴급도를 표시해
                          누락 없이 대응
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <ThumbsUp className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-slate-300">
                          <strong className="text-white">수동 승인 구조</strong>{" "}
                          — 자동 발주 없음. AI 결의서를 매니저가 검토·승인해야만
                          주문이 생성되어 통제권 유지
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* 오른쪽: 결의서 카드 목업 */}
                  <div className="lg:w-80 shrink-0">
                    <div className="bg-slate-900 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl">
                      <div className="bg-slate-800/60 px-5 py-3 border-b border-slate-700 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          AI 구매 사원 · 재주문 제안
                        </span>
                        <span className="flex h-2 w-2 rounded-full bg-[#03C75A] animate-pulse" />
                      </div>
                      <div className="p-5 space-y-4">
                        {[
                          {
                            name: "A4 복사용지 (500매)",
                            urgency: "OVERDUE",
                            cycle: "30일",
                            savings: "₩12,000",
                          },
                          {
                            name: "볼펜 세트 (12자루)",
                            urgency: "DUE_SOON",
                            cycle: "45일",
                            savings: "₩3,500",
                          },
                        ].map((item) => (
                          <div
                            key={item.name}
                            className="bg-slate-800/50 rounded-xl p-4 border border-slate-700"
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <p className="text-sm font-semibold text-white leading-snug">
                                {item.name}
                              </p>
                              <span
                                className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${item.urgency === "OVERDUE" ? "bg-red-500/20 text-red-400" : "bg-amber-500/20 text-amber-400"}`}
                              >
                                {item.urgency === "OVERDUE"
                                  ? "긴급"
                                  : "곧 필요"}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mb-3">
                              평균 주기 {item.cycle} · 예상 절감 {item.savings}
                            </p>
                            <div className="flex gap-2">
                              <button className="flex-1 py-1.5 rounded-lg bg-[#03C75A] text-slate-900 text-xs font-bold hover:bg-emerald-400 transition-colors">
                                승인 발주
                              </button>
                              <button className="flex-1 py-1.5 rounded-lg bg-slate-700 text-slate-300 text-xs font-medium hover:bg-slate-600 transition-colors">
                                반려
                              </button>
                            </div>
                          </div>
                        ))}
                        <p className="text-center text-xs text-slate-500 pt-1">
                          AI가 분석한 제안 · 매니저 최종 승인 필요
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 6. Advanced AI Scenarios */}
        <section className="py-24 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-[#03C75A]/3 to-transparent pointer-events-none" />
          <div className="max-w-7xl mx-auto px-6 relative z-10">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeIn}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-800/70 border border-slate-700 text-sm font-medium text-slate-300 mb-6">
                <Zap className="w-4 h-4 text-[#03C75A]" />
                AI가 먼저 움직입니다
              </div>
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                사람처럼 생각하고, 사람보다 빠르게
              </h2>
              <p className="text-lg text-slate-400 max-w-2xl mx-auto">
                단순 자동화를 넘어, 외부 상황과 가격 변동을 스스로 읽고
                구매팀보다 먼저 행동합니다.
              </p>
            </motion.div>

            <div className="grid lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
              {/* 시나리오 1: 재고 기반 자율 재주문 — 전체 폭 */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="lg:col-span-2 bg-gradient-to-br from-slate-800/60 to-emerald-900/10 border border-[#03C75A]/25 rounded-3xl p-8 lg:p-12 relative overflow-hidden hover:border-[#03C75A]/50 transition-colors"
              >
                <div className="absolute bottom-0 right-0 w-72 h-72 bg-[#03C75A]/8 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col lg:flex-row gap-10">
                  {/* 왼쪽: 설명 */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-3 bg-[#03C75A]/15 rounded-xl">
                        <Package className="w-7 h-7 text-[#03C75A]" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#03C75A] uppercase tracking-wider mb-0.5">
                          시나리오 1
                        </p>
                        <h3 className="text-xl font-bold text-white">
                          재고 기반 자율 재주문
                        </h3>
                      </div>
                    </div>
                    <p className="text-slate-300 leading-relaxed mb-6 text-sm">
                      ERP·구매 주기 데이터를 바탕으로 AI가 매일 아침 사내 비품
                      소비 속도를 체크합니다. 재고 소진 시점을 예측해{" "}
                      <strong className="text-white">
                        먼저 장바구니를 채워두고 승인만 기다립니다.
                      </strong>
                    </p>
                    <ul className="space-y-4">
                      <li className="flex items-start gap-3">
                        <BarChart2 className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-sm text-slate-300">
                          <strong className="text-white">소비 속도 예측</strong>{" "}
                          — 커피캡슐·종이컵 등 탕비실 비품의 잔여량 추이를
                          분석해 주말 전 소진 여부를 미리 계산
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Coffee className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-sm text-slate-300">
                          <strong className="text-white">
                            최저가 자동 소싱
                          </strong>{" "}
                          — 기존에 구매했던 쿠팡·네이버 최저가 링크를 찾아
                          수량과 함께 장바구니에 자동으로 담아 대기
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <ThumbsUp className="w-5 h-5 text-[#03C75A] shrink-0 mt-0.5" />
                        <span className="text-sm text-slate-300">
                          <strong className="text-white">잔여 여신 연동</strong>{" "}
                          — 승인 즉시 회사 잔여 여신 한도 내에서 후불 주문이
                          자동 처리되어 선결제 없이 진행
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* 오른쪽: AI 결재 보고서 */}
                  <div className="lg:w-96 shrink-0">
                    <div className="bg-slate-900 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl">
                      <div className="bg-slate-800/60 px-5 py-3 border-b border-slate-700 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#03C75A] uppercase tracking-wider">
                          AI 사원 로지픽의 구매 결의서
                        </span>
                        <span className="flex h-2 w-2 rounded-full bg-[#03C75A] animate-pulse" />
                      </div>
                      <div className="p-6 space-y-5">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-[#03C75A]/10 rounded-lg shrink-0 mt-0.5">
                            <Bot className="w-4 h-4 text-[#03C75A]" />
                          </div>
                          <p className="text-sm text-slate-300 leading-relaxed">
                            "팀장님, 현재 커피캡슐 소진 속도를 보니{" "}
                            <strong className="text-white">
                              금요일 오후에 재고가 소진
                            </strong>
                            될 것으로 보입니다. 항상 구매하시던 쿠팡 와우 회원가{" "}
                            <strong className="text-white">29,800원</strong>으로
                            2박스를 장바구니에 담아두었습니다. 승인 버튼을
                            누르시면 이번 달 회사 잔여 여신 한도 내에서 즉시
                            후불 주문 진행하겠습니다."
                          </p>
                        </div>
                        <div className="bg-slate-800/60 rounded-xl p-4 flex items-center justify-between border border-slate-700">
                          <div>
                            <p className="text-xs text-slate-400 mb-0.5">
                              네스프레소 캡슐 (50개입) × 2박스
                            </p>
                            <p className="text-lg font-bold text-white">
                              ₩59,600
                            </p>
                            <p className="text-xs text-[#03C75A]">
                              잔여 여신 ₩3,840,400 → 차감 후 충분
                            </p>
                          </div>
                          <button className="px-5 py-2.5 rounded-xl bg-[#03C75A] text-slate-900 font-bold text-sm hover:bg-emerald-400 transition-colors">
                            승인 발주
                          </button>
                        </div>
                        <p className="text-center text-xs text-slate-500">
                          자동 발주 없음 · 매니저 최종 승인 필요
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* 시나리오 2: 컨텍스트 기반 예측 구매 */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 lg:p-10 flex flex-col gap-8 hover:border-[#03C75A]/40 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-sky-500/10 rounded-xl">
                      <Cloud className="w-7 h-7 text-sky-400" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-sky-400 uppercase tracking-wider mb-0.5">
                        시나리오 2
                      </p>
                      <h3 className="text-xl font-bold text-white">
                        컨텍스트 기반 예측 구매
                      </h3>
                    </div>
                  </div>
                  <p className="text-slate-400 leading-relaxed text-sm">
                    날씨·일정·시즌 이슈 등 외부 데이터를 스스로 해석해 필요한
                    물품을 먼저 제안합니다.
                  </p>
                </div>

                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <Cloud className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-300">
                      <strong className="text-white">기상 정보 연동</strong> —
                      "다음 주부터 역대급 장마 시작" 뉴스 감지 시, 사내 비치용
                      장우산·제습제를 오픈마켓에서 자동 소싱
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CalendarDays className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-300">
                      <strong className="text-white">캘린더 연동</strong> —
                      "다음 주 신규 입사자 3명 출근" 이벤트 포착 시, 웰컴
                      키트(사무용품·마우스·키보드)를 쿠팡에서 선제적으로
                      장바구니에 준비
                    </span>
                  </li>
                </ul>

                {/* AI 결재 보고서 */}
                <div className="bg-slate-900/70 border border-slate-700 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquareText className="w-4 h-4 text-[#03C75A]" />
                    <span className="text-xs font-semibold text-[#03C75A] uppercase tracking-wider">
                      AI 사원 로지픽의 트렌드 예측 제안
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    "팀장님, 다음 주 월요일에 경영지원팀과 마케팅팀에 총{" "}
                    <strong className="text-white">3명의 신규 입사자</strong>가
                    예정되어 있습니다. 기존에 지급하시던 가성비 사무용품 세트와
                    모니터 받침대를 네이버 최저가 기준으로 소싱하여 장바구니에
                    올려두었습니다. 검토 후 승인해 주세요!"
                  </p>
                </div>
              </motion.div>

              {/* 시나리오 3: 영리한 대안 상품 & 최저가 네고 */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                className="bg-slate-800/40 border border-slate-700 rounded-3xl p-8 lg:p-10 flex flex-col gap-8 hover:border-[#03C75A]/40 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-amber-500/10 rounded-xl">
                      <ArrowLeftRight className="w-7 h-7 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-0.5">
                        시나리오 3
                      </p>
                      <h3 className="text-xl font-bold text-white">
                        영리한 대안 상품 & 거래처 네고
                      </h3>
                    </div>
                  </div>
                  <p className="text-slate-400 leading-relaxed text-sm">
                    "더 싼 데 없나?" 최저가 비교와 품목 대체 행위를 AI가
                    자동화합니다. 가격이 오르는 순간 AI가 먼저 대안을 찾아
                    발주를 멈춥니다.
                  </p>
                </div>

                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <TrendingDown className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-300">
                      <strong className="text-white">가격 급등 감지</strong> —
                      정기 구매 상품 단가가 쿠팡에서 20% 인상되면 AI가 즉시
                      발주를 중단하고 동일 규격의 더 저렴한 대안 탐색 시작
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Search className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-300">
                      <strong className="text-white">크로스 플랫폼 소싱</strong>{" "}
                      — 쿠팡·네이버 등 오픈마켓을 실시간 탐색해 성분·규격이
                      동일하면서 가격은 더 낮은 브랜드 대안을 자동 추천
                    </span>
                  </li>
                </ul>

                {/* AI 결재 보고서 */}
                <div className="bg-slate-900/70 border border-slate-700 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquareText className="w-4 h-4 text-[#03C75A]" />
                    <span className="text-xs font-semibold text-[#03C75A] uppercase tracking-wider">
                      AI 사원 로지픽의 비용 절감 보고
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    "총무팀에서 신청한 A브랜드 물티슈가 최근 쿠팡에서 단가가
                    인상되었습니다. 네이버 쇼핑 실시간 탐색 결과, 성분과 용량이{" "}
                    <strong className="text-white">
                      99% 동일하면서 단가는 15% 더 저렴한
                    </strong>{" "}
                    B브랜드 최저가 상품을 찾아 교체해 두었습니다. 이대로
                    결제하시면 이번 달 비품 예산{" "}
                    <strong className="text-white">45,000원</strong>을 아낄 수
                    있습니다."
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 7. CTA Section */}
        <section className="py-32 relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#03C75A]/5"></div>
          <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-6">
                지금 바로 시작하세요
              </h2>
              <p className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto">
                더 이상 법인카드 영수증과 폐쇄몰의 비싼 가격에 스트레스 받지
                마세요. 로지픽이 기업 소모품 구매의 새로운 표준을 제시합니다.
              </p>

              <Link
                href="/login"
                className="inline-flex items-center justify-center px-10 py-5 rounded-full bg-[#03C75A] text-slate-900 font-bold text-xl hover:bg-emerald-400 transition-all hover:scale-105 shadow-[0_0_40px_rgba(3,199,90,0.3)]"
              >
                로지픽 무료로 시작하기
              </Link>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-12 relative z-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-gradient-to-br from-[#03C75A] to-emerald-400 flex items-center justify-center">
              <ShoppingCart className="w-3 h-3 text-slate-900" />
            </div>
            <span className="text-lg font-bold text-white">
              로지픽 (Logipick)
            </span>
          </div>

          <div className="text-slate-500 text-sm">
            © 2026 Logipick. 기업 구매팀 및 경영지원팀을 위한 혁신적 MRO BNPL
            플랫폼.
          </div>
        </div>
      </footer>
    </div>
  );
}
