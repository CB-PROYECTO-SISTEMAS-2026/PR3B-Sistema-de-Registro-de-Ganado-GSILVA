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
  { header: "Caravana", key: "tag" },
  { header: "Nombre", key: "name" },
  { header: "Sexo", key: "gender" },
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
  const sheet = workbook.addWorksheet("Animales");
  sheet.columns = ANIMAL_COLUMNS.map((column) => ({
    header: column.header,
    key: column.key,
    width: COLUMN_WIDTHS[column.key] ?? 20,
  }));
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  const example = sheet.addRow({
    tag: "EJ-001",
    name: "Ejemplo",
    gender: GENDER_LABEL.MALE,
    category: CATEGORY_LABEL.VACA,
    breed: BREED_LABEL.HOLSTEIN,
    color: COLOR_LABEL.NEGRO,
    birthDate: "2023-05-10",
    status: STATUS_LABEL.ACTIVE,
    corral: "",
    observation: "Fila de ejemplo, bórrela antes de subir el archivo",
  });
  example.font = { italic: true, color: { argb: "FF888888" } };

  const refSheet = workbook.addWorksheet("ValoresValidos");
  const lists = [
    { label: "Sexo", values: Object.values(GENDER_LABEL) },
    { label: "Categoría", values: Object.values(CATEGORY_LABEL) },
    { label: "Raza", values: Object.values(BREED_LABEL) },
    { label: "Color", values: Object.values(COLOR_LABEL) },
    { label: "Estado", values: Object.values(STATUS_LABEL) },
    { label: "Corral", values: corrals.map((corral) => corral.name ?? "") },
  ];
  lists.forEach((list, index) => {
    const col = index + 1;
    refSheet.getCell(1, col).value = list.label;
    refSheet.getCell(1, col).font = { bold: true };
    list.values.forEach((value, valueIndex) => {
      refSheet.getCell(valueIndex + 2, col).value = value;
    });
  });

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
      cellToString(headerRow.getCell(index + 1).value).toLowerCase() ===
      column.header.toLowerCase(),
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
  const existingTags = new Set(
    (await listAnimals(db))
      .map((animal) => normalizeTag(animal.tag ?? ""))
      .filter((tag): tag is string => tag !== null),
  );

  const rows = Array.from({ length: Math.max(sheet.rowCount - 1, 0) }, (_, index) => {
    const rowNumber = index + 2;
    const raw: Record<string, string> = {};
    ANIMAL_COLUMNS.forEach((column, colIndex) => {
      raw[column.key] = cellToString(sheet.getRow(rowNumber).getCell(colIndex + 1).value);
    });
    return { rowNumber, raw };
  }).filter(({ raw }) => !Object.values(raw).every((value) => value === ""));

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
    report.successCount++;
  }

  return report;
}
