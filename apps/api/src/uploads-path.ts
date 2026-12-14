import { basename, dirname, resolve } from 'path';

function resolveUploadsDir() {
  if (process.env.UPLOADS_DIR) return resolve(process.env.UPLOADS_DIR);

  const cwd = process.cwd();
  const runningFromApiWorkspace = basename(cwd) === 'api' && basename(dirname(cwd)) === 'apps';

  return resolve(cwd, runningFromApiWorkspace ? '../../uploads' : 'uploads');
}

export const UPLOADS_DIR = resolveUploadsDir();
export const AVATARS_DIR = resolve(UPLOADS_DIR, 'avatars');
export const AVISOS_SUPPORT_DIR = resolve(UPLOADS_DIR, 'presupuestos', '1');
export const CLASIFICADOS_SUPPORT_DIR = resolve(UPLOADS_DIR, 'presupuestos', '2');

function resolveLegacySupportDir() {
  if (process.env.EXTERNAL_PRODUCTION_SUPPORT_DIR) return resolve(process.env.EXTERNAL_PRODUCTION_SUPPORT_DIR);

  const cwd = process.cwd();
  const runningFromApiWorkspace = basename(cwd) === 'api' && basename(dirname(cwd)) === 'apps';

  return resolve(cwd, runningFromApiWorkspace ? '../../Erp/Adjuntos/Support' : 'Erp/Adjuntos/Support');
}

export const EXTERNAL_PRODUCTION_SUPPORT_DIR = resolveLegacySupportDir();
export const INTERNAL_PRODUCTION_SUPPORT_DIR = resolveLegacySupportDir();
