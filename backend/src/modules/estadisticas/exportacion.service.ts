import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
// pdfkit es CommonJS; require evita depender de esModuleInterop
// eslint-disable-next-line @typescript-eslint/no-var-requires
const PDFDocument = require('pdfkit');
import { Analisis, componerResumenEjecutivo, construirAnalisis } from './interpretacion.util';
import { SeccionId } from './secciones-informe';

export type Formato = 'PDF' | 'CSV' | 'XLSX';

export const FORMATOS: Record<Formato, { ext: string; mime: string }> = {
  PDF: { ext: 'pdf', mime: 'application/pdf' },
  CSV: { ext: 'csv', mime: 'text/csv; charset=utf-8' },
  XLSX: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
};

/** Separador del CSV. Si Excel (configuracion regional es-BO) lo abre en una sola columna, cambiar a ';'. */
const SEPARADOR = ',';

const NOTA_PIE =
  'Análisis exclusivamente estadístico e histórico sobre eventos oficiales en estado "Publicado". No constituye una predicción de futuros terremotos.';

const COLOR_ACENTO = '#f97316';

interface Tabla {
  /** Sección del informe a la que pertenece ('eventos' = registros crudos, solo CSV/XLSX). */
  id: SeccionId | 'eventos';
  hoja: string; // nombre de hoja XLSX (max 31 caracteres)
  titulo: string;
  columnas: string[];
  filas: any[][];
  grafico?: { etiqueta: string; valor: number }[];
  apilado?: {
    claves: string[];
    colores: string[];
    filas: { etiqueta: string; valores: number[] }[];
  };
}

@Injectable()
export class ExportacionService {
  /**
   * @param secciones ids de las secciones a incluir; si es undefined se incluyen todas.
   */
  async generar(formato: Formato, informe: any, resultados: any, secciones?: string[]): Promise<Buffer> {
    switch (formato) {
      case 'CSV':
        return this.csv(informe, resultados, secciones);
      case 'XLSX':
        return this.xlsx(informe, resultados, secciones);
      default:
        return this.pdf(informe, resultados, secciones);
    }
  }

  // ------------------------------------------------------------------
  // Datos comunes
  // ------------------------------------------------------------------

  private parametros(i: any): [string, string][] {
    const min = i.magnitudMin;
    const max = i.magnitudMax;
    let magnitud = 'Sin restricción';
    if (min != null && max != null) magnitud = `${min} - ${max}`;
    else if (min != null) magnitud = `>= ${min}`;
    else if (max != null) magnitud = `<= ${max}`;

    return [
      ['Informe', i.titulo],
      ['Tipo de informe', i.tipoInforme],
      ['Tipo de estadística', i.tipoEstadistica],
      ['Período de análisis', `${i.periodoInicio} a ${i.periodoFin}`],
      ['Municipio', i.municipio ?? 'Todos'],
      ['Macrodistrito', i.macrodistrito ?? 'Todos'],
      ['Rango de magnitud', magnitud],
      ['Clasificación por profundidad', i.clasificacionProfundidad ?? 'Todas'],
      ['Responsable', i.responsable],
      ['Fecha de generación', i.fechaGeneracion],
    ];
  }

  private textos(i: any): [string, string][] {
    const t: [string, string][] = [];
    if (i.observaciones) t.push(['Observaciones', i.observaciones]);
    if (i.conclusionesTecnicas) t.push(['Conclusiones técnicas', i.conclusionesTecnicas]);
    if (i.recomendaciones) t.push(['Recomendaciones', i.recomendaciones]);
    return t;
  }

