import { constants } from 'fs';
import { lstat, mkdir, open, unlink } from 'fs/promises';
import { extname, resolve } from 'path';
import { PoolConnection, RowDataPacket as Row } from 'mysql2/promise';
import { EXTERNAL_PRODUCTION_SUPPORT_DIR } from '../../uploads-path';
import { BudgetError, MODULE_ID } from './impresos.repository';
import { writeOne } from './operations';

export const maxSize = 10 * 1024 * 1024;
export type Upload = {originalname:string; mimetype:string; buffer:Buffer};
const missing = 'Soporte no encontrado.';
const invalid = 'Archivo no válido. Selecciona un formato permitido de hasta 10 MB.';
const newRoot = resolve(EXTERNAL_PRODUCTION_SUPPORT_DIR);

function filename(value:unknown) {
  if (typeof value!=='string' || !value.trim() || /[\\/:\x00-\x1f\x7f]|[. ]$/.test(value) ||
      /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(value)) throw new BudgetError('Nombre de archivo no válido.');
  return value;
}

// Check directory entries, not just the common ZIP or compound-file signature.
function officePackage(bytes:Buffer,part:string) {
  const end = bytes.lastIndexOf(Buffer.from('504b0506','hex'));
  if (end<0 || end+22>bytes.length || bytes.readUInt32LE(0)!==0x04034b50) return false;
  let offset = bytes.readUInt32LE(end+16);
  const names = new Set<string>();
  while (offset+46<=end && bytes.readUInt32LE(offset)===0x02014b50) {
    const length = bytes.readUInt16LE(offset+28);
    const name = bytes.toString('utf8',offset+46,offset+46+length);
    const local = bytes.readUInt32LE(offset+42);
    if (local+30+length>offset || bytes.readUInt32LE(local)!==0x04034b50 ||
        bytes.toString('utf8',local+30,local+30+length)!==name || /vbaProject\.bin$/i.test(name)) return false;
    if (bytes.readUInt32LE(offset+24)>0) names.add(name);
    offset += 46+length+bytes.readUInt16LE(offset+30)+bytes.readUInt16LE(offset+32);
  }
  return offset===end && names.has('[Content_Types].xml') && names.has(part);
}

function compound(bytes:Buffer,names:string[]) {
  if (bytes.length<1024 || bytes.subarray(0,8).toString('hex')!=='d0cf11e0a1b11ae1') return false;
  for (let pos=512;pos+128<=bytes.length;pos+=128) {
    const length = bytes.readUInt16LE(pos+64);
    if (bytes[pos+66]===2 && length>=2 && length<=64 && names.includes(bytes.toString('utf16le',pos,pos+length-2))) return true;
  }
  return false;
}

function matches(file:Upload,name:string) {
  const b = file.buffer;
  const type = file.mimetype;
  if (!Buffer.isBuffer(b) || b.length<10 || b.length>maxSize) return false;
  const start = b.toString('latin1',0,12);
  switch (extname(name).toLowerCase()) {
    case '.pdf': return type==='application/pdf' && /^%PDF-\d\.\d/.test(start) && b.subarray(-1024).includes('%%EOF');
    case '.jpg': case '.jpeg': return type==='image/jpeg' && start.startsWith('\xff\xd8\xff') && b.includes(Buffer.from([255,217]));
    case '.png': return type==='image/png' && start.startsWith('\x89PNG\r\n\x1a\n') && b.includes('IHDR') && b.includes('IEND');
    case '.webp': return type==='image/webp' && start.startsWith('RIFF') && start.endsWith('WEBP') && b.toString('latin1',12,15)==='VP8';
    case '.gif': return type==='image/gif' && /^GIF8[79]a/.test(start) && b.includes(0x3b);
    case '.doc': return type==='application/msword' && compound(b,['WordDocument']);
    case '.xls': return type==='application/vnd.ms-excel' && compound(b,['Workbook','Book']);
    case '.docx': return type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document' && officePackage(b,'word/document.xml');
    case '.xlsx': return type==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' && officePackage(b,'xl/workbook.xml');
    default: return false;
  }
}

async function directory(root:string,id:number,create:boolean) {
  let path = root;
  for (const segment of ['',String(MODULE_ID),String(id)]) {
    path = resolve(path,segment);
    if (create) await mkdir(path,{recursive:true,mode:0o700});
    if (!(await lstat(path)).isDirectory()) throw new BudgetError(missing);
  }
  return path;
}

async function download(id:number,name:string) {
  for (const root of [newRoot,EXTERNAL_PRODUCTION_SUPPORT_DIR]) {
    try {
      const path = resolve(await directory(root,id,false),name);
      if (!(await lstat(path)).isFile()) throw new BudgetError(missing);
      const handle = await open(path,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.nlink!==1) throw new BudgetError(missing);
        return await handle.readFile();
      } finally { await handle.close(); }
    } catch (error) {
      if (error.code!=='ENOENT') throw new BudgetError(missing);
    }
  }
  throw new BudgetError(missing);
}

export class SupportRequest {
  private created:string;

  async rollback() {
    if (this.created) await unlink(this.created);
  }

  async process(c:PoolConnection,id:number,action:string,input:Upload|string,permissions:Set<string>,cancelled:boolean) {
    if (!permissions.has('support') || (cancelled && action==='support-upload')) throw new BudgetError('Acceso denegado.');
    const [attachments] = await c.execute<Row[]>(`SELECT nombre,fecha FROM sys_adjunto_ppto
      WHERE ppto=? AND modulo=? ORDER BY fecha DESC,nombre`,[id,MODULE_ID]);
    if (action==='support') return {attachments,upload:!cancelled && permissions.has('support-upload'),
      download:permissions.has('support-download')};
    if (action==='support-download') {
      const name = filename(input);
      if (!attachments.some(item=>item.nombre===name)) throw new BudgetError(missing);
      return download(id,name);
    }
    if (action!=='support-upload' || !input || typeof input==='string') throw new BudgetError(invalid);
    const name = filename(input.originalname);
    if (!matches(input,name)) throw new BudgetError(invalid);
    if (attachments.some(item=>item.nombre===name)) throw new BudgetError('Ya existe un soporte con ese nombre.');
    const path = resolve(await directory(newRoot,id,true),name);
    const handle = await open(path,'wx',0o600);
    this.created = path;
    try { await handle.writeFile(input.buffer); }
    finally { await handle.close(); }
    await writeOne(c,'INSERT INTO sys_adjunto_ppto (nombre,ppto,modulo,fecha) VALUES (?,?,?,CURDATE())',[name,id,MODULE_ID]);
    return {filename:name};
  }
}
