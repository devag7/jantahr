import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsBoolean, IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class SheetFileDto {
  @IsIn(['employees', 'salary', 'leave']) kind: 'employees' | 'salary' | 'leave';
  @IsString() @MaxLength(200) fileName: string;
  /** The file's bytes, base64 encoded (.xlsx or .csv). */
  @IsString() @MaxLength(4_000_000) contentBase64: string; // all files together stay under 4 MB of base64 (Vercel takes 4.5 MB bodies)
  /** Column mapping corrections: JantaHR field -> header in this file ('' = do not use the field). */
  @IsOptional() @IsObject() mapping?: Record<string, string>;
}

export class GreythrOptionsDto {
  @IsOptional() @IsString() salaryStructureId?: string;
  @IsOptional() @IsDateString() salaryEffectiveFrom?: string;
  @IsOptional() @IsIn(['annual', 'monthly']) ctcPeriod?: 'annual' | 'monthly';
  /** greytHR leave name or column -> JantaHR leave type id ('' = ignore it). */
  @IsOptional() @IsObject() leaveTypeMap?: Record<string, string>;
  /** Email each new person a temporary password now. Off by default: people can sign in with Google or an email link. */
  @IsOptional() @IsBoolean() sendWelcomeEmail?: boolean;
}

export class GreythrPreviewDto {
  @ValidateNested({ each: true }) @Type(() => SheetFileDto) @ArrayMinSize(1) @ArrayMaxSize(3) files: SheetFileDto[];
  @IsOptional() @ValidateNested() @Type(() => GreythrOptionsDto) options?: GreythrOptionsDto;
}

export class GreythrImportDto extends GreythrPreviewDto {
  /** 'employees' creates or updates people (and departments, designations); 'links' then sets managers, salaries and leave balances. */
  @IsIn(['employees', 'links']) phase: 'employees' | 'links';
  @Type(() => Number) @IsInt() @Min(0) start: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(25) size: number;
}
