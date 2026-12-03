import { post } from '@/lib/api/client';
import { ENDPOINTS as E } from '@/lib/api/endpoints';
import type { MigrationBatch, MigrationFile, MigrationOptions, MigrationPreview } from '@/types/migration';

export const migrationService = {
  preview: (files: MigrationFile[], options: MigrationOptions) => post<MigrationPreview>(E.migration.greythrPreview, { files, options }),
  importBatch: (files: MigrationFile[], options: MigrationOptions, phase: MigrationBatch['phase'], start: number, size: number) =>
    post<MigrationBatch>(E.migration.greythrImport, { files, options, phase, start, size }),
};
