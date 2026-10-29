import { Module } from '@nestjs/common';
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
import { ChatModule } from './modules/chat/chat.module';
import { AchievementsModule } from './modules/achievements/achievements.module';
import { FarmSettingsModule } from './modules/farm-settings/farm-settings.module';

@Module({
  imports: [PrismaModule, MailModule, AuthModule, HerdModule, CorralModule, ActivityModule, DashboardModule, UsersModule, LivestockRecordsModule, ReportsModule, BillingModule, NoveltyModule, ChatModule, AchievementsModule, FarmSettingsModule],
import { NotificationModule } from './modules/notification/notification.module';

@Module({
  imports: [PrismaModule, MailModule, AuthModule, HerdModule, CorralModule, ActivityModule, DashboardModule, UsersModule, LivestockRecordsModule, ReportsModule, NoveltyModule, NotificationModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
