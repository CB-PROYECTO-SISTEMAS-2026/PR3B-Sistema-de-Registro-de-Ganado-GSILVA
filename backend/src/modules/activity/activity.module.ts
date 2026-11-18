import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notification/notification.module';
import { ActivityController } from './activity.controller';
import { ActivityService } from './activity.service';

@Module({ imports: [AuthModule, NotificationModule], controllers: [ActivityController], providers: [ActivityService] })
export class ActivityModule { }
