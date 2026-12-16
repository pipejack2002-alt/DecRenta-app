import {
  AlertCircle,
  BarChart3,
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
  Lock,
  Scale,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormattedMarkdown } from "@/components/ui/formatted-markdown";
import {
  detectAndValidateApiKey,
  extractDocumentWithGemini,
  GEMINI_MODELS,
  resolveActiveModel,
  streamGeminiTributario,
  type GeminiChatMessage,
} from "@/lib/ai/gemini";
import { extractDocumentServerFn, getServerAiStatusFn } from "@/lib/ai/gemini-server";
import { buildDetailedTaxContext } from "@/lib/ai/tax-context";
import { normasCorpus, type VaultDoc } from "@/lib/docs/types";
import { useAppStore, useComputed } from "@/lib/store";
import { ExtractionPreviewModal } from "./extraction-preview-modal";

interface ModalTurn {
  id: string;
  role: "user" | "model";
  text: string;
  modelUsed?: string;
  source?: "gemini" | "local";
  streaming?: boolean;
}

const QUICK_PROMPTS: { icon: LucideIcon; label: string; prompt: string }[] = [
  {
    icon: FileText,
    label: "Explicar cálculo del impuesto y saldo",
    prompt: "¿Cómo se calculó mi impuesto neto y saldo final según la tabla del art. 241 E.T.?",
  },
  {
    icon: BarChart3,
    label: "Resumen de cifras clave",
    prompt:
      "Haz un resumen ejecutivo de mi patrimonio, ingresos de trabajo, depuración y retenciones con mis cifras actuales.",
  },
  {
    icon: Scale,
    label: "Tope del 40 % (1.340 UVT)",
    prompt:
      "¿Cómo se calcula el límite conjunto del 40 % y las 1.340 UVT en la cédula general? ¿Qué deducciones van por fuera?",
  },
  {
    icon: ShieldCheck,
    label: "Soportes y auditoría DIAN",
    prompt:
      "¿Qué documentos y soportes probatorios exige la DIAN para blindar mi declaración ante una fiscalización?",
  },
  {
    icon: Lightbulb,
    label: "Optimización tributaria",
    prompt:
      "¿Qué estrategias legales (cuentas AFC, dependientes, 1 % de compras con factura electrónica) puedo aplicar para optimizar mi impuesto?",
  },
];