  private tablas(r: any, incluirEventos: boolean, secciones?: string[]): Tabla[] {
    const t: Tabla[] = [];

    if (r.resumen) {
      const s = r.resumen;
      t.push({
        id: 'resumen',
        hoja: 'Resumen',
        titulo: 'Indicadores generales',
        columnas: ['Indicador', 'Valor'],
        filas: [
          ['Total de eventos publicados', s.totalEventos],
          ['Magnitud máxima', s.magnitudMaxima],
          ['Magnitud mínima', s.magnitudMinima],
          ['Magnitud promedio', s.magnitudPromedio],
          ['Intervalo promedio entre eventos (días)', s.intervaloPromedioDias],
        ],
      });
    }

    if (r.profundidad) {
      t.push({
        id: 'profundidad',
        hoja: 'Profundidad',
        titulo: 'Distribución por profundidad focal',
        columnas: ['Clasificación', 'Rango', 'Eventos'],
        filas: r.profundidad.map((p: any) => [p.clasificacion, p.rango, p.totalEventos]),
        grafico: r.profundidad.map((p: any) => ({ etiqueta: `${p.clasificacion} (${p.rango})`, valor: p.totalEventos })),
      });
    }

    if (r.frecuencia) {
      t.push({
        id: 'frecuencia',
        hoja: 'Frecuencia',
        titulo: 'Frecuencia de eventos por período',
        columnas: ['Período', 'Eventos', 'Magnitud promedio', 'Magnitud máxima'],
        filas: r.frecuencia.map((x: any) => [x.periodo, x.totalEventos, x.magnitudPromedio, x.magnitudMaxima]),
        grafico:
          r.frecuencia.length > 0 && r.frecuencia.length <= 24
            ? r.frecuencia.map((x: any) => ({ etiqueta: x.periodo, valor: x.totalEventos }))
            : undefined,
      });
    }

    if (r.macrodistritos) {
      t.push({
        id: 'macro_ranking',
        hoja: 'Macrodistritos',
        titulo: 'Eventos por macrodistrito (ranking)',
        columnas: ['Ranking', 'Macrodistrito', 'Eventos', 'Magnitud promedio', 'Magnitud máxima'],
        filas: r.macrodistritos.ranking.map((x: any) => [
          x.ranking ?? '-',
          x.macrodistrito,
          x.totalEventos,
          x.magnitudPromedio,
          x.magnitudMaxima,
        ]),
        grafico: r.macrodistritos.ranking.map((x: any) => ({ etiqueta: x.macrodistrito, valor: x.totalEventos })),
      });
      const profMacro: any[] = r.macrodistritos.profundidadPorMacrodistrito;
      const hayProfMacro = profMacro.some((x) => x.Superficial + x.Intermedia + x.Profunda > 0);
      t.push({
        id: 'macro_profundidad',
        hoja: 'Prof. por macrodistrito',
        titulo: 'Profundidad focal por macrodistrito',
        columnas: ['Macrodistrito', 'Superficial', 'Intermedia', 'Profunda'],
        filas: profMacro.map((x: any) => [x.macrodistrito, x.Superficial, x.Intermedia, x.Profunda]),
        apilado: hayProfMacro
          ? {
              claves: ['Superficial', 'Intermedia', 'Profunda'],
              colores: ['#f97316', '#eab308', '#3b82f6'],
              filas: profMacro.map((x: any) => ({
                etiqueta: x.macrodistrito,
                valores: [x.Superficial, x.Intermedia, x.Profunda],
              })),
            }
          : undefined,
      });
    }

    if (r.participacion) {
      const p = r.participacion;
      t.push({
        id: 'part_estado',
        hoja: 'Participacion',
        titulo: 'Participación ciudadana: reportes por estado',
        columnas: ['Estado', 'Reportes', 'Porcentaje (%)'],
        filas: [
          ...p.porEstado.map((x: any) => [x.estado, x.totalReportes, x.porcentaje]),
          ['TOTAL', p.totalReportes, ''],
          ['Eventos oficiales asociados a reportes', p.eventosOficialesAsociados, ''],
        ],
        grafico: p.totalReportes > 0 ? p.porEstado.map((x: any) => ({ etiqueta: x.estado, valor: x.totalReportes })) : undefined,
      });
      t.push({
        id: 'part_macro',
        hoja: 'Reportes por macrodistrito',
        titulo: 'Participación ciudadana: reportes por macrodistrito',
        columnas: ['Macrodistrito', 'Reportes'],
        filas: p.porMacrodistrito.map((x: any) => [x.macrodistrito, x.totalReportes]),
        grafico: p.porMacrodistrito.map((x: any) => ({ etiqueta: x.macrodistrito, valor: x.totalReportes })),
      });
      t.push({
        id: 'part_mmi',
        hoja: 'Reportes por MMI',
        titulo: 'Participación ciudadana: reportes por intensidad MMI',
        columnas: ['Grado', 'Número romano', 'Nombre', 'Reportes'],
        filas: p.porIntensidad.map((x: any) => [x.grado, x.numeroRomano, x.nombre, x.totalReportes]),
        grafico: p.porIntensidad.length
          ? p.porIntensidad.map((x: any) => ({ etiqueta: `${x.numeroRomano}${x.nombre ? ` - ${x.nombre}` : ''}`, valor: x.totalReportes }))
          : undefined,
      });
    }

    if (incluirEventos && r.eventos) {
      t.push({
        id: 'eventos',
        hoja: 'Eventos',
        titulo: 'Registros de eventos sísmicos',
        columnas: [
          'ID', 'Fecha/hora UTC', 'Hora local BOT', 'Magnitud', 'Tipo', 'Profundidad (km)',
          'Clasificación', 'Latitud', 'Longitud', 'Macrodistrito', 'Ubicación',
        ],
        filas: r.eventos.map((e: any) => [
          e.idSismo, e.fechaUtc, e.fechaBot, e.magnitud, e.tipoMagnitud, e.profundidadKm,
          e.clasificacion, e.latitud, e.longitud, e.macrodistrito, e.ubicacion,
        ]),
      });
    }
    // Solo las secciones elegidas (los registros crudos no son una sección: siempre van en CSV/XLSX)
    return secciones ? t.filter((x) => x.id === 'eventos' || secciones.includes(x.id)) : t;
  }

