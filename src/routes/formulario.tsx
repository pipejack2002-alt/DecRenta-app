import { lazy, Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ClipboardPen, Download, FileCode, FileSpreadsheet, FileText, Printer, ShieldCheck, Users } from "lucide-react";
import { StepFooterNav } from "@/components/layout/step-footer-nav";
import { Button } from "@/components/ui/button";
import { GuideBox } from "@/components/ui/guide-box";
import { PageHeader } from "@/components/ui/page-header";
import { OfficialDian210 } from "@/components/tax/official-dian-210";
import { useAppStore, useComputed } from "@/lib/store";

const InformeClienteModal = lazy(() =>
  import("@/components/tax/informe-cliente-modal").then((m) => ({ default: m.InformeClienteModal })),
);
import {
  downloadFile,
  downloadStyledFormulario210Xlsx,
  downloadXlsxFile,
  generateFormulario210Csv,
  generateFormulario210Workbook,
  generateFormulario210Xml,
} from "@/lib/tax/export-dian";
import { downloadOfficialDian210Pdf } from "@/lib/tax/export-dian-pdf";
import { formatCOP, formatNumber } from "@/lib/tax/format";

export const Route = createFileRoute("/formulario")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: FormularioPage,
});

function FormularioPage() {
  const [informeOpen, setInformeOpen] = useState(false);
  const d = useAppStore((s) => s.declaration);
  const c = useComputed();
  const id = d.identity;

  async function exportXlsx() {
    const filename = `formulario-210-oficial-ag${d.year}-${id.nit || "dian"}.xlsx`;
    try {
      await downloadStyledFormulario210Xlsx(filename, d, c);
    } catch {
      const wb = await generateFormulario210Workbook(d, c);
      await downloadXlsxFile(filename, wb);
    }
  }

  function exportXml() {
    const xml = generateFormulario210Xml(d, c);
    downloadFile(`declaracion-210-ag${d.year}-${id.nit || "dian"}.xml`, xml, "application/xml");
  }

  function exportCsv() {
    const csv = generateFormulario210Csv(d, c);
    downloadFile(`formulario-210-ag${d.year}-${id.nit || "dian"}.csv`, csv, "text/csv");
  }

  function exportJson() {
    const jsonStr = JSON.stringify({ identity: id, casillas: c.casillas, year: d.year }, null, 2);
    downloadFile(`tributoapp-210-ag${d.year}-${id.nit || "dian"}.json`, jsonStr, "application/json");
  }

  function exportPdfOfficial() {
    downloadOfficialDian210Pdf(`Formulario_210_Oficial_AG${d.year}_${id.nit || "DIAN"}.pdf`, d, c);
  }

  return (
    <div className="space-y-6 pb-12 print:space-y-0 print:p-0 print:m-0">
      <div className="print:hidden no-print space-y-4" data-print-hide>
        <Link
          to="/declaracion"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink-soft hover:border-forest/40 hover:text-forest transition-colors"
        >
          <ClipboardPen className="size-3.5 text-forest" />
          <span>Volver a Diligenciamiento 210</span>
        </Link>
        <PageHeader
          eyebrow={`Paso 6 · DIAN Muisca Oficial · AG ${d.year}`}
          badge="Borrador Listo para Radicar"
          badgeTone="ok"
          title="Formulario 210 DIAN"
          description="Réplica fiel e interactiva con las casillas oficiales de Personas Naturales Residentes. Haz clic en cualquier casilla para inspeccionar su soporte y descarga en PDF, Excel, XML o Informe Ejecutivo."
          actions={
            <>
              <Button
                variant="default"
                size="sm"
                onClick={exportPdfOfficial}
                title="Descargar el PDF Oficial 1:1 de 1 sola página del Formulario 210 DIAN"
              >
                <FileText className="size-3.5" />
                PDF Oficial 210
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setInformeOpen(true)}
                title="Generar informe ejecutivo membretado con dictamen y firmas para entregar al cliente"
              >
                <FileText className="size-3.5 text-forest" />
                Informe Cliente
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={exportXlsx}
                title="Descargar Formulario 210 en Excel (.xlsx) estructurado con fórmulas oficiales"
              >
                <FileSpreadsheet className="size-3.5 text-forest" />
                Excel (.xlsx)
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportXml}
                title="Exportar archivo XML oficial compatible con el prevalidador de la DIAN"
              >
                <FileCode className="size-3.5 text-forest" />
                XML DIAN
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportCsv}
                title="Descargar archivo CSV compatible con Excel"
              >
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportJson}
                title="Exportar respaldo de casillas en formato JSON"
              >
                <Download className="size-3.5" />
                JSON
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                title="Imprimir o vista previa del Formulario 210 en 1 sola hoja vertical"
              >
                <Printer className="size-3.5" />
                Imprimir 210
              </Button>
            </>
          }
        />
        <GuideBox
          title="¿Cómo pasar este borrador al portal Muisca de la DIAN?"
          summary="Verifica tus casillas aquí y transcríbelas en el Servicio Informático de Diligenciamiento de la DIAN antes de tu vencimiento."
          citation="Portal Transaccional DIAN · Formulario 210 Personas Naturales Residentes"
          points={[
            {
              label: "1. Revisa el PDF o Excel casilla por casilla",
              detail: "Cada valor ya está redondeado al múltiplo de mil más cercano (Art. 577 E.T.) tal como lo exige la DIAN.",
            },
            {
              label: "2. Firma electrónica y presentación en Muisca",
              detail: "Ingresa a dian.gov.co / Usuario Registrado / Diligenciar y Presentar / Formulario 210, ingresa las casillas y firma electrónicamente.",
            },
            {
              label: "3. Pago con Formulario 490 (si hay saldo)",
              detail: "Si tu Casilla 136 es mayor a $ 0, genera el Recibo Oficial de Pago 490 en Muisca (PSE o bancos) y conserva el acuse.",
            },
          ]}
        />
      </div>

      {/* Modal del Informe Ejecutivo para el Cliente */}
      <Suspense fallback={null}>
        {informeOpen ? (
          <InformeClienteModal
            isOpen={informeOpen}
            onClose={() => setInformeOpen(false)}
            computed={c}
            declaration={d}
          />
        ) : null}
      </Suspense>

      {/* Resumen Superior Rápido */}
      <div
        data-print-hide
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-2xl border border-line bg-surface p-4 shadow-xs text-xs print:hidden no-print"
      >
        <div>
          <span className="text-muted">Patrimonio Líquido (31):</span>
          <p className="font-mono text-sm font-bold text-ink">{formatCOP(c.casillas[31] ?? 0)}</p>
        </div>
        <div>
          <span className="text-muted">Renta Líquida Gravable (97):</span>
          <p className="font-mono text-sm font-bold text-ink">{formatCOP(c.rentaLiquidaGravable ?? 0)}</p>
        </div>
        <div>
          <span className="text-muted">Total Impuesto a Cargo (129):</span>
          <p className="font-mono text-sm font-bold text-forest">{formatCOP(c.impuestoCargo ?? 0)}</p>
        </div>
        <div>
          <span className="text-muted">
            {c.saldoPagar > 0 ? "Total Saldo a Pagar (136):" : "Total Saldo a Favor (137):"}
          </span>
          <p
            className={`font-mono text-sm font-bold ${
              c.saldoPagar > 0 ? "text-stamp font-black" : "text-forest font-black"
            }`}
          >
            {formatCOP(c.saldoPagar || c.saldoFavor)}
          </p>
        </div>
      </div>

      {/* Componente Central del Formulario Oficial DIAN 210 */}
      <div className="dian-form-wrapper w-full print:w-full print:m-0 print:p-0">
        <OfficialDian210 hideExportActions />
      </div>

      {/* Información Legal y Control de Recaudo */}
      <div className="rounded-2xl border border-line bg-surface p-4 text-xs text-muted space-y-1 print:hidden no-print" data-print-hide>
        <div className="flex items-center gap-2 text-ink font-semibold">
          <ShieldCheck className="size-4 text-forest" />
          <span>Cumplimiento Legal y Verificación Formal DIAN</span>
        </div>
        <p>
          Las casillas 1 a 141 son calculadas y consolidadas en estricta conformidad con la Ley 2277 de 2022, el Estatuto Tributario Nacional (E.T.) y las directrices del sistema MUISCA de la DIAN.
        </p>
        <p className="text-[11px] text-faint">
          Espacios 980–997 corresponden a las firmas del declarante, contador público (si el patrimonio o ingresos superan {formatNumber(100000)} UVT) y control de la entidad recaudadora.
        </p>
      </div>

      {/* Navegación entre pasos */}
      <StepFooterNav
        printHide
        prev={{
          to: "/liquidacion",
          step: "05",
          eyebrow: "Paso anterior",
          label: "Liquidación y Anticipos",
        }}
        next={{
          to: "/clientes",
          eyebrow: "Portafolio",
          label: "Gestor de Clientes",
          icon: Users,
        }}
      />
    </div>
  );
}

