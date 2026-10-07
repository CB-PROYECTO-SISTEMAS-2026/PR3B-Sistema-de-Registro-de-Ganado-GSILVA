import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../permissions/permissions';

export const REQUIRE_PERMISSION_KEY = 'require_permission';

export const RequirePermission = (...permissions: Permission[]) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, permissions);
