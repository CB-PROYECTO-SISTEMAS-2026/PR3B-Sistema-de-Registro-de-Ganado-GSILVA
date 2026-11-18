import type { CommonPowerSyncDatabase } from "@powersync/web";
import ExcelJS from "exceljs";
import { insertAnimal, listAnimals, listCorrals } from "./db";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  GENDER_LABEL,
  STATUS_LABEL,
} from "./labels";
import type { ImportReport } from "./types";
import { todayIsoDate } from "@/lib/date";

const ANIMAL_COLUMNS = [
  { header: "Caravana *", key: "tag" },
  { header: "Nombre", key: "name" },
  { header: "Sexo *", key: "gender" },
  { header: "Categoría", key: "category" },
  { header: "Raza", key: "breed" },
  { header: "Color", key: "color" },
  { header: "Fecha de Nacimiento (AAAA-MM-DD)", key: "birthDate" },
  { header: "Estado", key: "status" },
  { header: "Corral", key: "corral" },
  { header: "Observaciones", key: "observation" },
] as const;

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

const MAX_TAG_LENGTH = 50;
const TEMPLATE_ROWS = 500;
const REFERENCE_SHEET_NAME = "ValoresValidos";
const LEGACY_EXAMPLE_OBSERVATION = "Fila de ejemplo, bórrela antes de subir el archivo";

const INSTRUCTION_STEPS = [
  "1. Llene los animales en la hoja \"Animales\", un animal por fila, empezando en la fila 2.",
  "2. Las columnas marcadas con * son obligatorias.",
  "3. En Sexo, Categoría, Raza, Color, Estado y Corral elija un valor de la lista desplegable.",
  "4. No cambie ni mueva los encabezados de la hoja \"Animales\".",
  "5. Guarde el archivo como .xlsx y súbalo en Animales → Carga masiva.",
];

const COLUMN_HELP = [
  { header: "Caravana *", required: true, description: `Identificación única del animal en su granja. Letras, números, espacios y . _ / - (máx. ${MAX_TAG_LENGTH} caracteres).`, example: "BOV-001" },
  { header: "Nombre", required: false, description: "Nombre o apodo del animal.", example: "Lucero" },
  { header: "Sexo *", required: true, description: "Macho o Hembra.", example: "Hembra" },
  { header: "Categoría", required: false, description: "Toro, Vaca, Novillo, Vaquillona, Ternero o Ternera.", example: "Vaca" },
  { header: "Raza", required: false, description: "Elija la raza de la lista.", example: "Holstein" },
  { header: "Color", required: false, description: "Elija el color de la lista.", example: "Negro" },
  { header: "Fecha de Nacimiento (AAAA-MM-DD)", required: false, description: "Fecha con formato año-mes-día. No puede ser posterior a hoy.", example: "2023-05-10" },
  { header: "Estado", required: false, description: "Si se deja vacío, el animal se registra como Activo.", example: "Activo" },
  { header: "Corral", required: false, description: "Nombre de un corral existente en su granja. Puede dejarse vacío.", example: "Corral Norte" },
  { header: "Observaciones", required: false, description: "Cualquier nota adicional.", example: "Comprada en feria" },
];

function normalizeHeader(value: string) {
  return value.replace(/\*/g, "").trim().toLowerCase();
}

function invertLabelMap<T extends string>(map: Record<T, string>): Map<string, T> {
  return new Map(
    Object.entries(map).map(([key, label]) => [
      (label as string).trim().toLowerCase(),
      key as T,
    ]),
  );
}

const LABEL_TO_GENDER = invertLabelMap(GENDER_LABEL);
const LABEL_TO_CATEGORY = invertLabelMap(CATEGORY_LABEL);
const LABEL_TO_BREED = invertLabelMap(BREED_LABEL);
const LABEL_TO_COLOR = invertLabelMap(COLOR_LABEL);
const LABEL_TO_STATUS = invertLabelMap(STATUS_LABEL);

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("text" in value) return String(value.text).trim();
    if ("result" in value) return String(value.result ?? "").trim();
    return "";
  }
  return String(value).trim();
}