  // ------------------------------------------------------------------
  // CSV
  // ------------------------------------------------------------------

  private celdaCsv(v: any): string {
    if (v === null || v === undefined) return '';
    let s = String(v);
    // Evita inyeccion de formulas al abrir en Excel (solo textos)
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",;\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  private csv(informe: any, r: any, secciones?: string[]): Buffer {
    const fila = (cols: any[]) => cols.map((c) => this.celdaCsv(c)).join(SEPARADOR);
    const lineas: string[] = [];
    const analisis = construirAnalisis(informe, r);

    this.parametros(informe).forEach(([k, v]) => lineas.push(fila([k, v])));
    lineas.push(fila(['Resumen ejecutivo', componerResumenEjecutivo(analisis, secciones)]));
    this.textos(informe).forEach(([k, v]) => lineas.push(fila([k, v])));
    lineas.push(fila(['Nota', NOTA_PIE]));

    for (const t of this.tablas(r, true, secciones)) {
      lineas.push('');
      lineas.push(fila([t.titulo]));
      const interpretacion = analisis.secciones[t.id as SeccionId];
      if (interpretacion) lineas.push(fila(['Interpretación', interpretacion]));
      lineas.push(fila(t.columnas));
      t.filas.forEach((f) => lineas.push(fila(f)));
    }
    // BOM UTF-8 para que Excel muestre bien las tildes
    return Buffer.concat([Buffer.from('\uFEFF', 'utf8'), Buffer.from(lineas.join('\r\n'), 'utf8')]);
  }

  // ------------------------------------------------------------------
  // XLSX
  // ------------------------------------------------------------------

  private async xlsx(informe: any, r: any, secciones?: string[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = informe.responsable || 'SismoPaz';
    wb.created = new Date();
    const analisis = construirAnalisis(informe, r);

    const info = wb.addWorksheet('Informe');
    this.parametros(informe).forEach(([k, v]) => info.addRow([k, v]).getCell(1).font = { bold: true });
    info.addRow(['Resumen ejecutivo', componerResumenEjecutivo(analisis, secciones)]).getCell(1).font = { bold: true };
    this.textos(informe).forEach(([k, v]) => info.addRow([k, v]).getCell(1).font = { bold: true });
    info.addRow(['Nota', NOTA_PIE]).getCell(1).font = { bold: true };
    info.getColumn(1).width = 32;
    info.getColumn(2).width = 90;

    for (const t of this.tablas(r, true, secciones)) {
      const hoja = wb.addWorksheet(t.hoja.slice(0, 31));
      hoja.addRow([t.titulo]).font = { bold: true, size: 12 };
      const interpretacion = analisis.secciones[t.id as SeccionId];
      if (interpretacion) hoja.addRow([`Interpretación: ${interpretacion}`]).font = { italic: true, color: { argb: 'FF52525B' } };
      else hoja.addRow([]);
      const cab = hoja.addRow(t.columnas);
      cab.font = { bold: true };
      t.filas.forEach((f) => hoja.addRow(f));

      t.columnas.forEach((c, idx) => {
        const maxDatos = t.filas.reduce((m, f) => Math.max(m, String(f[idx] ?? '').length), c.length);
        hoja.getColumn(idx + 1).width = Math.min(50, maxDatos + 2);
      });
    }

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf as any);
  }