export function GeminiAsistenteModal({
  isOpen,
  onClose,
  initialText = "",
}: {
  isOpen: boolean;
  onClose: () => void;
  initialText?: string;
  initialKind?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const aiSettings = useAppStore((s) => s.aiSettings);
  const setAiSettings = useAppStore((s) => s.setAiSettings);
  const d = useAppStore((s) => s.declaration);
  const normas = useAppStore((s) => s.normas);
  const c = useComputed();

  const [inputKey, setInputKey] = useState(aiSettings.geminiApiKey || "");
  const [selectedModel, setSelectedModel] = useState<string>(resolveActiveModel(aiSettings.geminiModel));
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [showKeyText, setShowKeyText] = useState(false);
  const [serverAiReady, setServerAiReady] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [testError, setTestError] = useState<string | null>(null);

  const [question, setQuestion] = useState(initialText);
  const [messages, setMessages] = useState<ModalTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [extractedData, setExtractedData] = useState<{
    doc: VaultDoc;
    amounts: Record<string, number>;
    notes?: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      const currentKey = aiSettings.geminiApiKey || "";
      setInputKey(currentKey);
      setSelectedModel(resolveActiveModel(aiSettings.geminiModel));
      setTestStatus(currentKey ? "ok" : "idle");
      setTestError(null);
      getServerAiStatusFn()
        .then((st) => {
          setServerAiReady(Boolean(st.configured));
          setShowConfig(!currentKey && !st.configured);
        })
        .catch(() => {
          setShowConfig(!currentKey);
        });
    } else {
      abortRef.current?.abort();
    }
  }, [isOpen, aiSettings.geminiApiKey, aiSettings.geminiModel]);

  useEffect(() => {
    if (initialText) {
      setQuestion(initialText);
    }
  }, [initialText]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  if (!isOpen || !mounted) return null;

  const hasApiKey = Boolean(inputKey.trim() || aiSettings.geminiApiKey?.trim());
  const isAiConnected = hasApiKey || serverAiReady;
  const knownIds = new Set<string>(GEMINI_MODELS.map((m) => m.id));
  const extraModels = discoveredModels.filter((m) => !knownIds.has(m));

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
        setShowConfig(false);
      }, 1500);
    } else {
      setTestStatus("error");
      setTestError(res.error);
    }
  }

  function handleClearKey() {
    if (confirm("¿Desea borrar la clave API Key guardada de Google Gemini?")) {
      setInputKey("");
      setAiSettings({ geminiApiKey: "" });
      setTestStatus("idle");
      setTestError(null);
    }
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
      // ignore
    }
  }

  async function handleConsultar(queryText?: string) {
    const q = (queryText ?? question).trim();
    if (!q || busy) return;

    const key = inputKey.trim() || aiSettings.geminiApiKey || "";
    const history: GeminiChatMessage[] = messages
      .filter((m) => !m.streaming && m.text.trim())
      .map((m) => ({ role: m.role, text: m.text }));

    const userId = `u-${Date.now()}`;
    const botId = `m-${Date.now() + 1}`;

    setQuestion("");
    setBusy(true);
    setError(null);
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text: q },
      { id: botId, role: "model", text: "", streaming: true },
    ]);

    const context = buildDetailedTaxContext(d, c);

    const isCertificate =
      Boolean(key || serverAiReady) &&
      /formato 220|certificado|retenci[oó]n|extracto|bancario|cesant[ií]as|salarios|aval[uú]o/i.test(q) &&
      /\d{3,}/.test(q);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (isCertificate) {
        const extractPromise = key
          ? extractDocumentWithGemini({
              text: q,
              kind: "formato220",
              apiKey: key,
              model: selectedModel,
            })
          : extractDocumentServerFn({
              data: { text: q, kind: "formato220", model: selectedModel },
            });
        extractPromise
          .then((ext) => {
            if (ext.ok && Object.keys(ext.amounts).length > 0) {
              setExtractedData({
                doc: {
                  id: `doc-ai-${Date.now()}`,
                  name: "Certificado Extraído IA",
                  kind: "formato220",
                  mime: "text/plain",
                  size: q.length,
                  addedAt: new Date().toISOString(),
                  notes: ext.notes || "",
                },
                amounts: ext.amounts,
                notes: ext.notes,
              });
            }
          })
          .catch(() => {
            // La consulta principal continúa normalmente
          });
      }

      const res = await streamGeminiTributario({
        question: q,
        context,
        normas: normasCorpus(normas),
        apiKey: key,
        model: selectedModel,
        history,
        signal: controller.signal,
        onChunk: (acc, meta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? { ...m, text: acc, modelUsed: meta.modelUsed, source: meta.source }
                : m,
            ),
          );
        },
      });

      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? { ...m, text: res.text, modelUsed: res.modelUsed, source: res.source, streaming: false }
              : m,
          ),
        );
      } else {
        setError(res.error);
        setMessages((prev) => prev.filter((m) => !(m.id === botId && !m.text)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar la consulta.");
      setMessages((prev) => prev.filter((m) => !(m.id === botId && !m.text)));
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="relative my-auto flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3 border-b border-line bg-bg/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-forest text-primary-fg shadow-sm">
              <Sparkles className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-ink leading-tight truncate">
                Asistente IA Google Gemini
              </h2>
              <p className="text-[11px] text-muted truncate">
                Streaming multi-turno · Formulario 210 · AG {d.year}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Badge tone={isAiConnected ? "ok" : "warn"} className="hidden sm:inline-flex gap-1 py-1 text-[11px]">
              <Key className="size-3" />
              {hasApiKey ? selectedModel : serverAiReady ? `${selectedModel} · Servidor` : "Modo Local"}
            </Badge>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowConfig((v) => !v)}
              className="h-8 gap-1 text-xs"
            >
              <Settings2 className="size-3.5" />
              <span className="hidden sm:inline">API</span>
              {showConfig ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted hover:bg-forest-mist hover:text-forest transition-colors"
              aria-label="Cerrar"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Cuerpo con Scroll */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showConfig ? (
            <div className="rounded-xl border border-line bg-bg/60 p-4 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted flex items-center gap-1.5">
                  <Lock className="size-3 text-forest" /> Configuración Gemini (opcional)
                </p>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-medium text-forest hover:underline"
                >
                  Google AI Studio <ExternalLink className="size-3" />
                </a>
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showKeyText ? "text" : "password"}
                    placeholder="Pega tu clave de Google AI Studio (AIzaSy... o AQ....)"
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 pr-9 text-xs font-mono text-ink focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyText((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink p-1"
                    aria-label={showKeyText ? "Ocultar clave" : "Mostrar clave"}
                  >
                    {showKeyText ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
                <Button
                  size="sm"
                  onClick={handleSaveKey}
                  disabled={!inputKey.trim() || testStatus === "testing"}
                  className="h-9 px-3.5 bg-forest text-primary-fg hover:bg-forest-deep text-xs"
                >
                  {testStatus === "testing" ? "Validando..." : keySaved ? "✓ Guardada" : "Guardar"}
                </Button>
                {hasApiKey ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleClearKey}
                    aria-label="Borrar API Key"
                    className="h-9 px-2 text-muted hover:text-stamp"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </div>

              {testError ? (
                <p className="text-xs text-stamp flex items-center gap-1">
                  <AlertCircle className="size-3.5" />
                  {testError}
                </p>
              ) : null}

              <select
                value={selectedModel}
                onChange={(e) => {
                  setSelectedModel(e.target.value);
                  setAiSettings({ geminiModel: e.target.value });
                }}
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-forest focus:outline-none"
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
            </div>
          ) : null}

          {/* Prompts rápidos */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((p) => {
              const PromptIcon = p.icon;
              return (
                <button
                  key={p.label}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConsultar(p.prompt)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-ink-soft hover:border-forest hover:bg-forest-mist hover:text-forest disabled:opacity-50 transition-colors"
                >
                  <PromptIcon className="size-3.5 text-forest shrink-0" />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Conversación */}
          {messages.length > 0 ? (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMessages([])}
                  className="text-[11px] text-muted hover:text-stamp inline-flex items-center gap-1"
                >
                  <Trash2 className="size-3" /> Limpiar conversación
                </button>
              </div>
              {messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-xs bg-forest px-3.5 py-2.5 text-xs leading-relaxed text-primary-fg">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="rounded-2xl rounded-tl-xs border border-forest/25 bg-forest-mist/25 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-forest/15 pb-1.5">
                      <Badge tone={msg.source === "gemini" ? "ok" : "forest"} className="text-[10px]">
                        {msg.streaming ? "Generando..." : msg.modelUsed || selectedModel}
                      </Badge>
                      {!msg.streaming && msg.text ? (
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.text)}
                          className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-forest"
                        >
                          {copiedId === msg.id ? <Check className="size-3" /> : <Copy className="size-3" />}
                          {copiedId === msg.id ? "Copiado" : "Copiar"}
                        </button>
                      ) : null}
                    </div>
                    {msg.text ? (
                      <div className="rounded-xl bg-surface/95 p-3.5 border border-line/70">
                        <FormattedMarkdown content={msg.text} />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 py-1 text-xs text-muted">
                        <span className="size-2 rounded-full bg-forest animate-ping" />
                        <span>Consultando Estatuto Tributario y cifras...</span>
                      </div>
                    )}
                  </div>
                ),
              )}
              <div ref={endRef} />
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-stamp/30 bg-stamp-mist p-3 text-xs text-stamp flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}
        </div>

        {/* Compositor fijo al pie */}
        <div className="border-t border-line bg-bg/50 px-5 py-3.5 space-y-2">
          <div className="flex gap-2">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleConsultar();
                }
              }}
              placeholder="Pregunte sobre el 210 o pegue el texto de un certificado para extraer cifras..."
              className="flex-1 rounded-xl border border-line bg-surface p-2.5 text-xs text-ink focus:border-forest focus:outline-none resize-none"
            />
            <div className="flex flex-col justify-end gap-1.5">
              {busy ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleStop}
                  className="h-9 gap-1 border-stamp/40 text-stamp hover:bg-stamp-mist text-xs"
                >
                  <Square className="size-3 fill-current" />
                  Detener
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleConsultar()}
                  disabled={!question.trim()}
                  className="h-9 gap-1.5 bg-forest text-primary-fg hover:bg-forest-deep px-4 text-xs font-semibold"
                >
                  <Send className="size-3.5" />
                  Enviar
                </Button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>Enter para enviar · Shift+Enter nueva línea · Gemini 3.5/3.8/4 + Motor Local</span>
            <button type="button" onClick={onClose} className="hover:text-ink font-medium">
              Cerrar (Esc)
            </button>
          </div>
        </div>
      </div>

      {extractedData ? (
        <ExtractionPreviewModal
          doc={extractedData.doc}
          amounts={extractedData.amounts}
          notes={extractedData.notes}
          onClose={() => setExtractedData(null)}
        />
      ) : null}
    </div>,
    document.body,
  );
}