function normalizeTag(value: string): string | null {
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

export async function downloadLocalAnimalTemplate(
  db: CommonPowerSyncDatabase,
): Promise<void> {
  const corrals = await listCorrals(db);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Animales", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = ANIMAL_COLUMNS.map((column) => ({
    header: column.header,
    key: column.key,
    width: COLUMN_WIDTHS[column.key] ?? 20,
  }));
  styleHeaderRow(sheet.getRow(1));
  sheet.getColumn("birthDate").numFmt = "yyyy-mm-dd";

  addInstructionsSheet(workbook);

  const refSheet = workbook.addWorksheet(REFERENCE_SHEET_NAME, { state: "hidden" });
  const lists = [
    { key: "gender", label: "Sexo", values: Object.values(GENDER_LABEL), required: true },
    { key: "category", label: "Categoría", values: Object.values(CATEGORY_LABEL), required: false },
    { key: "breed", label: "Raza", values: Object.values(BREED_LABEL), required: false },
    { key: "color", label: "Color", values: Object.values(COLOR_LABEL), required: false },
    { key: "status", label: "Estado", values: Object.values(STATUS_LABEL), required: false },
    {
      key: "corral",
      label: "Corral",
      values: corrals.map((corral) => corral.name ?? "").filter(Boolean),
      required: false,
    },
  ];
  const columnKeys: string[] = ANIMAL_COLUMNS.map((column) => column.key);
  lists.forEach((list, index) => {
    const refColumn = index + 1;
    refSheet.getCell(1, refColumn).value = list.label;
    refSheet.getCell(1, refColumn).font = { bold: true };
    list.values.forEach((value, valueIndex) => {
      refSheet.getCell(valueIndex + 2, refColumn).value = value;
    });
    if (list.values.length === 0) return;

    const refLetter = refSheet.getColumn(refColumn).letter;
    const formula = `${REFERENCE_SHEET_NAME}!$${refLetter}$2:$${refLetter}$${list.values.length + 1}`;
    const dataColumn = columnKeys.indexOf(list.key) + 1;
    for (let row = 2; row <= TEMPLATE_ROWS; row++) {
      sheet.getCell(row, dataColumn).dataValidation = {
        type: "list",
        allowBlank: !list.required,
        formulae: [formula],
        showErrorMessage: true,
        errorTitle: "Valor inválido",
        error: `Seleccione un valor de la lista para ${list.label}.`,
      };
    }
  });

  const birthDateLetter = sheet.getColumn("birthDate").letter;
  for (let row = 2; row <= TEMPLATE_ROWS; row++) {
    const cell = `${birthDateLetter}${row}`;
    sheet.getCell(cell).dataValidation = {
      type: "custom",
      allowBlank: true,
      formulae: [`AND(ISNUMBER(${cell}),${cell}<=TODAY())`],
      showErrorMessage: true,
      errorTitle: "Fecha inválida",
      error: "Ingrese una fecha con formato AAAA-MM-DD que no sea posterior a hoy.",
    };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "plantilla-carga-animales.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
}

function addInstructionsSheet(workbook: ExcelJS.Workbook) {
  const sheet = workbook.addWorksheet("Instrucciones");
  sheet.columns = [{ width: 34 }, { width: 13 }, { width: 62 }, { width: 18 }];

  sheet.getCell("A1").value = "Cómo llenar la plantilla de carga masiva de animales";
  sheet.getCell("A1").font = { bold: true, size: 14 };
  INSTRUCTION_STEPS.forEach((step, index) => {
    sheet.getCell(`A${index + 3}`).value = step;
  });

  const tableStart = INSTRUCTION_STEPS.length + 4;
  const header = sheet.getRow(tableStart);
  header.values = ["Columna", "Obligatoria", "Qué ingresar", "Ejemplo"];
  styleHeaderRow(header);
  COLUMN_HELP.forEach((help, index) => {
    sheet.getRow(tableStart + index + 1).values = [
      help.header,
      help.required ? "Sí" : "No",
      help.description,
      help.example,
    ];
  });
  sheet.getColumn(3).alignment = { wrapText: true, vertical: "top" };
}

