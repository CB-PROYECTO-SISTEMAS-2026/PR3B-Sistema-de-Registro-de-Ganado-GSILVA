import { BadRequestException, Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import ExcelJS from 'exceljs';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { PlanAccessService } from '../billing/plan-access.service';
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  GENDER_LABEL,
  LABEL_TO_BREED,
  LABEL_TO_CATEGORY,
  LABEL_TO_COLOR,
  LABEL_TO_GENDER,
  LABEL_TO_STATUS,
  STATUS_LABEL,
} from './animal-excel.constants';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { ImportReportDto } from './dto/import-report.dto';

interface ExcelColumn {
  header: string;
  key: string;
}

const ANIMAL_COLUMNS: ExcelColumn[] = [
  { header: 'Caravana *', key: 'tag' },
  { header: 'Nombre', key: 'name' },
  { header: 'Sexo *', key: 'gender' },
  { header: 'Categoría', key: 'category' },
  { header: 'Raza', key: 'breed' },
  { header: 'Color', key: 'color' },
  { header: 'Fecha de Nacimiento (AAAA-MM-DD)', key: 'birthDate' },
  { header: 'Estado', key: 'status' },
  { header: 'Corral', key: 'corral' },
  { header: 'Observaciones', key: 'observation' },
];

const COLUMN_WIDTHS: Record<string, number> = {
  tag: 16,
  name: 20,
  gender: 12,
  category: 16,
  breed: 18,
  color: 20,
  birthDate: 30,
  status: 14,
  corral: 18,
  observation: 34,
};

const REFERENCE_SHEET_NAME = 'ValoresValidos';
const REFERENCE_LIST_ROWS = 500;
const MAX_TAG_LENGTH = 50;
const LEGACY_EXAMPLE_OBSERVATION =
  'Fila de ejemplo, bórrela antes de subir el archivo';

const INSTRUCTION_STEPS = [
  '1. Llene los animales en la hoja "Animales", un animal por fila, empezando en la fila 2.',
  '2. Las columnas marcadas con * son obligatorias.',
  '3. En Sexo, Categoría, Raza, Color, Estado y Corral elija un valor de la lista desplegable.',
  '4. No cambie ni mueva los encabezados de la hoja "Animales".',
  '5. Guarde el archivo como .xlsx y súbalo en Animales → Carga masiva.',
];

const COLUMN_HELP = [
  {
    header: 'Caravana *',
    required: true,
    description: `Identificación única del animal en su granja. Letras, números, espacios y . _ / - (máx. ${MAX_TAG_LENGTH} caracteres).`,
    example: 'BOV-001',
  },
  { header: 'Nombre', required: false, description: 'Nombre o apodo del animal.', example: 'Lucero' },
  { header: 'Sexo *', required: true, description: 'Macho o Hembra.', example: 'Hembra' },
  {
    header: 'Categoría',
    required: false,
    description: 'Toro, Vaca, Novillo, Vaquillona, Ternero o Ternera.',
    example: 'Vaca',
  },
  { header: 'Raza', required: false, description: 'Elija la raza de la lista.', example: 'Holstein' },
  { header: 'Color', required: false, description: 'Elija el color de la lista.', example: 'Negro' },
  {
    header: 'Fecha de Nacimiento (AAAA-MM-DD)',
    required: false,
    description: 'Fecha con formato año-mes-día. No puede ser posterior a hoy.',
    example: '2023-05-10',
  },
  {
    header: 'Estado',
    required: false,
    description: 'Si se deja vacío, el animal se registra como Activo.',
    example: 'Activo',
  },
  {
    header: 'Corral',
    required: false,
    description: 'Nombre de un corral existente en su granja. Puede dejarse vacío.',
    example: 'Corral Norte',
  },
  { header: 'Observaciones', required: false, description: 'Cualquier nota adicional.', example: 'Comprada en feria' },
];

interface ReferenceList {
  key: string;
  label: string;
  values: string[];
  requireSelection: boolean;
}

