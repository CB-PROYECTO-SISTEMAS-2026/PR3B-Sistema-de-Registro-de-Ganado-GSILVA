import { FinanceType } from '../../generated/prisma/enums';

export const PREDEFINED_FINANCE_CATEGORIES: Record<FinanceType, readonly string[]> = {
    [FinanceType.INGRESO]: [
        'venta de ganado',
        'venta de leche',
        'venta de productos',
        'servicios prestados',
        'subsidios y apoyos',
        'reembolsos',
        'otros ingresos',
    ],
    [FinanceType.GASTO]: [
        'alimentación',
        'veterinaria y medicamentos',
        'nómina',
        'transporte',
        'mantenimiento',
        'infraestructura',
        'servicios',
        'compra de ganado',
        'seguros',
        'impuestos',
        'equipamiento',
        'otros gastos',
    ],
};