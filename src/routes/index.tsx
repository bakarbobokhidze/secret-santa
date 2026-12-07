import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Gift,
  Snowflake,
  Sparkles,
  ArrowRight,
  LockKeyhole,
  Users,
  Check,
  Heart,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  applyDraw,
  makeParticipants,
  participantNames,
  planDraw,
  rotatedPin,
  type Participant,
} from "@/lib/secret-santa/domain";
import type { Firestore } from "firebase/firestore";

const Snowfall = lazy(() => import("react-snowfall"));

const CUSTOM_GIFT_IDEAS: Record<string, string> = {
  "player-1": "ამან თვითონ არიცის რაუნდა",
  "player-2": "ბუასილის სანთლები",
  "player-3": "სუგრივას სურათი ჩარჩოში ჩასმული",
  "player-4": "ტვალეტის ქაღალდი კი აქვს და კუჭის ამშლელი გაუხარდება",
  "player-5": "ოფიციალური საშვი: უნივერსიტეტი ↔ ქვიტირი (BMW-თი გავლის უფლებით)",
  "player-6": "რიკოში გადაცვალე ევროები და ეგ იქნება მაგის საჩუქარი",
  "player-7": "სათვალეები რო შუქნიშანზე წითელი დაინახოს",
  "player-8": "ძოძუაშვილის კლინიკის ვაუჩერი",
  "player-9": "წნევის წამლები",
  "player-10": "ვალიდოლი და დრამინა (ბონუსად ფოტო ანზორისთან, ჩარჩოში ჩასმული)",
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "სეკრეტნაია სანტა" },
      { name: "description", content: "საახალწლო საჩუქრების გაცვლა 10 მეგობრისთვის." },
    ],
  }),
  component: Index,
});