  // ------------------------------------------------------------------
  // PDF
  // ------------------------------------------------------------------

  private fmt(v: any): string {
    return v === null || v === undefined || v === '' ? '-' : String(v);
  }

  /** Salta de página si no queda espacio para `alto` puntos. */
  private espacio(doc: any, alto: number): void {
    if (doc.y + alto > doc.page.height - doc.page.margins.bottom) doc.addPage();
  }

  /** Título de sección con barra de acento a la izquierda. */
  private tituloPdf(doc: any, texto: string, x0: number, ancho: number): void {
    this.espacio(doc, 70);
    doc.moveDown(1);
    const y = doc.y;
    doc.save().rect(x0, y, 3, 14).fill(COLOR_ACENTO).restore();
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#000000').text(texto, x0 + 9, y + 1, { width: ancho - 9 });
    doc.x = x0;
    doc.moveDown(0.4);
  }

  private parrafoPdf(doc: any, texto: string, x0: number, ancho: number, estilo: 'normal' | 'nota' = 'normal'): void {
    const fuente = estilo === 'nota' ? 'Helvetica-Oblique' : 'Helvetica';
    const tam = estilo === 'nota' ? 9 : 10;
    doc.font(fuente).fontSize(tam);
    const alto = doc.heightOfString(texto, { width: ancho });
    this.espacio(doc, alto + 4);
    doc.fillColor(estilo === 'nota' ? '#3f3f46' : '#000000').text(texto, x0, doc.y, { width: ancho, align: 'left' });
    doc.fillColor('#000000');
    doc.x = x0;
  }

  private pdf(informe: any, r: any, secciones?: string[]): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const analisis: Analisis = construirAnalisis(informe, r);
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        bufferPages: true,
        info: { Title: informe.titulo, Author: informe.responsable || 'SismoPaz' },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const x0 = doc.page.margins.left;
      const ancho = doc.page.width - doc.page.margins.left - doc.page.margins.right;

      // Encabezado
      doc.save().rect(0, 0, doc.page.width, 8).fill(COLOR_ACENTO).restore();
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#000000').text(informe.titulo, x0, doc.y, { width: ancho });
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text('SismoPaz - Sistema de Información Sísmica de La Paz', x0, doc.y, { width: ancho });
      doc.moveDown(0.8).fillColor('#000000');

      // Parámetros
      this.parametros(informe).slice(1).forEach(([k, v]) => {
        doc.font('Helvetica-Bold').fontSize(9).text(`${k}: `, x0, doc.y, { continued: true });
        doc.font('Helvetica').text(this.fmt(v), { width: ancho });
      });

      // Resumen ejecutivo
      this.tituloPdf(doc, 'Resumen ejecutivo', x0, ancho);
      this.parrafoPdf(doc, componerResumenEjecutivo(analisis, secciones), x0, ancho);

      // Secciones elegidas: tabla + gráfico + interpretación
      for (const t of this.tablas(r, false, secciones)) {
        this.tablaPdf(doc, t, x0, ancho);
        if (t.grafico) this.barrasPdf(doc, t.grafico, x0, ancho);
        if (t.apilado) this.apiladoPdf(doc, t.apilado, x0, ancho);
        const interpretacion = analisis.secciones[t.id as SeccionId];
        if (interpretacion) {
          doc.moveDown(0.6);
          this.parrafoPdf(doc, `Interpretación: ${interpretacion}`, x0, ancho, 'nota');
        }
      }

      // Observaciones / conclusiones / recomendaciones (las redacta el Sismólogo)
      for (const [titulo, texto] of this.textos(informe)) {
        this.tituloPdf(doc, titulo, x0, ancho);
        this.parrafoPdf(doc, texto, x0, ancho);
      }

      doc.moveDown(1);
      this.espacio(doc, 40);
      doc.font('Helvetica-Oblique').fontSize(8).fillColor('#555555').text(NOTA_PIE, x0, doc.y, { width: ancho });