export async function importAnimalsLocally(
  db: CommonPowerSyncDatabase,
  userId: string,
  file: File,
  planLimit?: { remaining: number | null; message: string | null },
): Promise<ImportReport> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.getWorksheet("Animales") ?? workbook.worksheets[0];
  if (!sheet) {
    throw new Error(
      "El archivo no tiene el formato esperado. Por favor descargue la plantilla nuevamente.",
    );
  }

  const headerRow = sheet.getRow(1);
  const headersMatch = ANIMAL_COLUMNS.every(
    (column, index) =>
      normalizeHeader(cellToString(headerRow.getCell(index + 1).value)) ===
      normalizeHeader(column.header),
  );
  if (!headersMatch) {
    throw new Error(
      "El archivo no tiene el formato esperado. Por favor descargue la plantilla nuevamente.",
    );
  }

  const corrals = await listCorrals(db);
  const corralMap = new Map(
    corrals
      .filter((corral) => corral.name)
      .map((corral) => [corral.name!.trim().toLowerCase(), corral.id]),
  );
  const farmAnimals = (await listAnimals(db)).filter((animal) => animal.userId === userId);
  const existingTags = new Set(
    farmAnimals
      .map((animal) => normalizeTag(animal.tag ?? ""))
      .filter((tag): tag is string => tag !== null),
  );
  const corralRoom = new Map(
    corrals.map((corral) => [
      corral.id,
      (corral.capacity ?? 0) -
        farmAnimals.filter(
          (animal) => animal.currentCorralId === corral.id && (animal.status ?? "ACTIVE") === "ACTIVE",
        ).length,
    ]),
  );

  const rows = Array.from({ length: Math.max(sheet.rowCount - 1, 0) }, (_, index) => {
    const rowNumber = index + 2;
    const raw: Record<string, string> = {};
    ANIMAL_COLUMNS.forEach((column, colIndex) => {
      raw[column.key] = cellToString(sheet.getRow(rowNumber).getCell(colIndex + 1).value);
    });
    return { rowNumber, raw };
  }).filter(
    ({ raw }) =>
      !Object.values(raw).every((value) => value === "") &&
      raw.observation !== LEGACY_EXAMPLE_OBSERVATION,
  );

  const tagRows = new Map<string, number[]>();
  rows.forEach(({ rowNumber, raw }) => {
    const tag = normalizeTag(raw.tag);
    if (!tag) return;
    tagRows.set(tag, [...(tagRows.get(tag) ?? []), rowNumber]);
  });
  const duplicateRows = new Map(
    [...tagRows.entries()].filter(([, numbers]) => numbers.length > 1),
  );

  const report: ImportReport = {
    totalRows: rows.length,
    successCount: 0,
    errorCount: 0,
    errors: [],
  };

  const now = new Date().toISOString();

  for (const { rowNumber, raw } of rows) {
    const errors: string[] = [];
    const normalizedTag = normalizeTag(raw.tag);
    const duplicate = duplicateRows.get(normalizedTag ?? "");
    if (duplicate) {
      report.errorCount++;
      report.errors.push({
        row: rowNumber,
        reason: `Caravana repetida en las filas ${duplicate.join(", ")}`,
      });
      continue;
    }
    if (!raw.tag) errors.push("La caravana es obligatoria");
    else if (!normalizedTag) {
      errors.push(
        `La caravana debe tener entre 1 y ${MAX_TAG_LENGTH} caracteres y un formato válido`,
      );
    } else if (existingTags.has(normalizedTag)) {
      errors.push("Ya existe un animal con esa caravana");
    }
    if (!raw.gender) errors.push("El sexo es obligatorio");

    const gender = raw.gender ? LABEL_TO_GENDER.get(raw.gender.toLowerCase()) : undefined;
    if (raw.gender && !gender) errors.push(`Sexo inválido: "${raw.gender}"`);
    const category = raw.category
      ? LABEL_TO_CATEGORY.get(raw.category.toLowerCase())
      : undefined;
    if (raw.category && !category) errors.push(`Categoría inválida: "${raw.category}"`);
    const breed = raw.breed ? LABEL_TO_BREED.get(raw.breed.toLowerCase()) : undefined;
    if (raw.breed && !breed) errors.push(`Raza inválida: "${raw.breed}"`);
    const color = raw.color ? LABEL_TO_COLOR.get(raw.color.toLowerCase()) : undefined;
    if (raw.color && !color) errors.push(`Color inválido: "${raw.color}"`);
    const status = raw.status ? LABEL_TO_STATUS.get(raw.status.toLowerCase()) : "ACTIVE";
    if (raw.status && !status) errors.push(`Estado inválido: "${raw.status}"`);

    let currentCorralId: string | null = null;
    if (raw.corral) {
      currentCorralId = corralMap.get(raw.corral.toLowerCase()) ?? null;
      if (!currentCorralId) errors.push(`Corral "${raw.corral}" no existe`);
    }

    if (raw.birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(raw.birthDate)) {
      errors.push("Fecha de nacimiento inválida (use AAAA-MM-DD)");
    } else if (raw.birthDate && raw.birthDate > todayIsoDate()) {
      errors.push("La fecha de nacimiento no puede ser posterior a hoy");
    }

    if (!errors.length && currentCorralId && (status ?? "ACTIVE") === "ACTIVE") {
      if ((corralRoom.get(currentCorralId) ?? 0) <= 0) {
        errors.push(`El corral "${raw.corral}" está lleno`);
      }
    }

    if (errors.length) {
      report.errorCount++;
      report.errors.push({ row: rowNumber, reason: errors.join("; ") });
      continue;
    }

    if (planLimit?.remaining != null && report.successCount >= planLimit.remaining) {
      report.errorCount++;
      report.errors.push({ row: rowNumber, reason: planLimit.message ?? "Límite del plan alcanzado" });
      continue;
    }

    await insertAnimal(db, {
      id: crypto.randomUUID(),
      tag: normalizedTag!,
      name: raw.name || null,
      gender: gender!,
      color: color ?? null,
      category: category ?? null,
      breed: breed ?? null,
      birthDate: raw.birthDate || null,
      observation: raw.observation || null,
      status: status ?? "ACTIVE",
      registerDate: now,
      updateDate: now,
      userId,
      currentCorralId,
    });
    existingTags.add(normalizedTag!);
    if (currentCorralId && (status ?? "ACTIVE") === "ACTIVE") {
      corralRoom.set(currentCorralId, (corralRoom.get(currentCorralId) ?? 0) - 1);
    }
    report.successCount++;
  }

  return report;
}
