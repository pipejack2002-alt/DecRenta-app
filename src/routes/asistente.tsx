import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Key,
  Lightbulb,
  Scale,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint } from "@/components/ui/card";
import { FormattedMarkdown } from "@/components/ui/formatted-markdown";
import { GuideBox } from "@/components/ui/guide-box";
import { PageHeader } from "@/components/ui/page-header";
import {
  detectAndValidateApiKey,
  GEMINI_MODELS,
  resolveActiveModel,
  streamGeminiTributario,
  type GeminiChatMessage,
} from "@/lib/ai/gemini";
import { getServerAiStatusFn } from "@/lib/ai/gemini-server";
import { buildDetailedTaxContext } from "@/lib/ai/tax-context";
import { normasCorpus } from "@/lib/docs/types";
import { useAppStore, useComputed } from "@/lib/store";
import { formatCOP } from "@/lib/tax/format";

export const Route = createFileRoute("/asistente")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: AsistentePage,
});

interface ChatTurn {
  id: string;
  role: "user" | "model";
  text: string;
  modelUsed?: string;
  source?: "gemini" | "local";
  streaming?: boolean;
}

const PROMPTS: { icon: LucideIcon; label: string; prompt: string }[] = [
  {
    icon: FileText,
    label: "Explicar cálculo del impuesto y saldo",
    prompt: "¿Cómo se calculó mi impuesto neto y saldo final según la tabla del art. 241 E.T.?",
  },
  {
    icon: BarChart3,
    label: "Resumen de cifras clave y estado",
    prompt:
      "Haz un resumen ejecutivo de mi patrimonio, ingresos de trabajo, depuración y retenciones con mis cifras actuales.",
  },
  {
    icon: Scale,
    label: "Tope del 40 % (1.340 UVT) y deducciones",
    prompt:
      "¿Cómo se calcula el límite conjunto del 40 % y las 1.340 UVT en la cédula general? ¿Cuáles deducciones y rentas exentas aplican de forma independiente?",
  },
  {
    icon: ShieldCheck,
    label: "Soportes y auditoría DIAN",
    prompt:
      "¿Qué documentos y soportes probatorios exige la DIAN para blindar mi declaración ante una fiscalización?",
  },
  {
    icon: Lightbulb,
    label: "Optimización y beneficios tributarios",
    prompt:
      "¿Qué estrategias legales (cuentas AFC, dependientes económicos, 1 % de compras con factura electrónica) puedo aplicar para optimizar mi impuesto?",
  },
  {
    icon: Briefcase,
    label: "25 % exención vs. costos en honorarios",
    prompt:
      "¿Por qué no puedo tomar el 25 % de renta exenta laboral sobre honorarios si también resto costos y gastos de la actividad?",
  },
];

