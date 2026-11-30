import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
// pdfkit es CommonJS; require evita depender de esModuleInterop
// eslint-disable-next-line @typescript-eslint/no-var-requires
const PDFDocument = require('pdfkit');

export type Formato = 'PDF' | 'CSV' | 'XLSX';

export const FORMATOS: Record<Formato, { ext: string; mime: string }> = {
  PDF: { ext: 'pdf', mime: 'application/pdf' },
  CSV: { ext: 'csv', mime: 'text/csv; charset=utf-8' },
  XLSX: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
};

/** Separador del CSV. Si Excel (configuracion regional es-BO) lo abre en una sola columna, cambiar a ';'. */
const SEPARADOR = ',';

const NOTA_PIE =
  'Analisis exclusivamente estadistico e historico sobre eventos oficiales en estado "Publicado". No constituye una prediccion de futuros terremotos.';

interface Tabla {
  hoja: string; // nombre de hoja XLSX (max 31 caracteres)
  titulo: string;
  columnas: string[];
  filas: any[][];
  grafico?: { etiqueta: string; valor: number }[];
}

@Injectable()
export class ExportacionService {
  async generar(formato: Formato, informe: any, resultados: any): Promise<Buffer> {
    switch (formato) {
      case 'CSV':
        return this.csv(informe, resultados);
      case 'XLSX':
        return this.xlsx(informe, resultados);
      default:
        return this.pdf(informe, resultados);
    }
  }

  // ------------------------------------------------------------------
  // Datos comunes
  // ------------------------------------------------------------------

  private parametros(i: any): [string, string][] {
    const min = i.magnitudMin;
    const max = i.magnitudMax;
    let magnitud = 'Sin restriccion';
    if (min != null && max != null) magnitud = `${min} - ${max}`;
    else if (min != null) magnitud = `>= ${min}`;
    else if (max != null) magnitud = `<= ${max}`;

    return [
      ['Informe', i.titulo],
      ['Tipo de informe', i.tipoInforme],
      ['Tipo de estadistica', i.tipoEstadistica],
      ['Periodo de analisis', `${i.periodoInicio} a ${i.periodoFin}`],
      ['Municipio', i.municipio ?? 'Todos'],
      ['Macrodistrito', i.macrodistrito ?? 'Todos'],
      ['Rango de magnitud', magnitud],
      ['Clasificacion por profundidad', i.clasificacionProfundidad ?? 'Todas'],
      ['Responsable', i.responsable],
      ['Fecha de generacion', i.fechaGeneracion],
    ];
  }

  private textos(i: any): [string, string][] {
    const t: [string, string][] = [];
    if (i.observaciones) t.push(['Observaciones', i.observaciones]);
    if (i.conclusionesTecnicas) t.push(['Conclusiones tecnicas', i.conclusionesTecnicas]);
    if (i.recomendaciones) t.push(['Recomendaciones', i.recomendaciones]);
    return t;
  }