function Index() {
  const [players, setPlayers] = useState(() => makeParticipants(() => "1234"));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"loading" | "demo" | "live" | "error">("loading");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"idle" | "verifying" | "shuffle" | "result">("idle");
  const [flashingName, setFlashingName] = useState<string>(participantNames[0]);
  const [recipient, setRecipient] = useState<Participant | null>(null);

  const dbRef = useRef<Firestore | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selected = players.find((p) => p.id === selectedId);
  const played = players.filter((p) => p.hasSpun).length;

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void import("@/lib/secret-santa/firestore")
      .then(async (api) => {
        const db = api.connectFirestore();
        if (!active) return;
        if (!db) {
          setMode("demo");
          return;
        }
        dbRef.current = db;
        await api.seedParticipants(db);
        if (!active) return;
        unsubscribe = api.watchParticipants(
          db,
          (rows) => {
            setPlayers(rows);
            setMode("live");
          },
          () => setMode("error"),
        );
      })
      .catch(() => {
        if (active) setMode("error");
      });

    return () => {
      active = false;
      unsubscribe?.();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== "shuffle") return;
    const pool = players.map((p) => p.name);
    let idx = 0;
    const interval = setInterval(() => {
      idx = (idx + 1) % pool.length;
      setFlashingName(pool[idx] ?? participantNames[0]);
    }, 95);
    return () => clearInterval(interval);
  }, [phase, players]);

  function selectPlayer(id: string, checked: boolean) {
    if (phase !== "idle") return;
    setSelectedId(checked ? id : null);
    setError("");
    setPin("");
  }

  async function handleDraw() {
    if (!selected || !/^\d{4}$/.test(pin)) {
      setError("შეიყვანე 4-ნიშნა PIN კოდი.");
      return;
    }
    setError("");
    setPhase("verifying");

    try {
      let result: Participant;
      if (mode === "live" && dbRef.current) {
        const api = await import("@/lib/secret-santa/firestore");
        result = await api.drawFirestore(dbRef.current, selected.id, pin);
      } else if (mode === "demo") {
        result = planDraw(players, selected.id, pin).recipient;
        setPlayers(applyDraw(players, selected.id, result, rotatedPin()));
      } else {
        throw new Error("ბაზასთან კავშირი ვერ დამყარდა.");
      }

      setRecipient(result);
      setDialogOpen(false);
      setPhase("shuffle");
      timerRef.current = setTimeout(() => setPhase("result"), 3100);
    } catch (e) {
      setError(
        e instanceof Error && (e.message.includes("PIN") || e.message.includes("უკვე"))
          ? e.message
          : "შერჩევა ვერ მოხერხდა.",
      );
      setPhase("idle");
    }
  }

  function resetTurn() {
    setPhase("idle");
    setSelectedId(null);
    setRecipient(null);
    setPin("");
    setError("");
  }

  const resolvedGiftIdea = recipient
    ? (CUSTOM_GIFT_IDEAS[recipient.id] || recipient.giftIdea || "საახალწლო სიურპრიზი").trim()
    : "";

  return (
    <div className="santa-wrap">
      <ClientOnly>
        <Suspense fallback={null}>
          <Snowfall
            style={{
              position: "fixed",
              inset: 0,
              width: "100vw",
              height: "100vh",
              zIndex: 2,
              pointerEvents: "none",
            }}
            color="#94a3b8"
            snowflakeCount={55}
            speed={[0.5, 1.3]}
            wind={[-0.25, 0.5]}
            radius={[1.5, 3.4]}
          />
        </Suspense>
      </ClientOnly>

      <Floating3DObjects />

      <header className="top-bar">
        <HolidayLights />
        <div className="top-bar-inner">
          <div className="flex items-center gap-3">
            <span className="logo-box">
              <Gift size={20} />
            </span>
            <span className="text-base font-extrabold text-slate-900">სეკრეტნაია სანტა</span>
          </div>
          <span className="year-chip">
            <Snowflake size={14} /> 2026
          </span>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <span className="hero-badge">
            <Sparkles size={13} /> საახალწლო ღლიცინი საჩუქარითურთ
          </span>
          <h1 className="hero-title">
            ვისა ჩუქნი საჩუქარს <span>წელს?</span>
          </h1>
        </section>

        <div className="board-grid">
          <section className="glass-card" aria-label="რომელიხარ შენა?">
            <div className="card-head">
              <h2>
                <Users size={18} className="text-evergreen" /> რომელიხარ შენა?
              </h2>
              <span className="progress-tag">{played} / 10</span>
            </div>

            <div className="player-list">
              {players.map((p) => (
                <label
                  key={p.id}
                  className={`player-item ${selectedId === p.id ? "selected" : ""} ${p.hasSpun ? "done" : ""}`}
                >
                  <Checkbox
                    aria-label={p.name}
                    checked={selectedId === p.id}
                    onCheckedChange={(v) => selectPlayer(p.id, v === true)}
                    disabled={p.hasSpun || phase !== "idle"}
                  />
                  <span className="avatar-circle">
                    {p.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  <span className="player-label-text">{p.name}</span>
                  {p.hasSpun && (
                    <span className="done-pill">
                      <Check size={12} /> ითამაშა
                    </span>
                  )}
                </label>
              ))}
            </div>
          </section>

          <section className="glass-card draw-box" aria-live="polite">
            {phase === "result" && recipient ? (
              <>
                <span className="stage-tag">
                  <Sparkles size={13} /> სეკრეტ გახსნა
                </span>

                <div className="winner-card">
                  <div className="text-xs font-semibold text-slate-500">
                    შენი სეკრეტნაია ადრესატი
                  </div>
                  <h2 className="winner-name">{recipient.name}</h2>

                  <div className="gift-quote-card">
                    <div className="gift-quote-label">
                      <Heart size={13} className="text-primary" /> საჩუქრის იდეა
                    </div>
                    <blockquote className="gift-quote-text">„{resolvedGiftIdea}“</blockquote>
                  </div>
                </div>

                <Button variant="outline" className="w-full h-10 font-semibold" onClick={resetTurn}>
                  <ArrowRight /> ჰე მორჩი ახა
                </Button>
              </>
            ) : (
              <>
                <span className="stage-tag">
                  <Sparkles size={13} />{" "}
                  {phase === "shuffle" ? "ბარათები ირევა" : "საახალწლო ბარათი"}
                </span>

                <div className={`card-stack ${phase === "shuffle" ? "is-shuffling" : ""}`}>
                  <div className="stack-layer back-red" />
                  <div className="stack-layer back-green" />
                  <div className="stack-front">
                    <div className="front-icon-ring">
                      <Gift size={28} />
                    </div>
                    {phase === "shuffle" ? (
                      <div className="shuffle-name-pill">{flashingName}</div>
                    ) : (
                      <strong>გეიგე ვინ შეგხვდება</strong>
                    )}
                    <span>
                      {phase === "shuffle" ? "რენდომიცაა და რენდომიც..." : "ეირჩიე სახელი და PIN-ი"}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="draw-title">
                    {phase === "shuffle"
                      ? "ადრესატი დგინდება..."
                      : played === 10
                        ? "ყველამ ითამაშა!"
                        : selected
                          ? selected.name
                          : "ეირჩიე მონაწილე"}
                  </h2>
                  <p className="draw-desc">
                    {phase === "shuffle"
                      ? "ბარათები ირევა, რამდენიმე წამში გამოჩნდება."
                      : selected
                        ? "შეიყვანე PIN კოდი და გახსენი ბარათი."
                        : "მარცხენა სიიდან მონიშნე შენი სახელი."}
                  </p>

                  <Button
                    className="primary-cta"
                    disabled={
                      !selected || phase !== "idle" || mode === "loading" || mode === "error"
                    }
                    onClick={() => {
                      setDialogOpen(true);
                      setError("");
                    }}
                  >
                    <LockKeyhole size={16} />{" "}
                    {phase === "shuffle" ? "იხსნება..." : "PIN-ის შეყვანა"}
                  </Button>

                  {mode === "demo" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 text-xs text-slate-500"
                      onClick={() => {
                        setPlayers(makeParticipants(() => "1234"));
                        resetTurn();
                      }}
                    >
                      <RotateCcw size={12} /> დემოს განულება
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (phase !== "verifying") setDialogOpen(open);
        }}
      >
        <DialogContent className="max-w-sm w-[calc(100%-32px)] bg-white">
          <DialogTitle className="text-lg font-bold text-slate-900">PIN ვერიფიკაცია</DialogTitle>
          <DialogDescription className="text-sm text-slate-600">
            {selected?.name} — შეიყვანე 4-ნიშნა კოდი
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleDraw();
            }}
            className="space-y-4 mt-1"
          >
            <input
              className="pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              aria-label="PIN კოდი"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
            {error && (
              <p role="alert" className="text-xs font-semibold text-primary m-0">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full h-11 bg-evergreen hover:bg-green-800 text-white font-bold"
              disabled={phase === "verifying"}
            >
              {phase === "verifying" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}{" "}
              დადასტურება და გახსნა
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HolidayLights() {
  return (
    <div className="lights" aria-hidden="true">
      {Array.from({ length: 20 }).map((_, i) => (
        <div key={i} className="bulb" />
      ))}
    </div>
  );
}

function Floating3DObjects() {
  return (
    <div className="decor-sky" aria-hidden="true">
      {/* ნაძვისხეები და საჩუქრები მთელ ეკრანზე ნელი ზემოთ-ქვემოთ ტივტივით */}
      <div
        className="decor-item float-slow"
        style={{ top: "14%", left: "3%", width: 64, height: 80 }}
      >
        <TreeSvg />
      </div>
      <div
        className="decor-item float-slow-delay-1"
        style={{ top: "18%", right: "4%", width: 54, height: 54 }}
      >
        <RedGiftSvg />
      </div>
      <div
        className="decor-item float-slow-delay-2"
        style={{ top: "44%", left: "2.5%", width: 52, height: 52 }}
      >
        <GreenGiftSvg />
      </div>
      <div
        className="decor-item float-slow-delay-3"
        style={{ top: "48%", right: "2.5%", width: 62, height: 78 }}
      >
        <TreeSvg />
      </div>
      <div
        className="decor-item float-slow-delay-2"
        style={{ bottom: "16%", left: "4.5%", width: 66, height: 82 }}
      >
        <TreeSvg />
      </div>
      <div
        className="decor-item float-slow"
        style={{ bottom: "14%", right: "4.5%", width: 56, height: 56 }}
      >
        <RedGiftSvg />
      </div>
      <div
        className="decor-item float-slow-delay-1"
        style={{ bottom: "32%", left: "14%", width: 44, height: 44 }}
      >
        <GreenGiftSvg />
      </div>
      <div
        className="decor-item float-slow-delay-3"
        style={{ top: "28%", right: "14%", width: 48, height: 60 }}
      >
        <TreeSvg />
      </div>
    </div>
  );
}

function TreeSvg() {
  return (
    <svg viewBox="0 0 100 124" className="w-full h-full">
      <polygon points="50,8 24,52 76,52" fill="#16a34a" />
      <polygon points="50,30 16,78 84,78" fill="#15803d" />
      <polygon points="50,54 10,102 90,102" fill="#166534" />
      <rect x="42" y="102" width="16" height="15" rx="3" fill="#78350f" />
      <circle cx="50" cy="9" r="5.5" fill="#dc2626" />
      <circle cx="36" cy="66" r="4.5" fill="#ef4444" />
      <circle cx="64" cy="86" r="4.5" fill="#facc15" />
      <circle cx="42" cy="92" r="4" fill="#ef4444" />
    </svg>
  );
}

function RedGiftSvg() {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      <rect x="16" y="40" width="68" height="48" rx="9" fill="#dc2626" />
      <rect x="12" y="26" width="76" height="17" rx="6" fill="#ef4444" />
      <rect x="45" y="26" width="10" height="62" fill="#15803d" />
      <rect x="12" y="31" width="76" height="6" fill="#166534" />
      <path d="M50 26 C36 10, 22 15, 31 26 Z" fill="#22c55e" />
      <path d="M50 26 C64 10, 78 15, 69 26 Z" fill="#16a34a" />
    </svg>
  );
}

function GreenGiftSvg() {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      <rect x="18" y="42" width="64" height="46" rx="9" fill="#15803d" />
      <rect x="14" y="28" width="72" height="17" rx="6" fill="#16a34a" />
      <rect x="45" y="28" width="10" height="60" fill="#dc2626" />
      <rect x="14" y="33" width="72" height="6" fill="#b91c1c" />
      <path d="M50 28 C36 12, 24 17, 32 28 Z" fill="#ef4444" />
      <path d="M50 28 C64 12, 76 17, 68 28 Z" fill="#dc2626" />
    </svg>
  );
}
