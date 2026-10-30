warning: in the working copy of 'backend/prisma/schema.prisma', LF will be replaced by CRLF the next time Git touches it
[1mdiff --git a/backend/prisma/schema.prisma b/backend/prisma/schema.prisma[m
[1mindex 26e619e..0c54970 100644[m
[1m--- a/backend/prisma/schema.prisma[m
[1m+++ b/backend/prisma/schema.prisma[m
[36m@@ -79,18 +79,18 @@[m [mmodel Animal {[m
 }[m
 [m
 model Corral {[m
[31m-  id           String           @id @default(uuid()) @db.Uuid[m
[31m-  name         String[m
[31m-  size         Float            @default(0)[m
[31m-  capacity     Int[m
[31m-  status       Status           @default(ACTIVE)[m
[31m-  registerDate DateTime         @default(now())[m
[31m-  lastUpdate   DateTime         @updatedAt[m
[31m-  userId       String           @db.Uuid[m
[31m-  Activity     Activity[][m
[31m-  ActivityCorral ActivityCorral[][m
[31m-  Animal       Animal[][m
[31m-  User         User             @relation(fields: [userId], references: [id])[m
[32m+[m[32m  id                  String           @id @default(uuid()) @db.Uuid[m
[32m+[m[32m  name                String[m
[32m+[m[32m  size                Float            @default(0)[m
[32m+[m[32m  capacity            Int[m
[32m+[m[32m  status              Status           @default(ACTIVE)[m
[32m+[m[32m  registerDate        DateTime         @default(now())[m
[32m+[m[32m  lastUpdate          DateTime         @updatedAt[m
[32m+[m[32m  userId              String           @db.Uuid[m
[32m+[m[32m  Activity            Activity[][m
[32m+[m[32m  ActivityCorral      ActivityCorral[][m
[32m+[m[32m  Animal              Animal[][m
[32m+[m[32m  User                User             @relation(fields: [userId], references: [id])[m
   TransfersTo         Transfer[]       @relation("TransferCorralTo")[m
   TransferDetailsFrom TransferDetail[] @relation("TransferDetailCorralFrom")[m
 }[m
[36m@@ -138,23 +138,23 @@[m [mmodel PasswordResetToken {[m
 }[m
 [m
 model User {[m
[31m-  id                                    String           @id @default(uuid()) @db.Uuid[m
[32m+[m[32m  id                                    String             @id @default(uuid()) @db.Uuid[m
   firstName                             String[m
   secondName                            String?[m
   lastName                              String[m
[31m-  email                                 String           @unique[m
[32m+[m[32m  email                                 String             @unique[m
   password                              String[m
[31m-  role                                  UserRole         @default(WORKER)[m
[31m-  status                                Status           @default(ACTIVE)[m
[31m-  registerDate                          DateTime         @default(now())[m
[31m-  updateDate                            DateTime         @updatedAt[m
[31m-  userId                                String?          @db.Uuid[m
[31m-  Activity_Activity_responsibleIdToUser Activity[]       @relation("Activity_responsibleIdToUser")[m
[31m-  Activity_Activity_userIdToUser        Activity[]       @relation("Activity_userIdToUser")[m
[32m+[m[32m  role                                  UserRole           @default(WORKER)[m
[32m+[m[32m  status                                Status             @default(ACTIVE)[m
[32m+[m[32m  registerDate                          DateTime           @default(now())[m
[32m+[m[32m  updateDate                            DateTime           @updatedAt[m
[32m+[m[32m  userId                                String?            @db.Uuid[m
[32m+[m[32m  Activity_Activity_responsibleIdToUser Activity[]         @relation("Activity_responsibleIdToUser")[m
[32m+[m[32m  Activity_Activity_userIdToUser        Activity[]         @relation("Activity_userIdToUser")[m
   Animal                                Animal[][m
   Corral                                Corral[][m
[31m-  User                                  User?            @relation("UserToUser", fields: [userId], references: [id])[m
[31m-  other_User                            User[]           @relation("UserToUser")[m
[32m+[m[32m  User                                  User?              @relation("UserToUser", fields: [userId], references: [id])[m
[32m+[m[32m  other_User                            User[]             @relation("UserToUser")[m
   Vaccines                              Vaccine[][m
   Vaccinations                          Vaccination[][m
   Weightings                            Weighting[][m
[36m@@ -162,16 +162,16 @@[m [mmodel User {[m
   Calvings                              Calving[][m
   PregnancyChecks                       PregnancyCheck[][m
   PregnancyLosses                       PregnancyLoss[][m
[31m-  ReportsUploaded                       Report[]         @relation("ReportUploader")[m
[31m-  ReportsOwned                          Report[]         @relation("ReportOwner")[m
[31m-  appliedVaccines                       VaccineType[]    @default([])[m
[31m-  customRoleId                          String?          @db.Uuid[m
[31m-  CustomRole                            CustomRole?      @relation(fields: [customRoleId], references: [id], onDelete: SetNull)[m
[31m-  customRolesOwned                      CustomRole[]     @relation("CustomRoleOwner")[m
[32m+[m[32m  ReportsUploaded                       Report[]           @relation("ReportUploader")[m
[32m+[m[32m  ReportsOwned                          Report[]           @relation("ReportOwner")[m
[32m+[m[32m  appliedVaccines                       VaccineType[]      @default([])[m
[32m+[m[32m  customRoleId                          String?            @db.Uuid[m
[32m+[m[32m  CustomRole                            CustomRole?        @relation(fields: [customRoleId], references: [id], onDelete: SetNull)[m
[32m+[m[32m  customRolesOwned                      CustomRole[]       @relation("CustomRoleOwner")[m
   Death                                 Death[][m
   Transfer                              Transfer[][m
[31m-  NoveltyAuthor                         Novelty[]        @relation("NoveltyAuthor")[m
[31m-  NoveltyOwner                          Novelty[]        @relation("NoveltyOwner")[m
[32m+[m[32m  NoveltyAuthor                         Novelty[]          @relation("NoveltyAuthor")[m
[32m+[m[32m  NoveltyOwner                          Novelty[]          @relation("NoveltyOwner")[m
   UserSubscriptions                     UserSubscription[] @relation("UserSubscriptionOwner")[m
   CurrentSubscription                   UserSubscription?  @relation("UserCurrentSubscription")[m
   Payments                              Payment[][m
[36m@@ -179,6 +179,8 @@[m [mmodel User {[m
   ChatConversationsAuthored             ChatConversation[] @relation("ChatConversationAuthor")[m
   ChatMessagesOwned                     ChatMessage[]      @relation("ChatMessageOwner")[m
   FarmSettings                          FarmSettings?[m
[32m+[m[32m  NotificationsReceived                 Notification[]     @relation("NotificationUser")[m
[32m+[m[32m  NotificationsSent                     Notification[]     @relation("NotificationActor")[m
 }[m
 [m
 model FarmSettings {[m
[36m@@ -387,6 +389,43 @@[m [mmodel Report {[m
   @@index([uploadedById, registerDate])[m
 }[m
 [m
[32m+[m[32mmodel Novelty {[m
[32m+[m[32m  id            String         @id @default(uuid()) @db.Uuid[m
[32m+[m[32m  title         String[m
[32m+[m[32m  description   String?[m
[32m+[m[32m  type          NoveltyType[m
[32m+[m[32m  location      String?[m
[32m+[m[32m  registerDate  DateTime       @default(now())[m
[32m+[m[32m  updateDate    DateTime       @updatedAt[m
[32m+[m[32m  userId        String         @db.Uuid[m
[32m+[m[32m  ownerId       String         @db.Uuid[m
[32m+[m[32m  User          User           @relation("NoveltyAuthor", fields: [userId], references: [id], onDelete: Restrict)[m
[32m+[m[32m  Owner         User           @relation("NoveltyOwner", fields: [ownerId], references: [id], onDelete: Restrict)[m
[32m+[m[32m  Notifications Notification[][m
[32m+[m
[32m+[m[32m  @@index([ownerId, registerDate])[m
[32m+[m[32m  @@index([userId, registerDate])[m
[32m+[m[32m}[m
[32m+[m
[32m+[m[32mmodel Notification {[m
[32m+[m[32m  id        String           @id @default(uuid()) @db.Uuid[m
[32m+[m[32m  userId    String           @db.Uuid[m
[32m+[m[32m  actorId   String?          @db.Uuid[m
[32m+[m[32m  noveltyId String?          @db.Uuid[m
[32m+[m[32m  type      NotificationType[m
[32m+[m[32m  title     String[m
[32m+[m[32m  message   String[m
[32m+[m[32m  isRead    Boolean          @default(false)[m
[32m+[m[32m  createdAt DateTime         @default(now())[m
[32m+[m[32m  updatedAt DateTime         @updatedAt[m
[32m+[m[32m  User      User             @relation("NotificationUser", fields: [userId], references: [id], onDelete: Cascade)[m
[32m+[m[32m  Actor     User?            @relation("NotificationActor", fields: [actorId], references: [id], onDelete: SetNull)[m
[32m+[m[32m  Novelty   Novelty?         @relation(fields: [noveltyId], references: [id], onDelete: SetNull)[m
[32m+[m
[32m+[m[32m  @@index([userId, isRead, createdAt])[m
[32m+[m[32m  @@index([userId, createdAt])[m
[32m+[m[32m}[m
[32m+[m
 model RolePermission {[m
   id         String     @id @default(uuid()) @db.Uuid[m
   roleId     String     @db.Uuid[m
[36m@@ -588,23 +627,6 @@[m [menum AnimalGender {[m
   FEMALE[m
 }[m
 [m
[31m-model Novelty {[m
[31m-  id           String      @id @default(uuid()) @db.Uuid[m
[31m-  title        String[m
[31m-  description  String?[m
[31m-  type         NoveltyType[m
[31m-  location     String?[m
[31m-  registerDate DateTime    @default(now())[m
[31m-  updateDate   DateTime    @updatedAt[m
[31m-  userId       String      @db.Uuid[m
[31m-  ownerId      String      @db.Uuid[m
[31m-  User         User        @relation("NoveltyAuthor", fields: [userId], references: [id], onDelete: Restrict)[m
[31m-  Owner        User        @relation("NoveltyOwner", fields: [ownerId], references: [id], onDelete: Restrict)[m
[31m-[m
[31m-  @@index([ownerId, registerDate])[m
[31m-  @@index([userId, registerDate])[m
[31m-}[m
[31m-[m
 model Death {[m
   id           String   @id @default(uuid()) @db.Uuid[m
   animalId     String   @unique @db.Uuid[m
[36m@@ -684,3 +706,8 @@[m [menum ChatMessageRole {[m
   ASSISTANT[m
   TOOL[m
 }[m
[32m+[m
[32m+[m[32menum NotificationType {[m
[32m+[m[32m  NOVEDAD[m
[32m+[m[32m  SISTEMA[m
[32m+[m[32m}[m
