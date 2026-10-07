import { PrismaPg } from '@prisma/adapter-pg';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { env } from '../../config/env.config';
import { PrismaClient } from '../../generated/prisma/client';

// Prisma 7 (generator "prisma-client") ya no acepta la datasource url
// implícita: hay que pasarle un driver adapter explícito.
// https://pris.ly/d/driver-adapters
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: env.databaseUrl }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
