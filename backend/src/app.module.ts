import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PartnerReadOnlyInterceptor } from './common/interceptors/partner-read-only.interceptor';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MailModule } from './common/mail/mail.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { CorralModule } from './modules/corral/corral.module';
import { HerdModule } from './modules/herd/herd.module';
import { ActivityModule } from './modules/activity/activity.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UsersModule } from './modules/users/users.module';
import { LivestockRecordsModule } from './modules/livestock-records/livestock-records.module';
import { ReportsModule } from './modules/reports/reports.module';
import { BillingModule } from './modules/billing/billing.module';
import { NoveltyModule } from './modules/novelty/novelty.module';
import { NotificationModule } from './modules/notification/notification.module';
import { ChatModule } from './modules/chat/chat.module';
import { AchievementsModule } from './modules/achievements/achievements.module';
import { FarmSettingsModule } from './modules/farm-settings/farm-settings.module';
import { FinanceModule } from './modules/finance/finance.module';

@Module({
  imports: [
    PrismaModule,
    MailModule,
    AuthModule,
    HerdModule,
    CorralModule,
    ActivityModule,
    DashboardModule,
    UsersModule,
    LivestockRecordsModule,
    ReportsModule,
    BillingModule,
    NoveltyModule,
    NotificationModule,
    ChatModule,
    AchievementsModule,
    FarmSettingsModule,
    FinanceModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_INTERCEPTOR, useClass: PartnerReadOnlyInterceptor }],
})
export class AppModule { }
