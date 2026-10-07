import { IsString } from 'class-validator';

export class CancelResetDto {
  @IsString()
  token!: string;
}