@Injectable()
export class AnimalImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planAccess: PlanAccessService,
  ) {}

  async buildCreateTemplate(userId: string): Promise<Buffer> {
    const corralNames = await this.getCorralNames(userId);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Animales', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    this.applyColumns(sheet, ANIMAL_COLUMNS);
    sheet.getColumn('birthDate').numFmt = 'yyyy-mm-dd';
    this.addBirthDateValidation(sheet, ANIMAL_COLUMNS);
    this.addInstructionsSheet(workbook);
    this.addValidationSheet(workbook, sheet, ANIMAL_COLUMNS, corralNames);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async importCreate(
    userId: string,
    file: Express.Multer.File,
  ): Promise<ImportReportDto> {
    const sheet = await this.loadWorksheet(file);
    this.assertHeaders(sheet, ANIMAL_COLUMNS);
    const corralMap = await this.resolveCorralMap(userId);

    const report: ImportReportDto = {
      totalRows: 0,
      successCount: 0,
      errorCount: 0,
      errors: [],
    };

    const rows = Array.from({ length: sheet.rowCount - 1 }, (_, index) => {
      const rowNumber = index + 2;
      return {
        rowNumber,
        raw: this.readRow(sheet.getRow(rowNumber), ANIMAL_COLUMNS),
      };
    }).filter(({ raw }) => !this.isBlankRow(raw));
    report.totalRows = rows.length;

    const normalizedTags = rows
      .map(({ raw }) => this.normalizeTag(raw.tag))
      .filter((tag): tag is string => tag !== null);
    const duplicateRows = this.findDuplicateTagRows(rows);
    const existingTags = await this.findExistingTags(userId, normalizedTags);
    const quota = await this.planAccess.remaining(userId, 'animals');
    const corralRoom = await this.getCorralRoom(userId);

    for (const { rowNumber, raw } of rows) {
      const normalizedTag = this.normalizeTag(raw.tag);
      const duplicateTagRows = duplicateRows.get(normalizedTag ?? '');
      if (duplicateTagRows) {
        this.pushError(
          report,
          rowNumber,
          `Caravana repetida en las filas ${duplicateTagRows.join(', ')}`,
        );
        continue;
      }

      if (normalizedTag && existingTags.has(normalizedTag)) {
        this.pushError(report, rowNumber, 'Ya existe un animal con esa caravana');
        continue;
      }

      const errors: string[] = [];
      if (!raw.tag) errors.push('La caravana es obligatoria');
      else if (!normalizedTag) {
        errors.push(
          `La caravana debe tener entre 1 y ${MAX_TAG_LENGTH} caracteres y un formato válido`,
        );
      }
      if (!raw.gender) errors.push('El sexo es obligatorio');

      const { data, errors: fieldErrors } = this.parseFields(raw, corralMap);
      errors.push(...fieldErrors);

      if (errors.length) {
        this.pushError(report, rowNumber, errors.join('; '));
        continue;
      }

      const dto = plainToInstance(CreateAnimalDto, data);
      const validationErrors = await validate(dto);
      if (validationErrors.length) {
        this.pushError(
          report,
          rowNumber,
          this.flattenValidationErrors(validationErrors),
        );
        continue;
      }

      if (quota.remaining !== null && report.successCount >= quota.remaining) {
        this.pushError(report, rowNumber, this.planAccess.limitMessage(quota.plan.name, 'animals', quota.limit!));
        continue;
      }

      const takesCorralSpace =
        dto.currentCorralId && (dto.status ?? 'ACTIVE') === 'ACTIVE';
      if (takesCorralSpace && (corralRoom.get(dto.currentCorralId!) ?? 0) <= 0) {
        this.pushError(report, rowNumber, `El corral "${raw.corral}" está lleno`);
        continue;
      }

      try {
        await this.prisma.animal.create({
          data: {
            ...dto,
            birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
            userId,
          },
        });
        report.successCount++;
        if (takesCorralSpace) {
          corralRoom.set(
            dto.currentCorralId!,
            (corralRoom.get(dto.currentCorralId!) ?? 0) - 1,
          );
        }
      } catch (error) {
        if (this.isUniqueTagConflict(error)) {
          this.pushError(
            report,
            rowNumber,
            'Ya existe un animal con esa caravana',
          );
        } else {
          throw error;
        }
      }
    }

    return report;
  }

  private applyColumns(sheet: ExcelJS.Worksheet, columns: ExcelColumn[]) {
    sheet.columns = columns.map((column) => ({
      header: column.header,
      key: column.key,
      width: COLUMN_WIDTHS[column.key] ?? 20,
    }));
    this.styleHeaderRow(sheet.getRow(1));
  }

  private styleHeaderRow(row: ExcelJS.Row) {
    row.font = { bold: true };
    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE5E7EB' },
    };
  }

  private addBirthDateValidation(
    sheet: ExcelJS.Worksheet,
    columns: ExcelColumn[],
  ) {
    const letter = this.columnLetter(
      columns.findIndex((column) => column.key === 'birthDate') + 1,
    );
    for (let row = 2; row <= REFERENCE_LIST_ROWS; row++) {
      const cell = `${letter}${row}`;
      sheet.getCell(cell).dataValidation = {
        type: 'custom',
        allowBlank: true,
        formulae: [`AND(ISNUMBER(${cell}),${cell}<=TODAY())`],
        showErrorMessage: true,
        errorTitle: 'Fecha inválida',
        error:
          'Ingrese una fecha con formato AAAA-MM-DD que no sea posterior a hoy.',
      };
    }
  }

  private addInstructionsSheet(workbook: ExcelJS.Workbook) {
    const sheet = workbook.addWorksheet('Instrucciones');
    sheet.columns = [{ width: 34 }, { width: 13 }, { width: 62 }, { width: 18 }];

    sheet.getCell('A1').value =
      'Cómo llenar la plantilla de carga masiva de animales';
    sheet.getCell('A1').font = { bold: true, size: 14 };
    INSTRUCTION_STEPS.forEach((step, index) => {
      sheet.getCell(`A${index + 3}`).value = step;
    });

    const tableStart = INSTRUCTION_STEPS.length + 4;
    const header = sheet.getRow(tableStart);
    header.values = ['Columna', 'Obligatoria', 'Qué ingresar', 'Ejemplo'];
    this.styleHeaderRow(header);
    COLUMN_HELP.forEach((help, index) => {
      sheet.getRow(tableStart + index + 1).values = [
        help.header,
        help.required ? 'Sí' : 'No',
        help.description,
        help.example,
      ];
    });
    sheet.getColumn(3).alignment = { wrapText: true, vertical: 'top' };
  }

  private addValidationSheet(
    workbook: ExcelJS.Workbook,
    dataSheet: ExcelJS.Worksheet,
    columns: ExcelColumn[],
    corralNames: string[],
  ) {
    const refSheet = workbook.addWorksheet(REFERENCE_SHEET_NAME);
    const lists: ReferenceList[] = [
      {
        key: 'gender',
        label: 'Sexo',
        values: Object.values(GENDER_LABEL),
        requireSelection: true,
      },
      {
        key: 'category',
        label: 'Categoría',
        values: Object.values(CATEGORY_LABEL),
        requireSelection: false,
      },
      {
        key: 'breed',
        label: 'Raza',
        values: Object.values(BREED_LABEL),
        requireSelection: false,
      },
      {
        key: 'color',
        label: 'Color',
        values: Object.values(COLOR_LABEL),
        requireSelection: false,
      },
      {
        key: 'status',
        label: 'Estado',
        values: Object.values(STATUS_LABEL),
        requireSelection: false,
      },
      {
        key: 'corral',
        label: 'Corral',
        values: corralNames,
        requireSelection: false,
      },
    ];

    lists.forEach((list, index) => {
      const letter = this.columnLetter(index + 1);
      const titleCell = refSheet.getCell(`${letter}1`);
      titleCell.value = list.label;
      titleCell.font = { bold: true };
      list.values.forEach((value, valueIndex) => {
        refSheet.getCell(`${letter}${valueIndex + 2}`).value = value;
      });
    });
    refSheet.state = 'hidden';

    const dataColumnKeys = columns.map((column) => column.key);
    lists.forEach((list, listIndex) => {
      if (!dataColumnKeys.includes(list.key) || list.values.length === 0) {
        return;
      }
      const refLetter = this.columnLetter(listIndex + 1);
      const dataColLetter = this.columnLetter(
        dataColumnKeys.indexOf(list.key) + 1,
      );
      const formula = `${REFERENCE_SHEET_NAME}!$${refLetter}$2:$${refLetter}$${list.values.length + 1}`;

      for (let row = 2; row <= REFERENCE_LIST_ROWS; row++) {
        dataSheet.getCell(`${dataColLetter}${row}`).dataValidation = {
          type: 'list',
          allowBlank: !list.requireSelection,
          formulae: [formula],
          showErrorMessage: true,
          errorTitle: 'Valor inválido',
          error: `Seleccione un valor de la lista para ${list.label}.`,
        };
      }
    });
  }

  private columnLetter(index: number): string {
    let letter = '';
    let n = index;
    while (n > 0) {
      const remainder = (n - 1) % 26;
      letter = String.fromCharCode(65 + remainder) + letter;
      n = Math.floor((n - 1) / 26);
    }
    return letter;
  }

  private async getCorralNames(userId: string): Promise<string[]> {
    const corrals = await this.prisma.corral.findMany({
      where: { userId },
      select: { name: true },
      orderBy: { name: 'asc' },
    });
    return corrals.map((corral) => corral.name);
  }

  private async getCorralRoom(ownerId: string): Promise<Map<string, number>> {
    const corrals = await this.prisma.corral.findMany({
      where: { userId: ownerId, status: 'ACTIVE' },
      select: {
        id: true,
        capacity: true,
        _count: { select: { Animal: { where: { status: 'ACTIVE' } } } },
      },
    });
    return new Map(
      corrals.map((corral) => [corral.id, corral.capacity - corral._count.Animal]),
    );
  }

  private async resolveCorralMap(
    userId: string,
  ): Promise<Map<string, string>> {
    const corrals = await this.prisma.corral.findMany({
      where: { userId },
      select: { id: true, name: true },
    });
    return new Map(
      corrals.map((corral) => [
        corral.name.trim().toLowerCase(),
        corral.id,
      ]),
    );
  }

  private async findExistingTags(
    userId: string,
    tags: string[],
  ): Promise<Set<string>> {
    if (tags.length === 0) return new Set();

    const animals = await this.prisma.animal.findMany({
      where: {
        userId,
        OR: tags.map((tag) => ({
          tag: { equals: tag, mode: 'insensitive' },
        })),
      },
      select: { tag: true },
    });
    return new Set(
      animals
        .map((animal) => this.normalizeTag(animal.tag))
        .filter((tag): tag is string => tag !== null),
    );
  }

  private async loadWorksheet(
    file: Express.Multer.File,
  ): Promise<ExcelJS.Worksheet> {
    if (!file) {
      throw new BadRequestException('Debe adjuntar un archivo');
    }
    if (!file.originalname?.toLowerCase().endsWith('.xlsx')) {
      throw new BadRequestException('El archivo debe ser un Excel (.xlsx)');
    }

    const workbook = new ExcelJS.Workbook();
    try {
      // exceljs's own .d.ts shadows the global `Buffer` type, so a real Node Buffer fails structural typing here
      await workbook.xlsx.load(file.buffer as any);
    } catch {
      throw new BadRequestException('No se pudo leer el archivo Excel');
    }

    const sheet = workbook.getWorksheet('Animales') ?? workbook.worksheets[0];
    if (!sheet) {
      throw new BadRequestException(
        'El archivo no tiene el formato esperado. Por favor descargue la plantilla nuevamente.',
      );
    }
    return sheet;
  }

  private assertHeaders(sheet: ExcelJS.Worksheet, columns: ExcelColumn[]) {
    const headerRow = sheet.getRow(1);
    const matches = columns.every(
      (column, index) =>
        this.normalizeHeader(
          this.cellToString(headerRow.getCell(index + 1).value),
        ) === this.normalizeHeader(column.header),
    );
    if (!matches) {
      throw new BadRequestException(
        'El archivo no tiene el formato esperado. Por favor descargue la plantilla nuevamente.',
      );
    }
  }

  private readRow(
    row: ExcelJS.Row,
    columns: ExcelColumn[],
  ): Record<string, string> {
    const raw: Record<string, string> = {};
    columns.forEach((column, index) => {
      raw[column.key] = this.cellToString(row.getCell(index + 1).value);
    });
    return raw;
  }

  private normalizeHeader(value: string): string {
    return value.replace(/\*/g, '').trim().toLowerCase();
  }

  private isBlankRow(raw: Record<string, string>): boolean {
    return (
      Object.values(raw).every((value) => value === '') ||
      raw.observation === LEGACY_EXAMPLE_OBSERVATION
    );
  }

  private cellToString(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'object') {
      if ('richText' in value) {
return value.richText.map((part: any) => part.text).join('').trim();      }
      if ('text' in value) return String(value.text).trim();
      if ('result' in value) return String(value.result ?? '').trim();
      return '';
    }
    return String(value).trim();
  }

  private parseFields(
    raw: Record<string, string>,
    corralMap: Map<string, string>,
  ): { data: Record<string, unknown>; errors: string[] } {
    const data: Record<string, unknown> = {};
    const errors: string[] = [];

    const normalizedTag = this.normalizeTag(raw.tag);
    if (normalizedTag) data.tag = normalizedTag;
    if (raw.name) data.name = raw.name;

    if (raw.gender) {
      const value = LABEL_TO_GENDER.get(raw.gender.toLowerCase());
      if (!value) errors.push(`Sexo inválido: "${raw.gender}"`);
      else data.gender = value;
    }

    if (raw.category) {
      const value = LABEL_TO_CATEGORY.get(raw.category.toLowerCase());
      if (!value) errors.push(`Categoría inválida: "${raw.category}"`);
      else data.category = value;
    }

    if (raw.breed) {
      const value = LABEL_TO_BREED.get(raw.breed.toLowerCase());
      if (!value) errors.push(`Raza inválida: "${raw.breed}"`);
      else data.breed = value;
    }

    if (raw.color) {
      const value = LABEL_TO_COLOR.get(raw.color.toLowerCase());
      if (!value) errors.push(`Color inválido: "${raw.color}"`);
      else data.color = value;
    }

    if (raw.status) {
      const value = LABEL_TO_STATUS.get(raw.status.toLowerCase());
      if (!value) errors.push(`Estado inválido: "${raw.status}"`);
      else data.status = value;
    }

    if (raw.birthDate) data.birthDate = raw.birthDate;

    if (raw.corral) {
      const corralId = corralMap.get(raw.corral.toLowerCase());
      if (!corralId) errors.push(`Corral "${raw.corral}" no existe`);
      else data.currentCorralId = corralId;
    }

    if (raw.observation) data.observation = raw.observation;

    return { data, errors };
  }

  private normalizeTag(value: string): string | null {
    const normalized = value.trim().toUpperCase();
    if (
      normalized.length < 1 ||
      normalized.length > MAX_TAG_LENGTH ||
      !/^[A-Z0-9][A-Z0-9 ._/-]*$/.test(normalized)
    ) {
      return null;
    }
    return normalized;
  }

  private findDuplicateTagRows(
    rows: Array<{ rowNumber: number; raw: Record<string, string> }>,
  ): Map<string, number[]> {
    const rowMap = new Map<string, number[]>();
    rows.forEach(({ rowNumber, raw }) => {
      const tag = this.normalizeTag(raw.tag);
      if (!tag) return;
      rowMap.set(tag, [...(rowMap.get(tag) ?? []), rowNumber]);
    });
    return new Map(
      [...rowMap.entries()].filter(([, rowNumbers]) => rowNumbers.length > 1),
    );
  }

  private flattenValidationErrors(errors: ValidationError[]): string {
    return errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .join('; ');
  }

  private isUniqueTagConflict(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  private pushError(
    report: ImportReportDto,
    row: number,
    reason: string,
  ): void {
    report.errorCount++;
    report.errors.push({ row, reason });
  }
}
