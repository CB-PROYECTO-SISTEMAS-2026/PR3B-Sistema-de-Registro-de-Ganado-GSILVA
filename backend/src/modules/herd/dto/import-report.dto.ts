export class ImportRowErrorDto {
  row!: number;
  reason!: string;
}

export class ImportReportDto {
  totalRows!: number;
  successCount!: number;
  errorCount!: number;
  errors!: ImportRowErrorDto[];
}
