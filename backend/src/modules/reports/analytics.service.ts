import { ForbiddenException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../../common/prisma/prisma.service';
import { reportPeriod, weightEvolution } from './analytics.helpers';
import { AnalyticsQueryDto, type ReportType } from './dto/analytics-query.dto';

type Cell = string | number | null;
export interface AnalyticsReport {
  type: ReportType;
  title: string;
  from: string;
  to: string;
  generatedAt: string;
  metrics: { label: string; value: number; unit?: string }[];
  columns: { key: string; label: string }[];
  rows: Record<string, Cell>[];
  series: { label: string; value: number }[];
  notes: string[];
}

const titles: Record<ReportType, string> = {
  reproduction: 'Reproducción', production: 'Producción registrada', evolution: 'Evolución de peso',
  mortality: 'Mortalidad', vaccines: 'Vacunas', finance: 'Finanzas de la granja', ranking: 'Ranking por peso del rodeo', weighting: 'Reporte de pesajes',
};
const day = (date: Date) => date.toISOString().slice(0, 10);
const round = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(userId: string, query: AnalyticsQueryDto): Promise<AnalyticsReport> {
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true, userId: true } });
    if (!actor || !['OWNER', 'PARTNER'].includes(actor.role) || actor.status !== 'ACTIVE') throw new ForbiddenException('Solo el administrador o socio puede consultar los análisis de su granja');
    if (actor.role === 'PARTNER') userId = actor.userId ?? userId;
    const period = reportPeriod(query.from, query.to);
    const report: AnalyticsReport = { type: query.type, title: titles[query.type], from: period.from, to: period.to, generatedAt: new Date().toISOString(), metrics: [], columns: [], rows: [], series: [], notes: [] };
    const columns = (items: [string, string][]) => { report.columns = items.map(([key, label]) => ({ key, label })); };
    const complete = { userId, status: 'COMPLETED' as const, Activity: { status: 'COMPLETED' as const } };

    if (query.type === 'reproduction' || query.type === 'production') {
      const [services, checks, calvings, losses] = await Promise.all([
        this.prisma.breeding.findMany({ where: { ...complete, date: period.dates }, include: { Mother: { select: { tag: true } }, Father: { select: { tag: true } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] }),
        this.prisma.pregnancyCheck.findMany({ where: { userId, date: period.dates, Activity: { status: 'COMPLETED' } }, include: { Breeding: { select: { Mother: { select: { tag: true } } } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] }),
        this.prisma.calving.findMany({ where: { ...complete, date: period.dates }, include: { Animals: { select: { id: true } }, Breeding: { select: { Mother: { select: { tag: true } } } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] }),
        this.prisma.pregnancyLoss.findMany({ where: { ...complete, date: period.dates }, include: { Breeding: { select: { Mother: { select: { tag: true } } } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] }),
      ]);
      const births = calvings.reduce((sum, item) => sum + item.Animals.length, 0);
      const positive = checks.filter((check) => check.diagnosis === 'PREGNANT').length;
      report.metrics = [{ label: 'Servicios registrados', value: services.length }, { label: 'Partos', value: calvings.length }, { label: 'Terneros registrados', value: births }, { label: 'Pérdidas de preñez', value: losses.length }];
      if (query.type === 'reproduction') {
        report.metrics.push({ label: 'Diagnósticos positivos', value: positive }, { label: 'Diagnósticos positivos / controles', value: checks.length ? round(positive / checks.length * 100) : 0, unit: '%' });
        columns([['date', 'Fecha'], ['event', 'Evento'], ['mother', 'Madre'], ['detail', 'Detalle']]);
        report.rows = [
          ...services.map((item) => ({ date: day(item.date), event: 'Inseminación artificial', mother: item.Mother.tag, detail: item.Father ? `Padre: ${item.Father.tag}` : 'Sin padre registrado' })),
          ...checks.map((item) => ({ date: day(item.date), event: 'Control de preñez', mother: item.Breeding.Mother.tag, detail: `${item.method === 'RECTAL' ? 'Tacto rectal' : 'Ecografía'}: ${item.diagnosis === 'PREGNANT' ? 'Preñada' : 'Vacía'}` })),
          ...calvings.map((item) => ({ date: day(item.date), event: 'Parto', mother: item.Breeding.Mother.tag, detail: `${item.Animals.length} ternero(s) registrado(s)` })),
          ...losses.map((item) => ({ date: day(item.date), event: 'Pérdida de preñez', mother: item.Breeding.Mother.tag, detail: item.probableCause ?? item.observation ?? 'Sin causa registrada' })),
        ].sort((a, b) => b.date.localeCompare(a.date));
        report.series = [{ label: 'Servicios', value: services.length }, { label: 'Controles', value: checks.length }, { label: 'Partos', value: calvings.length }, { label: 'Pérdidas', value: losses.length }];
        report.notes.push('Cada evento se filtra por su propia fecha. Los controles repetidos cuentan como controles, no como animales distintos. El porcentaje no es una tasa de concepción.');
      } else {
        columns([['date', 'Fecha del parto'], ['mother', 'Madre'], ['calves', 'Terneros registrados']]);
        report.rows = calvings.map((item) => ({ date: day(item.date), mother: item.Breeding.Mother.tag, calves: item.Animals.length }));
        report.series = calvings.map((item) => ({ label: `${day(item.date)} · ${item.Breeding.Mother.tag}`, value: item.Animals.length }));
        report.notes.push('Producción disponible: partos y terneros vinculados a esos partos. La base no registra leche, rendimiento de carne ni volúmenes comerciales; no es posible calcular esa producción.', 'Los terneros eliminados del sistema no pueden reconstruirse a partir del esquema actual.');
      }
    } else if (query.type === 'evolution' || query.type === 'ranking' || query.type === 'weighting') {
      const samples = await this.prisma.weightingDetail.findMany({
        where: {
          Animal: { userId, ...(query.type === 'ranking' ? { status: 'ACTIVE' as const } : {}) },
          Weighting: complete,
          OR: [{ date: period.dates }, { date: null, Weighting: { date: period.dates } }],
        },
        select: { id: true, animalId: true, weight: true, date: true, Animal: { select: { tag: true, name: true } }, Weighting: { select: { date: true } } },
        orderBy: { id: 'asc' },
      });
      const evolution = weightEvolution(samples);
      const gains = evolution.filter((item) => item.gain !== null);
      if (query.type === 'weighting') {
        const byAnimal = new Map<string, { tag: string; name: string; lastWeight: number; lastDate: string; lastId: string }>();
        for (const sample of samples) {
          const sampleDate = day(sample.date ?? sample.Weighting.date);
          const current = byAnimal.get(sample.animalId);
          // Último pesaje del animal en el período (fecha más reciente; si empata, el id más alto).
          if (
            !current ||
            sampleDate > current.lastDate ||
            (sampleDate === current.lastDate && sample.id > current.lastId)
          ) {
            byAnimal.set(sample.animalId, {
              tag: sample.Animal.tag,
              name: sample.Animal.name ?? '',
              lastWeight: sample.weight,
              lastDate: sampleDate,
              lastId: sample.id,
            });
          }
        }
        const animals = [...byAnimal.values()];
        const totalWeight = animals.reduce((sum, item) => sum + item.lastWeight, 0);
        report.metrics = [
          { label: 'Pesajes registrados', value: samples.length },
          { label: 'Animales pesados', value: byAnimal.size },
          { label: 'Peso total', value: round(totalWeight), unit: 'kg' },
          { label: 'Peso máximo', value: animals.length ? Math.max(...animals.map((item) => item.lastWeight)) : 0, unit: 'kg' },
        ];
        columns([['date', 'Fecha'], ['tag', 'Caravana'], ['name', 'Nombre'], ['weight', 'Peso (kg)']]);
        report.rows = samples.map((sample) => ({ date: day(sample.date ?? sample.Weighting.date), tag: sample.Animal.tag, name: sample.Animal.name, weight: sample.weight }));
        report.series = animals
          .sort((a, b) => b.lastWeight - a.lastWeight || a.tag.localeCompare(b.tag))
          .map((item) => ({
            label: item.name ? `${item.tag} · ${item.name}` : item.tag,
            value: item.lastWeight,
          }));
        report.notes.push('Se muestran las mediciones de peso registradas dentro del período. La gráfica usa el último peso registrado de cada animal; el peso total suma esos últimos pesos.');
      } else {
      report.metrics = [{ label: 'Animales con pesaje', value: evolution.length }, { label: 'Mediciones', value: samples.length }, { label: 'Peso promedio más reciente', value: evolution.length ? round(evolution.reduce((sum, item) => sum + item.lastWeight, 0) / evolution.length) : 0, unit: 'kg' }];
      if (query.type === 'ranking') {
        columns([['position', 'Posición'], ['tag', 'Caravana'], ['name', 'Nombre'], ['lastWeight', 'Último peso (kg)'], ['lastDate', 'Fecha del pesaje']]);
        report.rows = evolution.sort((a, b) => b.lastWeight - a.lastWeight || a.tag.localeCompare(b.tag)).map((item, index) => ({ position: index + 1, tag: item.tag, name: item.name, lastWeight: item.lastWeight, lastDate: item.lastDate }));
        report.series = report.rows.slice(0, 10).map((item) => ({ label: String(item.tag), value: Number(item.lastWeight) }));
        report.notes.push('Ranking de animales actualmente activos por su último peso registrado dentro del período. No representa mérito genético ni productividad integral; animales sin pesaje quedan excluidos.');
      } else {
        report.metrics.push({ label: 'Animales con comparación entre días', value: gains.length });
        columns([['tag', 'Caravana'], ['name', 'Nombre'], ['firstDate', 'Primer pesaje'], ['lastDate', 'Último pesaje'], ['firstWeight', 'Peso inicial (kg)'], ['lastWeight', 'Peso final (kg)'], ['gain', 'Variación (kg)'], ['dailyGain', 'Variación diaria (kg/día)']]);
        report.rows = evolution.map(({ animalId: _animalId, ...row }) => row);
        const months = new Map<string, { sum: number; count: number }>();
        for (const item of samples) {
          const month = day(item.date ?? item.Weighting.date).slice(0, 7);
          const current = months.get(month) ?? { sum: 0, count: 0 };
          current.sum += item.weight; current.count++;
          months.set(month, current);
        }
        report.series = [...months].sort(([a], [b]) => a.localeCompare(b)).map(([label, item]) => ({ label, value: round(item.sum / item.count) }));
        report.notes.push('La variación compara el primer y último pesaje de cada animal en días distintos. Sin dos días de medición, se muestra “Sin datos”. El gráfico muestra el promedio mensual de las mediciones, no la ganancia de un grupo fijo.');
      }
      }
    } else if (query.type === 'mortality') {
      const deaths = await this.prisma.death.findMany({ where: { Animal: { userId }, date: period.dates }, include: { Animal: { select: { tag: true, name: true } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] });
      const causes = new Map<string, number>();
      for (const item of deaths) causes.set(item.cause, (causes.get(item.cause) ?? 0) + 1);
      report.metrics = [{ label: 'Muertes registradas', value: deaths.length }, { label: 'Causas diferentes', value: causes.size }];
      columns([['date', 'Fecha'], ['tag', 'Caravana'], ['name', 'Nombre'], ['cause', 'Causa'], ['observations', 'Observaciones']]);
      report.rows = deaths.map((item) => ({ date: day(item.date), tag: item.Animal.tag, name: item.Animal.name, cause: item.cause, observations: item.observations }));
      report.series = [...causes].map(([label, value]) => ({ label, value }));
      report.notes.push('Se cuentan registros de Death. No se calcula una tasa de mortalidad porque no existe un historial completo de población y entradas/salidas para reconstruir el rodeo expuesto en cada período.');
    } else if (query.type === 'vaccines') {
      const vaccinations = await this.prisma.vaccination.findMany({ where: { ...complete, date: period.dates }, include: { Animal: { select: { tag: true } }, VaccinationDetail: { include: { Vaccine: { select: { id: true, name: true, lot: true } } } } }, orderBy: [{ date: 'desc' }, { id: 'asc' }] });
      const vaccineCounts = new Map<string, number>();
      columns([['date', 'Fecha'], ['tag', 'Caravana'], ['vaccine', 'Vacuna'], ['lot', 'Lote'], ['dose', 'Dosis aplicada']]);
      report.rows = vaccinations.flatMap((item) => item.VaccinationDetail.map((detail) => {
        vaccineCounts.set(detail.Vaccine.name, (vaccineCounts.get(detail.Vaccine.name) ?? 0) + 1);
        return { date: day(item.date), tag: item.Animal.tag, vaccine: detail.Vaccine.name, lot: detail.Vaccine.lot, dose: detail.doseAmount };
      }));
      report.metrics = [{ label: 'Aplicaciones de vacunas', value: report.rows.length }, { label: 'Animales vacunados', value: new Set(vaccinations.map((item) => item.animalId)).size }, { label: 'Vacunas diferentes', value: vaccineCounts.size }];
      report.series = [...vaccineCounts].map(([label, value]) => ({ label, value }));
      report.notes.push('Solo aplicaciones completadas dentro del período. Las dosis conservan la unidad registrada por cada vacuna y no se suman entre productos. No se infiere una cobertura sanitaria completa.');
    } else {
      const transactions = await this.prisma.transaction.findMany({ where: { ownerId: userId, date: period.dates }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
      const currencies = [...new Set(transactions.map((item) => item.currency.toUpperCase()))].sort();
      report.metrics = [{ label: 'Movimientos registrados', value: transactions.length }];
      for (const currency of currencies) {
        const items = transactions.filter((item) => item.currency.toUpperCase() === currency);
        const income = round(items.filter((item) => item.type === 'INGRESO').reduce((sum, item) => sum + Number(item.amount), 0));
        const expense = round(items.filter((item) => item.type === 'GASTO').reduce((sum, item) => sum + Number(item.amount), 0));
        report.metrics.push({ label: 'Ingresos', value: income, unit: currency }, { label: 'Gastos', value: expense, unit: currency }, { label: 'Balance', value: round(income - expense), unit: currency });
      }
      columns([['date', 'Fecha'], ['type', 'Tipo'], ['category', 'Categoría'], ['amount', 'Importe'], ['currency', 'Moneda'], ['description', 'Descripción']]);
      report.rows = transactions.map((item) => ({ date: day(item.date), type: item.type === 'INGRESO' ? 'Ingreso' : 'Gasto', category: item.category, amount: Number(item.amount), currency: item.currency.toUpperCase(), description: item.description }));
      report.series = [{ label: 'Ingresos registrados', value: transactions.filter((item) => item.type === 'INGRESO').length }, { label: 'Gastos registrados', value: transactions.filter((item) => item.type === 'GASTO').length }];
      report.notes.push('Se utilizan exclusivamente los movimientos de Transaction de la granja y del período seleccionado. Los pagos de suscripción de la plataforma no se incluyen.', 'Ingresos, gastos y balance se calculan por moneda. No se suman monedas diferentes ni se aplican conversiones.');
    }
    return report;
  }

  async export(userId: string, query: AnalyticsQueryDto) {
    const report = await this.generate(userId, query);
    const workbook = new ExcelJS.Workbook();
    const summary = workbook.addWorksheet('Resumen');
    summary.addRows([[report.title], ['Desde', report.from], ['Hasta', report.to], ['Generado', report.generatedAt], [], ['Indicador', 'Valor', 'Unidad'], ...report.metrics.map((item) => [item.label, item.value, item.unit ?? '']), [], ['Alcance y limitaciones'], ...report.notes.map((note) => [note])]);
    summary.getColumn(1).width = 65; summary.getColumn(2).width = 30;
    const details = workbook.addWorksheet('Detalle');
    details.columns = report.columns.map((column) => ({ header: column.label, key: column.key, width: 26 }));
    details.addRows(report.rows);
    details.getRow(1).font = { bold: true };
    if (report.rows.length) details.autoFilter = { from: { row: 1, column: 1 }, to: { row: report.rows.length + 1, column: report.columns.length } };
    return { buffer: Buffer.from(await workbook.xlsx.writeBuffer()), fileName: `arreo-${query.type}-${report.from}-${report.to}.xlsx` };
  }
}