function AsistentePage() {
  const aiSettings = useAppStore((s) => s.aiSettings);
  const setAiSettings = useAppStore((s) => s.setAiSettings);
  const d = useAppStore((s) => s.declaration);
  const normas = useAppStore((s) => s.normas);
  const c = useComputed();

  const [inputKey, setInputKey] = useState(aiSettings.geminiApiKey || "");
  const [selectedModel, setSelectedModel] = useState(resolveActiveModel(aiSettings.geminiModel));
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [showKeyText, setShowKeyText] = useState(false);
  const [serverAiReady, setServerAiReady] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [testError, setTestError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const hasApiKey = Boolean(aiSettings.geminiApiKey?.trim());
  const isAiConnected = hasApiKey || serverAiReady;

  useEffect(() => {
    let active = true;
    getServerAiStatusFn()
      .then((st) => {
        if (!active) return;
        setServerAiReady(Boolean(st.configured));
        if (!st.configured && !aiSettings.geminiApiKey?.trim()) {
          setConfigOpen(true);
        }
      })
      .catch(() => {
        if (active && !aiSettings.geminiApiKey?.trim()) setConfigOpen(true);
      });
    return () => {
      active = false;
    };
  }, [aiSettings.geminiApiKey]);

  useEffect(() => {
    setInputKey(aiSettings.geminiApiKey || "");
    setSelectedModel(resolveActiveModel(aiSettings.geminiModel));
  }, [aiSettings.geminiApiKey, aiSettings.geminiModel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleSaveKey() {
    const key = inputKey.trim();
    if (!key) return;
    setTestStatus("testing");
    setTestError(null);
    const res = await detectAndValidateApiKey(key);
    if (res.ok) {
      setTestStatus("ok");
      setSelectedModel(res.detectedModel);
      setDiscoveredModels(res.availableModels);
      setAiSettings({
        geminiApiKey: key,
        geminiModel: res.detectedModel,
      });
      setKeySaved(true);
      setTimeout(() => {
        setKeySaved(false);
        setConfigOpen(false);
      }, 1800);
    } else {
      setTestStatus("error");
      setTestError(res.error);
    }
  }

  function handleClearKey() {
    setInputKey("");
    setAiSettings({ geminiApiKey: "" });
    setTestStatus("idle");
    setTestError(null);
  }

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  async function run(questionText: string) {
    const cleanQ = questionText.trim();
    if (!cleanQ || busy) return;

    const key = inputKey.trim() || aiSettings.geminiApiKey || "";
    const history: GeminiChatMessage[] = messages
      .filter((m) => !m.streaming && m.text.trim())
      .map((m) => ({ role: m.role, text: m.text }));

    const userTurnId = `u-${Date.now()}`;
    const botTurnId = `m-${Date.now() + 1}`;

    setQ("");
    setErr(null);
    setBusy(true);
    setMessages((prev) => [
      ...prev,
      { id: userTurnId, role: "user", text: cleanQ },
      { id: botTurnId, role: "model", text: "", streaming: true },
    ]);

    const context = buildDetailedTaxContext(d, c);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await streamGeminiTributario({
        apiKey: key,
        model: selectedModel,
        question: cleanQ,
        context,
        normas: normasCorpus(normas),
        history,
        signal: controller.signal,
        onChunk: (acc, meta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botTurnId
                ? { ...m, text: acc, modelUsed: meta.modelUsed, source: meta.source }
                : m,
            ),
          );
        },
      });

      if (!res.ok) {
        setErr(res.error);
        setMessages((prev) => prev.filter((m) => !(m.id === botTurnId && !m.text)));
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botTurnId
              ? {
                  ...m,
                  text: res.text,
                  modelUsed: res.modelUsed,
                  source: res.source,
                  streaming: false,
                }
              : m,
          ),
        );
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error inesperado al consultar con Gemini.");
      setMessages((prev) => prev.filter((m) => !(m.id === botTurnId && !m.text)));
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  const knownIds = new Set<string>(GEMINI_MODELS.map((m) => m.id));
  const extraModels = discoveredModels.filter((m) => !knownIds.has(m));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Especialista Tributario · Streaming Multi-Turno"
        badge={
          hasApiKey
            ? `Especialista IA (${selectedModel})`
            : serverAiReady
              ? `Especialista IA (${selectedModel} · Servidor Seguro)`
              : "Modo Experto Local"
        }
        badgeTone={isAiConnected ? "ok" : "warn"}
        title="Especialista IA en Renta 210"
        description={`Copiloto enfocado exclusivamente en Tributación Colombiana, Estatuto Tributario, Ley 2277, normativa vigente AG ${d.year} y tus casillas reales del Formulario 210.`}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfigOpen((v) => !v)}
          >
            <Settings2 className="size-3.5" />
            Configurar API
            {configOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </Button>
        }
      />

      <GuideBox
        title="¿Qué puedes preguntarle al Especialista Tributario?"
        summary="Lee en tiempo real todas las casillas de tu expediente para explicarte cálculos, deducciones y ahorro legal."
        citation="Estatuto Tributario · Ley 2277 de 2022 · DUR 1625 de 2016"
        points={[
          {
            label: "Cálculos con tus cifras exactas",
            detail: "Pregunta cuánto cupo te queda del 40 % / 1.340 UVT, cómo se calculó tu Casilla 126 o por qué tienes saldo a favor.",
          },
          {
            label: "Planeación tributaria legal",
            detail: "Consulta cómo combinar cuentas AFC, dependientes (72 UVT), medicina prepagada y el 1 % de factura electrónica.",
          },
          {
            label: "Auditoría y sanciones DIAN",
            detail: "Verifica soportes obligatorios (Arts. 771-2 y 771-5), firmeza por beneficio de auditoría o reducción de sanciones (Art. 640).",
          },
        ]}
      />

      {/* Caja de Configuración colapsable */}
      {configOpen ? (
        <div className="rounded-2xl border border-line bg-bg-raised/80 p-5 space-y-4 shadow-sm animate-in fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
              Configuración de Google Gemini (Header seguro x-goog-api-key)
            </p>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-medium text-forest hover:underline"
            >
              Obtener API Key en Google AI Studio
              <ExternalLink className="size-3" />
            </a>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.9fr]">
            <div className="space-y-1.5">
              <label htmlFor="asistente-api-key" className="text-xs font-semibold text-ink">
                Google Gemini API Key (opcional — también funciona en modo local)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    id="asistente-api-key"
                    type={showKeyText ? "text" : "password"}
                    placeholder="Pega tu clave de Google AI Studio (AIzaSy... o AQ....)"
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value)}
                    className="h-10 w-full rounded-xl border border-line bg-surface px-3.5 pr-9 text-xs font-mono text-ink focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyText((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                    aria-label={showKeyText ? "Ocultar clave" : "Mostrar clave"}
                  >
                    {showKeyText ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <Button
                  size="sm"
                  onClick={handleSaveKey}
                  disabled={!inputKey.trim() || testStatus === "testing"}
                  className="h-10 px-4 bg-forest text-primary-fg hover:bg-forest-deep"
                >
                  {testStatus === "testing" ? (
                    "Validando..."
                  ) : keySaved ? (
                    <>
                      <Check className="size-4 mr-1" />
                      ¡Listo!
                    </>
                  ) : (
                    "Validar y Guardar"
                  )}
                </Button>
                {hasApiKey ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleClearKey}
                    aria-label="Borrar API Key"
                    className="h-10 px-2.5 text-muted hover:text-stamp"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </div>
              {testStatus === "ok" ? (
                <p className="text-xs text-forest font-medium flex items-center gap-1">
                  <Check className="size-3.5" /> Conexión verificada con {selectedModel}.
                </p>
              ) : null}
              {testStatus === "error" && testError ? (
                <p className="text-xs text-stamp font-medium flex items-center gap-1">
                  <AlertCircle className="size-3.5" /> {testError}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="asistente-model" className="text-xs font-semibold text-ink">
                Modelo Gemini Activo (Generación 3.5 / 3.8 / 4)
              </label>
              <select
                id="asistente-model"
                value={selectedModel}
                onChange={(e) => {
                  setSelectedModel(e.target.value);
                  setAiSettings({ geminiModel: e.target.value });
                }}
                className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink focus:border-forest focus:outline-none"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.desc}
                  </option>
                ))}
                {extraModels.map((id) => (
                  <option key={id} value={id}>
                    {id} (Detectado en tu cuenta)
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted">
                La clave se guarda solo en tu navegador y se envía por encabezado seguro sin exponerse en URLs.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Prompts Rápidos */}
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
          Consultas rápidas sobre su declaración (AG {d.year}):
        </p>
        <div className="flex flex-wrap gap-2">
          {PROMPTS.map((p) => {
            const PromptIcon = p.icon;
            return (
              <button
                key={p.label}
                type="button"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft hover:border-forest hover:bg-forest-mist/50 hover:text-forest disabled:opacity-50 transition-colors"
                onClick={() => void run(p.prompt)}
              >
                <PromptIcon className="size-3.5 text-forest shrink-0" />
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hilo Conversacional Multi-Turno */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-forest" />
            <span className="text-sm font-semibold text-ink">
              Conversación Tributaria ({messages.length === 0 ? "Nueva sesión" : `${Math.ceil(messages.length / 2)} consultas`})
            </span>
          </div>
          {messages.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                setErr(null);
              }}
              className="h-8 gap-1.5 text-xs text-muted hover:text-stamp"
            >
              <Trash2 className="size-3.5" />
              Limpiar chat
            </Button>
          ) : null}
        </div>

        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-bg-raised/60 p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-ink">
              Pregunte cualquier duda sobre su Formulario 210 o haga seguimiento paso a paso
            </p>
            <p className="text-xs text-muted max-w-lg mx-auto">
              El asistente analiza sus cifras actuales (Patrimonio {formatCOP(c.casillas[31] ?? 0)}, Renta Gravable{" "}
              {formatCOP(c.rentaLiquidaGravable)}, Impuesto Neto {formatCOP(c.impuestoNeto)}) y recuerda preguntas anteriores en esta conversación.
            </p>
          </div>
        ) : (
          <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
            {messages.map((msg) =>
              msg.role === "user" ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-xs bg-forest px-4 py-3 text-xs leading-relaxed text-primary-fg shadow-xs">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="rounded-2xl rounded-tl-xs border border-line bg-bg-raised/70 p-4 space-y-2.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={msg.source === "gemini" ? "ok" : "forest"} className="text-[10px]">
                        {msg.streaming
                          ? "Generando en vivo..."
                          : msg.modelUsed || "Asistente Tributario"}
                      </Badge>
                    </div>
                    {!msg.streaming && msg.text ? (
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted hover:bg-forest-mist hover:text-forest transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="size-3 text-emerald-600" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" /> Copiar
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>

                  {msg.text ? (
                    <FormattedMarkdown content={msg.text} />
                  ) : (
                    <div className="flex items-center gap-2 py-2 text-xs text-muted">
                      <span className="size-2 rounded-full bg-forest animate-ping" />
                      <span>Analizando artículos del Estatuto Tributario y sus cifras...</span>
                    </div>
                  )}
                </div>
              ),
            )}
            <div ref={bottomRef} />
          </div>
        )}

        {err ? (
          <div className="rounded-xl border border-stamp/30 bg-stamp-mist p-3.5 text-xs text-stamp flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{err}</span>
          </div>
        ) : null}

        {/* Compositor de mensaje */}
        <div className="space-y-2 border-t border-line pt-3">
          <textarea
            rows={3}
            className="w-full rounded-xl border border-line bg-bg-raised p-3.5 text-xs leading-relaxed text-ink focus:border-forest focus:outline-none resize-none"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void run(q);
              }
            }}
            placeholder="Escriba su pregunta o repregunta (Enter para enviar, Shift+Enter para salto de línea)..."
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardHint className="text-[11px]">
              Orientación basada en el Estatuto Tributario. Verifique siempre en el SI de Diligenciamiento de la DIAN.
            </CardHint>
            <div className="flex items-center gap-2">
              {busy ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleStop}
                  className="gap-1.5 border-stamp/40 text-stamp hover:bg-stamp-mist"
                >
                  <Square className="size-3.5 fill-current" />
                  Detener
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={busy || !q.trim()}
                onClick={() => void run(q)}
                className="gap-1.5 bg-forest text-primary-fg hover:bg-forest-deep"
              >
                <Send className="size-3.5" />
                {busy ? "Respondiendo..." : "Enviar consulta"}
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
