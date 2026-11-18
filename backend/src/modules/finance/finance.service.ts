import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { isDateString } from 'class-validator';
import { Prisma } from '../../generated/prisma/client';
import { FinanceType } from '../../generated/prisma/enums';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateFinanceCategoryDto } from './dto/create-finance-category.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { FinanceDateRangeDto } from './dto/finance-date-range.dto';
import { ListTransactionsQueryDto } from './dto/list-transactions-query.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { PREDEFINED_FINANCE_CATEGORIES } from './finance.constants';

type CurrencyTotals = {
    currency: string;
    totalIncome: number;
    totalExpenses: number;
    balance: number;
};

@Injectable()
export class FinanceService {
    constructor(private readonly prisma: PrismaService) { }

    private async ownerId(userId: string): Promise<string> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, userId: true, role: true },
        });
        if (!user) throw new NotFoundException('Usuario no encontrado');
        return user.role === 'OWNER' ? user.id : user.userId ?? user.id;
    }

    private validateDate(dateValue: string): Date {
        if (!isDateString(dateValue, { strict: true })) {
            throw new BadRequestException('La fecha no es válida');
        }
        const date = new Date(dateValue);
        if (Number.isNaN(date.getTime())) {
            throw new BadRequestException('La fecha no es válida');
        }
        if (date.getTime() > Date.now()) {
            throw new BadRequestException('La fecha no puede ser futura');
        }
        const oldestAllowed = new Date();
        oldestAllowed.setFullYear(oldestAllowed.getFullYear() - 10);
        if (date < oldestAllowed) {
            throw new BadRequestException('La fecha no puede tener más de 10 años');
        }
        return date;
    }

    private validateDateRange({ from, to }: FinanceDateRangeDto): void {
        if (from && to && new Date(from) > new Date(to)) {
            throw new BadRequestException(
                'La fecha inicial no puede ser posterior a la fecha final',
            );
        }
    }

    private async validateCategory(
        ownerId: string,
        type: FinanceType,
        category: string,
    ): Promise<void> {
        if (PREDEFINED_FINANCE_CATEGORIES[type].includes(category)) return;
        const ownCategory = await this.prisma.financeCategory.findFirst({
            where: { ownerId, type, name: category },
            select: { id: true },
        });
        if (!ownCategory) {
            throw new BadRequestException(
                'La categoría no existe para el tipo de movimiento seleccionado',
            );
        }
    }

    private dateWhere(from?: string, to?: string) {
        if (!from && !to) return undefined;
        return {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
        };
    }

    async createTransaction(userId: string, dto: CreateTransactionDto) {
        const ownerId = await this.ownerId(userId);
        const date = this.validateDate(dto.date);
        await this.validateCategory(ownerId, dto.type, dto.category);
        return this.prisma.transaction.create({
            data: {
                ownerId,
                registeredById: userId,
                type: dto.type,
                category: dto.category,
                amount: dto.amount,
                currency: dto.currency,
                date,
                description: dto.description || undefined,
            },
        });
    }

    async listTransactions(userId: string, query: ListTransactionsQueryDto) {
        const ownerId = await this.ownerId(userId);
        this.validateDateRange(query);
        return this.prisma.transaction.findMany({
            where: {
                ownerId,
                ...(query.type ? { type: query.type } : {}),
                ...(query.category ? { category: query.category } : {}),
                ...(this.dateWhere(query.from, query.to)
                    ? { date: this.dateWhere(query.from, query.to) }
                    : {}),
            },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        });
    }

    async getTransaction(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        const transaction = await this.prisma.transaction.findFirst({
            where: { id, ownerId },
        });
        if (!transaction) throw new NotFoundException('Movimiento no encontrado');
        return transaction;
    }

    async updateTransaction(
        userId: string,
        id: string,
        dto: UpdateTransactionDto,
    ) {
        const ownerId = await this.ownerId(userId);
        const existing = await this.getTransaction(userId, id);
        const type = dto.type ?? existing.type;
        const category = dto.category ?? existing.category;
        await this.validateCategory(ownerId, type, category);
        const date = dto.date ? this.validateDate(dto.date) : undefined;

        return this.prisma.transaction.update({
            where: { id },
            data: {
                type: dto.type,
                category: dto.category,
                amount: dto.amount,
                currency: dto.currency,
                date,
                description: dto.description,
            },
        });
    }

    async deleteTransaction(userId: string, id: string) {
        await this.getTransaction(userId, id);
        await this.prisma.transaction.delete({ where: { id } });
        return { message: 'Movimiento eliminado correctamente' };
    }

    async summary(userId: string, range: FinanceDateRangeDto) {
        const ownerId = await this.ownerId(userId);
        this.validateDateRange(range);
        const transactions = await this.prisma.transaction.findMany({
            where: {
                ownerId,
                ...(this.dateWhere(range.from, range.to)
                    ? { date: this.dateWhere(range.from, range.to) }
                    : {}),
            },
            select: { type: true, category: true, amount: true, currency: true, date: true },
            orderBy: { date: 'asc' },
        });

        const currencyTotals = new Map<string, CurrencyTotals>();
        const categoryTotals = new Map<string, { type: FinanceType; category: string; currency: string; amount: number }>();
        const monthlyTotals = new Map<string, { month: string; currency: string; income: number; expenses: number }>();

        for (const transaction of transactions) {
            const amount = transaction.amount.toNumber();
            const currencyTotal = currencyTotals.get(transaction.currency) ?? {
                currency: transaction.currency,
                totalIncome: 0,
                totalExpenses: 0,
                balance: 0,
            };
            const income = transaction.type === FinanceType.INGRESO;
            if (income) {
                currencyTotal.totalIncome += amount;
                currencyTotal.balance += amount;
            } else {
                currencyTotal.totalExpenses += amount;
                currencyTotal.balance -= amount;
            }
            currencyTotals.set(transaction.currency, currencyTotal);

            const categoryKey = JSON.stringify([
                transaction.type,
                transaction.category,
                transaction.currency,
            ]);
            const categoryTotal = categoryTotals.get(categoryKey) ?? {
                type: transaction.type,
                category: transaction.category,
                currency: transaction.currency,
                amount: 0,
            };
            categoryTotal.amount += amount;
            categoryTotals.set(categoryKey, categoryTotal);

            const month = transaction.date.toISOString().slice(0, 7);
            const monthKey = `${month}:${transaction.currency}`;
            const monthTotal = monthlyTotals.get(monthKey) ?? {
                month,
                currency: transaction.currency,
                income: 0,
                expenses: 0,
            };
            if (income) monthTotal.income += amount;
            else monthTotal.expenses += amount;
            monthlyTotals.set(monthKey, monthTotal);
        }

        const byCurrency = [...currencyTotals.values()].map((totals) => ({
            currency: totals.currency,
            totalIncome: this.roundAmount(totals.totalIncome),
            totalExpenses: this.roundAmount(totals.totalExpenses),
            balance: this.roundAmount(totals.balance),
        }));
        const singleCurrency = byCurrency.length <= 1;

        return {
            currency: byCurrency.length === 1 ? byCurrency[0].currency : null,
            totalIncome: singleCurrency
                ? this.roundAmount(byCurrency[0]?.totalIncome ?? 0)
                : null,
            totalExpenses: singleCurrency
                ? this.roundAmount(byCurrency[0]?.totalExpenses ?? 0)
                : null,
            balance: singleCurrency ? this.roundAmount(byCurrency[0]?.balance ?? 0) : null,
            byCurrency,
            categoryBreakdown: [...categoryTotals.values()].map((item) => ({
                ...item,
                amount: this.roundAmount(item.amount),
            })),
            monthlySeries: [...monthlyTotals.values()]
                .map((item) => ({
                    ...item,
                    income: this.roundAmount(item.income),
                    expenses: this.roundAmount(item.expenses),
                }))
                .sort((a, b) =>
                    a.month === b.month
                        ? a.currency.localeCompare(b.currency)
                        : a.month.localeCompare(b.month),
                ),
        };
    }

    async categories(userId: string) {
        const ownerId = await this.ownerId(userId);
        const own = await this.prisma.financeCategory.findMany({
            where: { ownerId },
            orderBy: [{ type: 'asc' }, { name: 'asc' }],
        });
        return {
            predefined: Object.entries(PREDEFINED_FINANCE_CATEGORIES).flatMap(
                ([type, names]) => names.map((name) => ({ type, name })),
            ),
            own,
        };
    }

    async createCategory(userId: string, dto: CreateFinanceCategoryDto) {
        const ownerId = await this.ownerId(userId);
        try {
            return await this.prisma.financeCategory.create({
                data: { ownerId, type: dto.type, name: dto.name },
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException('Ya existe una categoría con ese nombre y tipo');
            }
            throw error;
        }
    }

    private roundAmount(amount: number): number {
        return Math.round((amount + Number.EPSILON) * 100) / 100;
    }
}