  private tablas(r: any, incluirEventos: boolean): Tabla[] {
    const t: Tabla[] = [];

    if (r.resumen) {
      const s = r.resumen;
      t.push({
        hoja: 'Resumen',
        titulo: 'Resumen general',
        columnas: ['Indicador', 'Valor'],
        filas: [
          ['Total de eventos publicados', s.totalEventos],
          ['Magnitud maxima', s.magnitudMaxima],
          ['Magnitud minima', s.magnitudMinima],
          ['Magnitud promedio', s.magnitudPromedio],
          ['Intervalo promedio entre eventos (dias)', s.intervaloPromedioDias],
        ],
      });
    }

    if (r.profundidad) {
      t.push({
        hoja: 'Profundidad',
        titulo: 'Distribucion por profundidad focal',
        columnas: ['Clasificacion', 'Rango', 'Eventos'],
        filas: r.profundidad.map((p: any) => [p.clasificacion, p.rango, p.totalEventos]),
        grafico: r.profundidad.map((p: any) => ({ etiqueta: `${p.clasificacion} (${p.rango})`, valor: p.totalEventos })),
      });
    }

    if (r.frecuencia) {
      t.push({
        hoja: 'Frecuencia',
        titulo: 'Frecuencia de eventos por periodo',
        columnas: ['Periodo', 'Eventos', 'Magnitud promedio', 'Magnitud maxima'],
        filas: r.frecuencia.map((x: any) => [x.periodo, x.totalEventos, x.magnitudPromedio, x.magnitudMaxima]),
        grafico:
          r.frecuencia.length > 0 && r.frecuencia.length <= 24
            ? r.frecuencia.map((x: any) => ({ etiqueta: x.periodo, valor: x.totalEventos }))
            : undefined,
      });
    }

    if (r.macrodistritos) {
      t.push({
        hoja: 'Macrodistritos',
        titulo: 'Eventos por macrodistrito (ranking)',
        columnas: ['Ranking', 'Macrodistrito', 'Eventos', 'Magnitud promedio', 'Magnitud maxima'],
        filas: r.macrodistritos.ranking.map((x: any) => [
          x.ranking ?? '-',
          x.macrodistrito,
          x.totalEventos,
          x.magnitudPromedio,
          x.magnitudMaxima,
        ]),
        grafico: r.macrodistritos.ranking.map((x: any) => ({ etiqueta: x.macrodistrito, valor: x.totalEventos })),
      });
      t.push({
        hoja: 'Prof. por macrodistrito',
        titulo: 'Clasificacion por profundidad segun macrodistrito',
        columnas: ['Macrodistrito', 'Superficial', 'Intermedia', 'Profunda'],
        filas: r.macrodistritos.profundidadPorMacrodistrito.map((x: any) => [
          x.macrodistrito,
          x.Superficial,
          x.Intermedia,
          x.Profunda,
        ]),
      });
    }

    if (r.participacion) {
      const p = r.participacion;
      t.push({
        hoja: 'Participacion',
        titulo: 'Participacion ciudadana - reportes por estado',
        columnas: ['Estado', 'Reportes', 'Porcentaje (%)'],
        filas: [
          ...p.porEstado.map((x: any) => [x.estado, x.totalReportes, x.porcentaje]),
          ['TOTAL', p.totalReportes, ''],
          ['Eventos oficiales asociados a reportes', p.eventosOficialesAsociados, ''],
        ],
      });
      t.push({
        hoja: 'Reportes por macrodistrito',
        titulo: 'Participacion ciudadana - reportes por macrodistrito',
        columnas: ['Macrodistrito', 'Reportes'],
        filas: p.porMacrodistrito.map((x: any) => [x.macrodistrito, x.totalReportes]),
        grafico: p.porMacrodistrito.map((x: any) => ({ etiqueta: x.macrodistrito, valor: x.totalReportes })),
      });
      t.push({
        hoja: 'Reportes por MMI',
        titulo: 'Participacion ciudadana - reportes por intensidad MMI',
        columnas: ['Grado', 'Numero romano', 'Nombre', 'Reportes'],
        filas: p.porIntensidad.map((x: any) => [x.grado, x.numeroRomano, x.nombre, x.totalReportes]),
      });
    }

    if (incluirEventos && r.eventos) {
      t.push({
        hoja: 'Eventos',
        titulo: 'Registros de eventos sismicos',
        columnas: [
          'ID', 'Fecha/hora UTC', 'Hora local BOT', 'Magnitud', 'Tipo', 'Profundidad (km)',
          'Clasificacion', 'Latitud', 'Longitud', 'Macrodistrito', 'Ubicacion',
        ],
        filas: r.eventos.map((e: any) => [
          e.idSismo, e.fechaUtc, e.fechaBot, e.magnitud, e.tipoMagnitud, e.profundidadKm,
          e.clasificacion, e.latitud, e.longitud, e.macrodistrito, e.ubicacion,
        ]),
      });
    }
    return t;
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

  private csv(informe: any, r: any): Buffer {
    const fila = (cols: any[]) => cols.map((c) => this.celdaCsv(c)).join(SEPARADOR);
    const lineas: string[] = [];

    this.parametros(informe).forEach(([k, v]) => lineas.push(fila([k, v])));
    this.textos(informe).forEach(([k, v]) => lineas.push(fila([k, v])));
    lineas.push(fila(['Nota', NOTA_PIE]));

    for (const t of this.tablas(r, true)) {
      lineas.push('');
      lineas.push(fila([t.titulo]));
      lineas.push(fila(t.columnas));
      t.filas.forEach((f) => lineas.push(fila(f)));
    }
    // BOM UTF-8 para que Excel muestre bien las tildes
    return Buffer.concat([Buffer.from('\uFEFF', 'utf8'), Buffer.from(lineas.join('\r\n'), 'utf8')]);
  }

  // ------------------------------------------------------------------
  // XLSX
  // ------------------------------------------------------------------

  private async xlsx(informe: any, r: any): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = informe.responsable || 'SismoPaz';
    wb.created = new Date();

    const info = wb.addWorksheet('Informe');
    this.parametros(informe).forEach(([k, v]) => info.addRow([k, v]).getCell(1).font = { bold: true });
    this.textos(informe).forEach(([k, v]) => info.addRow([k, v]).getCell(1).font = { bold: true });
    info.addRow(['Nota', NOTA_PIE]).getCell(1).font = { bold: true };
    info.getColumn(1).width = 32;
    info.getColumn(2).width = 90;

    for (const t of this.tablas(r, true)) {
      const hoja = wb.addWorksheet(t.hoja.slice(0, 31));
      hoja.addRow([t.titulo]).font = { bold: true, size: 12 };
      hoja.addRow([]);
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

  private pdf(informe: any, r: any): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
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
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#000000').text(informe.titulo, x0, doc.y, { width: ancho });
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text('SismoPaz - Sistema de Informacion Sismica de La Paz', x0, doc.y, { width: ancho });
      doc.moveDown(0.8).fillColor('#000000');

      // Parametros
      this.parametros(informe).slice(1).forEach(([k, v]) => {
        doc.font('Helvetica-Bold').fontSize(9).text(`${k}: `, x0, doc.y, { continued: true });
        doc.font('Helvetica').text(this.fmt(v), { width: ancho });
      });

      // Tablas y graficos
      for (const t of this.tablas(r, false)) {
        this.tablaPdf(doc, t, x0, ancho);
        if (t.grafico) this.barrasPdf(doc, t.grafico, x0, ancho);
      }

      // Observaciones / conclusiones / recomendaciones
      for (const [titulo, texto] of this.textos(informe)) {
        if (doc.y > doc.page.height - 140) doc.addPage();
        doc.moveDown(0.8);
        doc.font('Helvetica-Bold').fontSize(12).text(titulo, x0, doc.y);
        doc.font('Helvetica').fontSize(10).text(texto, x0, doc.y + 2, { width: ancho });
      }

      doc.moveDown(1);
      if (doc.y > doc.page.height - 100) doc.addPage();
      doc.font('Helvetica-Oblique').fontSize(8).fillColor('#555555').text(NOTA_PIE, x0, doc.y, { width: ancho });

      // Numeracion de paginas
      const rango = doc.bufferedPageRange();
      for (let i = rango.start; i < rango.start + rango.count; i++) {
        doc.switchToPage(i);
        doc.page.margins.bottom = 0;
        doc.font('Helvetica').fontSize(8).fillColor('#666666').text(
          `SismoPaz - Pagina ${i + 1} de ${rango.count}`,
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

    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#000000').text(t.titulo, x0, doc.y);
    doc.moveDown(0.4);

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
}
