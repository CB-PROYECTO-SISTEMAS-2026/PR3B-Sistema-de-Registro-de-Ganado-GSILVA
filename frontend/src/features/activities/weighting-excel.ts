import type { CommonPowerSyncDatabase } from "@powersync/web";
import ExcelJS from "exceljs";
import { activityToday, recordDateError } from "./dates";
import type { ActivityFieldsValue } from "./components/ActivityFields";
import { saveWeightingOffline } from "./offline";
import type { ImportReport } from "./records-api";

function normalizeHeader(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function findColumn(headers: Map<string, number>, aliases: string[]) {
  for (const alias of aliases) {
    const column = headers.get(alias);
    if (column) return column;
  }
  return null;
}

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

function parseDate(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = cellToString(value);
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const day = slash[1].padStart(2, "0");
    const month = slash[2].padStart(2, "0");
    return `${slash[3]}-${month}-${day}`;
  }
  const asDate = new Date(text);
  if (!Number.isNaN(asDate.getTime())) return asDate.toISOString().slice(0, 10);
  throw new Error("invalid-date");
}

function pushError(
  report: ImportReport,
  row: number,
  reason: string,
) {
  report.errors.push({ row, reason });
}

export async function downloadLocalWeightingTemplate(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Pesajes");
  sheet.columns = [
    { header: "Identificación", key: "tag", width: 22 },
    { header: "Peso (kg)", key: "weight", width: 16 },
    { header: "Fecha (AAAA-MM-DD)", key: "date", width: 24 },
    { header: "Observaciones", key: "observation", width: 36 },
  ];
  sheet.getRow(1).font = { bold: true };
  const example = sheet.addRow({
    tag: "EJ-001",
    weight: 320.5,
    date: activityToday(),
    observation: "Fila de ejemplo, elimínela antes de importar",
  });
  example.font = { italic: true, color: { argb: "FF888888" } };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "plantilla-pesajes.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}

export async function importWeightingsLocally(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  file: File,
  options?: { existingActivityId?: string },
): Promise<ImportReport> {
  const fileName = file.name.toLowerCase();
  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();

  if (fileName.endsWith(".csv")) {
    // ExcelJS types expect a Node stream; browser ArrayBuffer works at runtime.
    await workbook.csv.read(buffer as unknown as import("stream").Stream);
  } else if (fileName.endsWith(".xlsx")) {
    await workbook.xlsx.load(buffer);
  } else {
    throw new Error("Solo se aceptan archivos Excel (.xlsx) o CSV (.csv)");
  }

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw new Error("El archivo no contiene filas de pesajes");
  }

  const headers = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, column) => {
    headers.set(normalizeHeader(cellToString(cell.value)), column);
  });

  const tagColumn = findColumn(headers, [
    "identificacion",
    "caravana",
    "tag",
    "id_tag",
    "id",
  ]);
  const weightColumn = findColumn(headers, ["peso_kg", "peso", "weight"]);
  const dateColumn = findColumn(headers, ["fecha", "date", "fecha_aaaa_mm_dd"]);
  const observationColumn = findColumn(headers, [
    "observaciones",
    "observacion",
    "notas",
    "notes",
  ]);

  if (!tagColumn || !weightColumn) {
    throw new Error(
      "La plantilla debe incluir las columnas Identificación y Peso (kg)",
    );
  }

  const report: ImportReport = {
    totalRows: 0,
    successCount: 0,
    errorCount: 0,
    errors: [],
  };

  type ParsedRow = {
    rowNumber: number;
    tag: string;
    weight: number;
    date: string | null;
    observation: string | null;
  };

  const rows: ParsedRow[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const tag = cellToString(row.getCell(tagColumn).value).trim();
    const weightText = cellToString(row.getCell(weightColumn).value)
      .trim()
      .replace(",", ".");
    const observation = observationColumn
      ? cellToString(row.getCell(observationColumn).value).trim()
      : "";
    const dateValue = dateColumn ? row.getCell(dateColumn).value : null;
    if (!tag && !weightText && !observation && !dateValue) continue;

    report.totalRows += 1;
    const weight = Number(weightText);
    if (!tag) {
      pushError(report, rowNumber, "La identificación del animal es obligatoria");
      continue;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      pushError(report, rowNumber, "El peso debe ser un número mayor a cero");
      continue;
    }

    let date: string | null = null;
    try {
      date = parseDate(dateValue);
      if (date) {
        const dateError = recordDateError(date);
        if (dateError) {
          pushError(
            report,
            rowNumber,
            "La fecha debe ser válida y hasta el fin del año actual, con formato AAAA-MM-DD o DD/MM/AAAA",
          );
          continue;
        }
      }
    } catch {
      pushError(
        report,
        rowNumber,
        "La fecha debe ser válida y hasta el fin del año actual, con formato AAAA-MM-DD o DD/MM/AAAA",
      );
      continue;
    }

    rows.push({
      rowNumber,
      tag: tag.toLocaleUpperCase(),
      weight,
      date,
      observation: observation || null,
    });
  }

  const seenTags = new Set<string>();
  const uniqueRows: ParsedRow[] = [];
  for (const row of rows) {
    if (seenTags.has(row.tag)) {
      pushError(
        report,
        row.rowNumber,
        "La identificación aparece más de una vez en el archivo",
      );
      continue;
    }
    seenTags.add(row.tag);
    uniqueRows.push(row);
  }

  const animals = await db.getAll<{
    id: string;
    tag: string;
    birthDate: string | null;
    registerDate: string | null;
  }>(
    `SELECT id, tag, birthDate, registerDate
     FROM Animal
     WHERE status IS NULL OR status = 'ACTIVE'`,
  );
  const animalsByTag = new Map(
    animals.map((animal) => [animal.tag.toLocaleUpperCase(), animal]),
  );

  const validRecords: {
    animalId: string;
    weight: number;
    date?: string;
    observation?: string | null;
  }[] = [];

  for (const row of uniqueRows) {
    const animal = animalsByTag.get(row.tag);
    if (!animal) {
      pushError(
        report,
        row.rowNumber,
        "No existe un animal activo con esa identificación en la granja",
      );
      continue;
    }
    const minimum = (animal.birthDate ?? animal.registerDate ?? "1900-01-01").slice(
      0,
      10,
    );
    if (row.date) {
      const dateError = recordDateError(
        row.date,
        minimum,
        "La fecha es anterior al nacimiento del animal",
      );
      if (dateError) {
        pushError(report, row.rowNumber, dateError);
        continue;
      }
    }
    validRecords.push({
      animalId: animal.id,
      weight: row.weight,
      date: row.date ?? undefined,
      observation: row.observation,
    });
  }

  if (validRecords.length) {
    await saveWeightingOffline(db, ownerId, fields, {
      date: activityToday(),
      records: validRecords,
      existingActivityId: options?.existingActivityId,
    });
    report.successCount = validRecords.length;
  }

  report.errorCount = report.errors.length;
  return report;
}
