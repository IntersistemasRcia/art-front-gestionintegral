import React, { useState, useCallback, useMemo, useRef, useLayoutEffect, useEffect } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

import styles from "./AvisoObraPdfGenerator.module.css";
import { Provincias } from "./data/provincias";
import { AvisosObraTipos } from "./data/avisosObraTipos";
import { getDefaultAvisoObra } from "./data/defaultAvisoObra";
import { AvisoObraRecord } from "./types/types";
import Formato from "@/utils/Formato";
import CustomButton from "@/utils/ui/button/CustomButton";

export const AvisosObraPdfGenerator = ({ data: incomingData = {} }: AvisoObraPdfGeneratorProps) => {
  const data = useMemo(() => getDefaultAvisoObra(incomingData), [incomingData]);

  const pdfRef = useRef<HTMLDivElement | null>(null);
  const measureRootRef = useRef<HTMLDivElement | null>(null);
  const headerMeasureRef = useRef<HTMLDivElement | null>(null);
  const footerMeasureRef = useRef<HTMLDivElement | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [measureVersion, setMeasureVersion] = useState(0);
  const [pageGroups, setPageGroups] = useState<string[][]>(DEFAULT_PAGE_GROUPS);

  const provinciaDesc = useMemo(
    () => Provincias.find((r) => r.Codigo === data.direccionPciaCodigo)?.Descripcion ?? "",
    [data.direccionPciaCodigo]
  );

  const obraTipoDesc = useMemo(
    () => AvisosObraTipos.find((r) => r.Codigo === data.obraTipo)?.Descripcion ?? "",
    [data.obraTipo]
  );

  const otherActivitiesChunks = useMemo(
    () => splitLongTextChunks(data.actOtros, MAX_OTHER_ACT_CHARS_PER_BLOCK),
    [data.actOtros]
  );

  const blocks = useMemo<PdfBlockDefinition[]>(() => {
    const baseBlocks: PdfBlockDefinition[] = [
      {
        id: "empleador",
        node: (
          <div className={styles.sectionBlock}>
            <div className={styles.title}>AVISO DE OBRA</div>
            <SectionTitle title="Datos del Empleador" />
            <div className={styles.grid2}>
              <Field label="CUIT del Empleador" value={Formato.CUIP(data.empleadorCUIT)} />
              <Field label="Razón Social" value={data.empleadorRazonSocial} />
            </div>
          </div>
        ),
      },
      {
        id: "ubicacion",
        node: (
          <div className={styles.sectionBlock}>
            <SectionTitle title="Ubicación de la Obra" />
            <div className={styles.grid2}>
              <Field label="Calle / Ruta" value={data.direccionCalleRuta} />
              <Field label="Número / KM" value={data.direccionNumero} />
              <Field label="Localidad" value={data.direccionLocalidad} />
              <Field label="Depto. / Partido" value={data.direccionDeptoPartido} />
              <Field label="Provincia" value={provinciaDesc} />
              <Field label="Código Postal Argentino (CPA)" value={data.direccionCPA} />
            </div>
          </div>
        ),
      },
      {
        id: "tipo-actividad",
        node: (
          <div className={styles.sectionBlock}>
            <SectionTitle title="Tipo de Aviso y Actividad General" />
            <div className={styles.tipoActividadGrid}>
              <Field label="Tipo de Aviso" value={obraTipoDesc} />

              <div className={styles.resolContainer}>
                <div className={styles.fieldLabel}>Resolución Aplicable</div>
                <div className={styles.resolChecks}>
                  <CheckboxItem label="51/97" checked={data.obraResolucion === "51/97"} />
                  <CheckboxItem label="35/98" checked={data.obraResolucion === "35/98"} />
                </div>
              </div>

              <div className={styles.grid2}>
                <Field label="Superficie Cubierta (m²)" value={data.superficie} />
                <Field label="Número de Plantas" value={data.plantas} />
              </div>

              <Field
                label="Fecha Declaración de Inicio de Actividad de Obra"
                value={Formato.Fecha(data.actividadInicioFecha)}
              />
            </div>
          </div>
        ),
      },
      {
        id: "desc-ing-civil",
        node: (
          <div className={styles.sectionBlock}>
            <SectionTitle title="Descripción de la Obra" />
            <div className={styles.block}>
              <div className={styles.blockTitle}>INGENIERÍA CIVIL</div>
              <div className={styles.blockContent}>
                <div className={styles.grid3}>
                  <CheckboxItem label="Caminos" checked={isChecked(data.ingCivCaminos)} />
                  <CheckboxItem label="Calles" checked={isChecked(data.ingCivCalles)} />
                  <CheckboxItem label="Autopistas" checked={isChecked(data.ingCivAutopistas)} />
                  <CheckboxItem label="Puentes" checked={isChecked(data.ingCivPuentes)} />
                  <CheckboxItem label="Túneles" checked={isChecked(data.ingCivTuneles)} />
                  <CheckboxItem label="Obras Ferroviarias" checked={isChecked(data.ingCivObrFerroviarias)} />
                  <CheckboxItem label="Obras Hidráulicas" checked={isChecked(data.ingCivObrHidraulicas)} />
                  <CheckboxItem label="Alcantarillas" checked={isChecked(data.ingCivAlcantarillas)} />
                  <CheckboxItem label="Puertos" checked={isChecked(data.ingCivPuertos)} />
                  <CheckboxItem label="Aeropuertos" checked={isChecked(data.ingCivAeropuertos)} />
                  <CheckboxItem label="Otros de Ingeniería Civil" checked={isChecked(data.ingCivOtros)} />
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "desc-arq-montajes",
        node: (
          <div className={styles.grid2}>
            <div className={styles.block}>
              <div className={styles.blockTitle}>ARQUITECTURA</div>
              <div className={styles.blockContent}>
                <div className={styles.grid2}>
                  <CheckboxItem label="Viviendas" checked={isChecked(data.arqViviendas)} />
                  <CheckboxItem label="Edif. Pisos Múltiples" checked={isChecked(data.arqEdifPisosMultiples)} />
                  <CheckboxItem label="Urbanización" checked={isChecked(data.arqUrbanizacion)} />
                  <CheckboxItem label="Edif. Comerciales" checked={isChecked(data.arqEdifComerciales)} />
                  <CheckboxItem label="Edif. Oficinas" checked={isChecked(data.arqEdifOficinas)} />
                  <CheckboxItem label="Escuelas" checked={isChecked(data.arqEscuelas)} />
                  <CheckboxItem label="Hospitales" checked={isChecked(data.arqHospitales)} />
                  <CheckboxItem label="Otros de Arquitectura" checked={isChecked(data.arqOtros)} />
                </div>
              </div>
            </div>

            <div className={styles.block}>
              <div className={styles.blockTitle}>MONTAJES INDUSTRIALES</div>
              <div className={styles.blockContent}>
                <div className={styles.grid2}>
                  <CheckboxItem label="Destilería" checked={isChecked(data.monIndDestileria)} />
                  <CheckboxItem label="Generación Eléctrica" checked={isChecked(data.monIndGenElectrica)} />
                  <CheckboxItem label="Minería" checked={isChecked(data.monIndMineria)} />
                  <CheckboxItem label="Manuf. Urbana" checked={isChecked(data.monIndManufUrbana)} />
                  <CheckboxItem label="Otros Montajes" checked={isChecked(data.monIndOtros)} />
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "desc-ductos-redes-otras",
        node: (
          <div className={styles.grid3}>
            <div className={styles.block}>
              <div className={styles.blockTitle}>DUCTOS Y TUBERÍAS</div>
              <div className={styles.blockContent}>
                <div className={styles.grid2}>
                  <CheckboxItem label="Red de Tuberías" checked={isChecked(data.ductosTuberias)} />
                  <CheckboxItem label="Estaciones" checked={isChecked(data.ductosEstaciones)} />
                  <CheckboxItem label="Otros Ductos" checked={isChecked(data.ductosOtros)} />
                </div>
              </div>
            </div>

            <div className={styles.block}>
              <div className={styles.blockTitle}>REDES</div>
              <div className={styles.blockContent}>
                <div className={styles.grid2}>
                  <CheckboxItem label="Trans. Eléctrica A.V." checked={isChecked(data.redesTransElectAV)} />
                  <CheckboxItem label="Trans. Eléctrica B.V." checked={isChecked(data.redesTransElectBV)} />
                  <CheckboxItem label="Comunicaciones" checked={isChecked(data.redesComunicaciones)} />
                  <CheckboxItem label="Otras Redes" checked={isChecked(data.redesOtros)} />
                </div>
              </div>
            </div>

            <div className={styles.block}>
              <div className={styles.blockTitle}>OTRAS CONSTRUCCIONES</div>
              <div className={styles.blockContent}>
                <div className={styles.grid2}>
                  <CheckboxItem label="Excavaciones" checked={isChecked(data.otrasConstExcavaciones)} />
                  <CheckboxItem label="Inst. Hidráulicas/Gas" checked={isChecked(data.otrasConstInstHidrGas)} />
                  <CheckboxItem label="Inst. Eléctricas" checked={isChecked(data.otrasConstInstElectro)} />
                  <CheckboxItem label="Reparaciones" checked={isChecked(data.otrasConstReparaciones)} />
                  <CheckboxItem label="Otros Varios" checked={isChecked(data.otrasConstOtros)} />
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "tareas-actividades",
        keepWithNext: true,
        node: (
          <div className={styles.sectionBlock}>
            <SectionTitle title="Tareas y Actividades a Realizar" />
            <div className={styles.activitiesBox}>
              <div className={styles.grid4}>
                <CheckboxItem label="Excavación" checked={isChecked(data.actExcavacion)} />
                <CheckboxItem label="Hormigón Armado (H.A.)" checked={isChecked(data.actHA)} />
                <CheckboxItem label="Estructuras Metálicas" checked={isChecked(data.actEstructMetalicas)} />
                <CheckboxItem label="Pintura" checked={isChecked(data.actPintura)} />

                <CheckboxItem label="Silletas" checked={isChecked(data.actSilletas)} />
                <CheckboxItem label="Alta y Media Tensión" checked={isChecked(data.actAltaMediaTension)} />
                <CheckboxItem label="Demolición" checked={isChecked(data.actDemolicion)} />
                <CheckboxItem label="Montajes Eléctricos" checked={isChecked(data.actMontajesElectro)} />

                <CheckboxItem label="Electricidad" checked={isChecked(data.actElectricidad)} />
                <CheckboxItem label="Mayor a 1000m² Sup. Cub." checked={isChecked(data.actMayorMilSupCubierta)} />
                <CheckboxItem label="Medios de Izaje" checked={isChecked(data.actMediosIzaje)} />
                <CheckboxItem label="Albañilería" checked={isChecked(data.actAlbanileria)} />

                <CheckboxItem label="Instalaciones" checked={isChecked(data.actInstalaciones)} />
                <CheckboxItem label="Ascensores" checked={isChecked(data.actAscensores)} />
                <CheckboxItem label="Otros (detallar abajo)" checked={(data.actOtros ?? "").trim() !== ""} />
              </div>
            </div>
          </div>
        ),
      },
    ];

    otherActivitiesChunks.forEach((chunkText, idx) => {
      const titleSuffix =
        otherActivitiesChunks.length > 1 ? ` (${idx + 1}/${otherActivitiesChunks.length})` : "";
      baseBlocks.push({
        id: `otras-actividades-${idx}`,
        node: (
          <div className={styles.otherActivitiesBox}>
            <div className={styles.otherActTitle}>{`Otras Actividades${titleSuffix}:`}</div>
            <div className={styles.otherActText}>{chunkText}</div>
          </div>
        ),
      });
    });

    baseBlocks.push({
      id: "fechas-ejecucion",
      node: (
        <div className={styles.sectionBlock}>
          <SectionTitle title="Fechas de Ejecución" />
          <div className={styles.grid2}>
            <Field label="Fecha Inicio Excavación" value={Formato.Fecha(data.excavacionInicioFecha)} />
            <Field label="Fecha Fin Excavación" value={Formato.Fecha(data.excavacionFinFecha)} />
            <Field label="Fecha Inicio Demolición" value={Formato.Fecha(data.demolicionInicioFecha)} />
            <Field label="Fecha Fin Demolición" value={Formato.Fecha(data.demolicionFinFecha)} />
            <Field label="Fecha Estimada Fin Obra" value={Formato.Fecha(data.actividadFinFecha)} />
            <Field label="Fecha Suspensión (si aplica)" value={Formato.Fecha(data.suspensionFecha)} />
            <Field label="Fecha Reinicio (si aplica)" value={Formato.Fecha(data.reinicioFecha)} />
          </div>
        </div>
      ),
    });

    return baseBlocks;
  }, [data, obraTipoDesc, otherActivitiesChunks, provinciaDesc]);

  const blockMap = useMemo(() => {
    const map = new Map<string, React.ReactNode>();
    for (const block of blocks) {
      map.set(block.id, block.node);
    }
    return map;
  }, [blocks]);

  const handleTriggerMeasure = useCallback(() => {
    setMeasureVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let active = true;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setMeasureVersion((v) => v + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    const root = measureRootRef.current;
    if (!root) return;

    const headerHeight = (headerMeasureRef.current?.offsetHeight ?? 70) + HEADER_MARGIN_BOTTOM_PX;
    const footerHeight = (footerMeasureRef.current?.offsetHeight ?? 24) + FOOTER_TOP_SPACING_PX;
    const availableBodyHeight =
      A4_PX_H - PAGE_VERTICAL_PADDING_PX - headerHeight - footerHeight - SAFETY_BUFFER_PX;

    const blockNodes = Array.from(
      root.querySelectorAll<HTMLElement>("[data-measure-block='true']")
    );
    if (blockNodes.length !== blocks.length) return;

    const heights = blockNodes.map((el) => el.offsetHeight);
    const computedGroups = paginateBlockHeights(blocks, heights, availableBodyHeight);

    setPageGroups((prev) => {
      const prevKey = prev.map((g) => g.join(",")).join("|");
      const nextKey = computedGroups.map((g) => g.join(",")).join("|");
      return prevKey === nextKey ? prev : computedGroups;
    });
  }, [blocks, measureVersion]);

  const handleGenerate = useCallback(() => {
    generatePdfFromHtml(pdfRef, "AvisoDeObra.pdf", setIsGenerating);
  }, []);

  const totalPages = pageGroups.length;

  return (
    <div className={styles.screenContainer}>
      <div className={styles.buttonContainer}>
        <CustomButton onClick={handleGenerate} disabled={isGenerating}>
          {isGenerating ? "GENERANDO PDF..." : "DESCARGAR PDF"}
        </CustomButton>
      </div>

      {/* Contenedor fuera de pantalla para medir alturas exactas en ancho útil A4 */}
      <div ref={measureRootRef} className={styles.measureContainer} aria-hidden="true">
        <div ref={headerMeasureRef}>
          <InstitutionalHeader onLogoLoad={handleTriggerMeasure} />
        </div>
        {blocks.map((block) => (
          <div
            key={block.id}
            data-measure-block="true"
            className={styles.measureBlock}
          >
            {block.node}
          </div>
        ))}
        <div ref={footerMeasureRef} className={styles.pageFooter}>
          <span className={styles.pageNumber}>Página 1 de 1</span>
        </div>
      </div>

      {/* Páginas A4 visibles y listas para exportar */}
      <div ref={pdfRef} className={styles.pdfRoot}>
        {pageGroups.map((groupIds, pageIndex) => (
          <div key={`page-${pageIndex}`} className={styles.page}>
            <InstitutionalHeader onLogoLoad={handleTriggerMeasure} />

            <div className={styles.pageBody}>
              {groupIds.map((blockId) => (
                <React.Fragment key={blockId}>{blockMap.get(blockId)}</React.Fragment>
              ))}
            </div>

            <div className={styles.pageFooter}>
              <span className={styles.pageNumber}>
                Página {pageIndex + 1} de {totalPages}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ================= SUBCOMPONENTES INTERNOS ================= */

const InstitutionalHeader = ({ onLogoLoad }: InstitutionalHeaderProps) => (
  <div className={styles.institutionalHeader}>
    <div className={styles.headerLogoWrapper}>
      <img
        src={LOGO_SRC}
        alt="ART Mutual Rural"
        className={styles.headerLogo}
        onLoad={onLogoLoad}
      />
    </div>
    <div className={styles.headerInstitutionalData}>
      {INSTITUTIONAL_LINES.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  </div>
);

const Field = ({ label, value, large = false }: FieldProps) => (
  <div className={`${styles.fieldWrapper} ${large ? styles.fieldLarge : ""}`}>
    <span className={styles.fieldLabel}>{label}</span>
    <span className={styles.fieldValue}>{value ?? "--"}</span>
  </div>
);

const CheckboxItem = ({ label, checked }: CheckboxItemProps) => (
  <div className={styles.checkboxItem}>
    <div className={`${styles.checkboxBox} ${checked ? styles.checkboxChecked : ""}`}>
      {checked && (
        <svg
          className={styles.checkboxTickSvg}
          viewBox="0 0 12 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M2.2 6.3L4.8 8.9L9.8 3.2"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
    <span className={styles.checkboxLabel}>{label}</span>
  </div>
);

const SectionTitle = ({ title }: SectionTitleProps) => (
  <div className={styles.sectionTitle}>{title}</div>
);

/* ================= HELPERS / LÓGICA AUXILIAR ================= */

function isChecked(value: unknown): boolean {
  return value === "S";
}

function splitLongTextChunks(rawText: string | null | undefined, maxChars: number): string[] {
  const trimmed = (rawText ?? "").trim();
  if (!trimmed) return ["--"];
  if (trimmed.length <= maxChars) return [trimmed];

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxChars) {
    let splitIdx = remaining.lastIndexOf("\n", maxChars);
    if (splitIdx < Math.floor(maxChars * 0.4)) {
      splitIdx = remaining.lastIndexOf(" ", maxChars);
    }
    if (splitIdx <= 0) {
      splitIdx = maxChars;
    }
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks.length > 0 ? chunks : ["--"];
}

function paginateBlockHeights(
  blocks: PdfBlockDefinition[],
  heights: number[],
  availableBodyHeight: number
): string[][] {
  const pages: string[][] = [];
  let currentIds: string[] = [];
  let usedHeight = 0;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const h = heights[i] ?? 0;

    if (currentIds.length === 0) {
      currentIds.push(block.id);
      usedHeight = h;
      continue;
    }

    const nextHeightWithCurrent = usedHeight + BODY_BLOCK_GAP_PX + h;
    const hasKeepWithNext = Boolean(block.keepWithNext) && i + 1 < blocks.length;
    const pairHeight = hasKeepWithNext ? h + BODY_BLOCK_GAP_PX + (heights[i + 1] ?? 0) : h;
    const pairFitsFreshPage = pairHeight <= availableBodyHeight;

    if (
      nextHeightWithCurrent > availableBodyHeight ||
      (hasKeepWithNext && pairFitsFreshPage && usedHeight + BODY_BLOCK_GAP_PX + pairHeight > availableBodyHeight)
    ) {
      pages.push(currentIds);
      currentIds = [block.id];
      usedHeight = h;
    } else {
      currentIds.push(block.id);
      usedHeight = nextHeightWithCurrent;
    }
  }

  if (currentIds.length > 0) {
    pages.push(currentIds);
  }

  return pages.length > 0 ? pages : DEFAULT_PAGE_GROUPS;
}

// html2canvas 1.4.1 mide la línea base en el documento visible (no en el clon) con un
// <img> de 1x1 junto al texto de prueba. El preflight de Tailwind (img { display: block;
// height: auto }) saca esa imagen de la línea y el texto del PDF queda desplazado hacia abajo.
function enableHtml2CanvasFontMetricsFix(): () => void {
  const style = document.createElement("style");
  style.setAttribute("data-aviso-obra-font-metrics", "true");
  style.textContent = [
    'img[width="1"][height="1"] {',
    "display: inline-block !important;",
    "vertical-align: baseline !important;",
    "width: 1px !important;",
    "height: 1px !important;",
    "max-width: none !important;",
    "max-height: none !important;",
    "}",
  ].join("");
  document.head.appendChild(style);
  return () => {
    style.remove();
  };
}

async function waitForImagesAndFonts(root: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        })
    )
  );
}

const generatePdfFromHtml = async (
  elementRef: React.RefObject<HTMLElement | null>,
  filename: string,
  setIsGenerating: (v: boolean) => void
): Promise<void> => {
  if (!elementRef.current) return;
  setIsGenerating(true);

  try {
    const root = elementRef.current;
    await waitForImagesAndFonts(root);

    const pdf = new jsPDF("p", "mm", "a4");
    pdf.setProperties({ title: filename });

    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const marginMM = 8;

    const pages = Array.from(root.children) as HTMLElement[];
    const restoreFontMetrics = enableHtml2CanvasFontMetricsFix();

    try {
      for (let i = 0; i < pages.length; i++) {
        const pageEl = pages[i];

        const canvas = await html2canvas(pageEl, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        });

        const imgWmm = canvas.width / (PX_PER_MM * 2);
        const imgHmm = canvas.height / (PX_PER_MM * 2);

        if (i > 0) pdf.addPage();

        const availableW = pdfW - marginMM * 2;
        const availableH = pdfH - marginMM * 2;
        const scale = Math.min(availableW / imgWmm, availableH / imgHmm);

        const drawW = imgWmm * scale;
        const drawH = imgHmm * scale;
        const x = (pdfW - drawW) / 2;
        const y = marginMM;

        pdf.addImage(
          canvas.toDataURL("image/png", 1.0),
          "PNG",
          x,
          y,
          drawW,
          drawH,
          undefined,
          "FAST"
        );
      }

      pdf.save(filename);
    } finally {
      restoreFontMetrics();
    }
  } catch (err) {
    console.error("Error generando PDF:", err);
  } finally {
    setIsGenerating(false);
  }
};

/* ================= CONTENIDO ESTÁTICO ================= */

const LOGO_SRC = "/icons/LogoTexto.png";

const INSTITUTIONAL_LINES = [
  "San Martin 588",
  "C.A.B.A. – Buenos Aires",
  "C.P: 1004",
  "Tel: 0800-333-2786",
  "atencion.clientes@artmutualrural.org.ar",
] as const;

const PX_PER_MM = 96 / 25.4;
const A4_PX_H = Math.round(297 * PX_PER_MM);
const PAGE_VERTICAL_PADDING_PX = 48;
const HEADER_MARGIN_BOTTOM_PX = 10;
const FOOTER_TOP_SPACING_PX = 8;
const BODY_BLOCK_GAP_PX = 10;
const SAFETY_BUFFER_PX = 6;
const MAX_OTHER_ACT_CHARS_PER_BLOCK = 900;

const DEFAULT_PAGE_GROUPS: string[][] = [
  [
    "empleador",
    "ubicacion",
    "tipo-actividad",
    "desc-ing-civil",
    "desc-arq-montajes",
    "desc-ductos-redes-otras",
  ],
  ["tareas-actividades", "otras-actividades-0", "fechas-ejecucion"],
];

/* ================= TIPOS ================= */

type AvisoObraPdfGeneratorProps = {
  data?: Partial<AvisoObraRecord>;
};

type InstitutionalHeaderProps = {
  onLogoLoad?: () => void;
};

type FieldProps = {
  label: string;
  value: string | number | null | undefined;
  large?: boolean;
};

type CheckboxItemProps = {
  label: string;
  checked: boolean;
};

type SectionTitleProps = {
  title: string;
};

type PdfBlockDefinition = {
  id: string;
  keepWithNext?: boolean;
  node: React.ReactNode;
};

export default AvisosObraPdfGenerator;
