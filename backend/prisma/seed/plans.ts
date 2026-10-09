import { PlanFeature } from '../../src/generated/prisma/enums';

export type PlanSeed = {
  key: string;
  name: string;
  description: string;
  monthPrice: number;
  yearPrice: number;
  maxAnimals: number | null;
  maxUsers: number | null;
  maxCorrals: number | null;
  maxAiMessages: number;
  features: PlanFeature[];
  sortOrder: number;
  stripeMonthPriceKey: string | null;
  stripeYearPriceKey: string | null;
};

export const plans: PlanSeed[] = [
  {
    key: 'esencial',
    name: 'Esencial',
    description: 'Para el pequeño productor que empieza a organizar su operación.',
    monthPrice: 0,
    yearPrice: 0,
    maxAnimals: 50,
    maxUsers: 5,
    maxCorrals: 5,
    maxAiMessages: 20,
    features: [],
    sortOrder: 1,
    stripeMonthPriceKey: null,
    stripeYearPriceKey: null,
  },
  {
    key: 'productor',
    name: 'Productor',
    description: 'Para la granja familiar en crecimiento.',
    monthPrice: 9,
    yearPrice: 90,
    maxAnimals: 300,
    maxUsers: 10,
    maxCorrals: 20,
    maxAiMessages: 100,
    features: [PlanFeature.OFFLINE, PlanFeature.REPRODUCTION, PlanFeature.TASKS],
    sortOrder: 2,
    stripeMonthPriceKey: 'productor_monthly',
    stripeYearPriceKey: 'productor_yearly',
  },
  {
    key: 'estancia',
    name: 'Estancia',
    description: 'Para estancias medianas con equipo de trabajo.',
    monthPrice: 25,
    yearPrice: 250,
    maxAnimals: 1500,
    maxUsers: 15,
    maxCorrals: 60,
    maxAiMessages: 500,
    features: [PlanFeature.OFFLINE, PlanFeature.REPRODUCTION, PlanFeature.TASKS, PlanFeature.FINANCE],
    sortOrder: 3,
    stripeMonthPriceKey: 'estancia_monthly',
    stripeYearPriceKey: 'estancia_yearly',
  },
  {
    key: 'empresa',
    name: 'Empresa Ganadera',
    description: 'Para empresas con varias estancias o asociaciones.',
    monthPrice: 59,
    yearPrice: 590,
    maxAnimals: null,
    maxUsers: null,
    maxCorrals: null,
    maxAiMessages: 2000,
    features: [PlanFeature.OFFLINE, PlanFeature.REPRODUCTION, PlanFeature.TASKS, PlanFeature.FINANCE],
    sortOrder: 4,
    stripeMonthPriceKey: 'empresa_monthly',
    stripeYearPriceKey: 'empresa_yearly',
  },
];
