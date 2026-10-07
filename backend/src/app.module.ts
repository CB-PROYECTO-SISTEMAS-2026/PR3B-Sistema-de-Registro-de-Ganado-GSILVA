import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MailModule } from './common/mail/mail.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { CorralModule } from './modules/corral/corral.module';
import { HerdModule } from './modules/herd/herd.module';

@Module({
  imports: [PrismaModule, MailModule, AuthModule, HerdModule, CorralModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