      // Numeración de páginas
      const rango = doc.bufferedPageRange();
      for (let i = rango.start; i < rango.start + rango.count; i++) {
        doc.switchToPage(i);
        doc.page.margins.bottom = 0;
        doc.font('Helvetica').fontSize(8).fillColor('#666666').text(
          `SismoPaz - Página ${i + 1} de ${rango.count}`,
          x0,
          doc.page.height - 35,
          { width: ancho, align: 'center', lineBreak: false },
        );
      }
      doc.end();
    });
  }

  private tablaPdf(doc: any, t: Tabla, x0: number, ancho: number): void {
    const alto = 18;
    const w = ancho / t.columnas.length;

    this.tituloPdf(doc, t.titulo, x0, ancho);

    const dibujarFila = (cols: any[], cabecera: boolean) => {
      if (doc.y + alto > doc.page.height - doc.page.margins.bottom) doc.addPage();
      const y = doc.y;
      if (cabecera) {
        doc.save().rect(x0, y, ancho, alto).fill('#e8eef5').restore();
      }
      doc.fillColor('#000000').font(cabecera ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
      cols.forEach((c, i) => {
        doc.text(this.fmt(c), x0 + i * w + 4, y + 5, { width: w - 8, lineBreak: false, ellipsis: true });
      });
      doc.save().moveTo(x0, y + alto).lineTo(x0 + ancho, y + alto).lineWidth(0.5).strokeColor('#cccccc').stroke().restore();
      doc.x = x0;
      doc.y = y + alto;
    };

    dibujarFila(t.columnas, true);
    t.filas.forEach((f) => dibujarFila(f, false));
  }

  private barrasPdf(doc: any, datos: { etiqueta: string; valor: number }[], x0: number, ancho: number): void {
    if (!datos.length) return;
    const altoFila = 16;
    const anchoEtiqueta = 140;
    const barraMax = ancho - anchoEtiqueta - 50;
    const max = Math.max(...datos.map((d) => d.valor), 1);

    if (doc.y + datos.length * altoFila + 10 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    doc.moveDown(0.6);

    datos.forEach((d) => {
      const y = doc.y;
      const largo = Math.max(1, (d.valor / max) * barraMax);
      doc.fillColor('#000000').font('Helvetica').fontSize(8)
        .text(d.etiqueta, x0, y + 4, { width: anchoEtiqueta - 6, lineBreak: false, ellipsis: true });
      doc.save().rect(x0 + anchoEtiqueta, y + 2, largo, altoFila - 5).fill('#2f6fb0').restore();
      doc.fillColor('#000000').fontSize(8)
        .text(String(d.valor), x0 + anchoEtiqueta + largo + 4, y + 4, { lineBreak: false });
      doc.x = x0;
      doc.y = y + altoFila;
    });
  }

  /** Barras apiladas (profundidad focal por macrodistrito). */
  private apiladoPdf(
    doc: any,
    a: { claves: string[]; colores: string[]; filas: { etiqueta: string; valores: number[] }[] },
    x0: number,
    ancho: number,
  ): void {
    if (!a.filas.length) return;
    const altoFila = 16;
    const anchoEtiqueta = 140;
    const barraMax = ancho - anchoEtiqueta - 50;
    const totales = a.filas.map((f) => f.valores.reduce((s, v) => s + v, 0));
    const max = Math.max(...totales, 1);

    // Leyenda + todas las filas juntas en la misma página si caben
    if (doc.y + (a.filas.length + 2) * altoFila + 10 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    doc.moveDown(0.6);

    let lx = x0 + anchoEtiqueta;
    const ly = doc.y;
    a.claves.forEach((c, i) => {
      doc.save().rect(lx, ly + 2, 8, 8).fill(a.colores[i]).restore();
      doc.fillColor('#000000').font('Helvetica').fontSize(8).text(c, lx + 12, ly + 2, { lineBreak: false });
      lx += 12 + doc.widthOfString(c) + 14;
    });
    doc.x = x0;
    doc.y = ly + altoFila;

    a.filas.forEach((f, idx) => {
      const y = doc.y;
      doc.fillColor('#000000').font('Helvetica').fontSize(8)
        .text(f.etiqueta, x0, y + 4, { width: anchoEtiqueta - 6, lineBreak: false, ellipsis: true });
      let bx = x0 + anchoEtiqueta;
      f.valores.forEach((v, i) => {
        if (v <= 0) return;
        const largo = (v / max) * barraMax;
        doc.save().rect(bx, y + 2, largo, altoFila - 5).fill(a.colores[i]).restore();
        bx += largo;
      });
      doc.fillColor('#000000').fontSize(8).text(String(totales[idx]), bx + 4, y + 4, { lineBreak: false });
      doc.x = x0;
      doc.y = y + altoFila;
    });
  }
}
