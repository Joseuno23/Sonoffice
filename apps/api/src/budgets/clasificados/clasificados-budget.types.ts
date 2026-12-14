import { RowDataPacket } from 'mysql2';

export const CLASIFICADOS_BUDGET_TYPE = 2;
export const CLASIFICADOS_BUDGET_DOCUMENT = 'clasificado';
export const CLASIFICADOS_BUDGET_MODULE = 2;
export const CLASIFICADOS_STATUS = { active: 1, printed: 5, creditNote: 47, cancelled: 9999 } as const;
export interface ApiResponse<T = unknown> { success: boolean; data: T | null; message: string | null; errorCode?: string; }
export interface OptionRow extends RowDataPacket { id: number; label: string; }
export interface DetailRow extends RowDataPacket { id:number; palabras:number|null; numAvisos:number|null; seccion:string|null; titulo:string|null; foto:number|null; valorFoto:number|null; negrilla:number|null; valorNegrilla:number|null; mayuscula:number|null; valorMayuscula:number|null; tarifa:number|null; detalle:string|null; fondoColor:number|null; valorFondoColor:number|null; logoGrande:number|null; valorLogoGrande:number|null; descripcionLogoGrande:string|null; logoPequeno:number|null; valorLogoPequeno:number|null; descripcionLogoPequeno:string|null; fechas:string|null; valor:number|null; total:number|null; publica:number|null; unidad:number|null; idCopy:number|null; ordenCosto:number|null; valorAsignadoOc:number|null; }
export interface BudgetPayload { idCliente?:unknown; idProveedor?:unknown; idCampana?:unknown; idProducto?:unknown; idServicio?:unknown; contrato?:unknown; medio?:unknown; ordenCliente?:unknown; cotizacion?:unknown; observacion?:unknown; ordenObservacion?:unknown; descuento?:unknown; iva?:unknown; spa?:unknown; ivaSpa?:unknown; }
export interface DetailPayload { palabras?:unknown; numAvisos?:unknown; seccion?:unknown; titulo?:unknown; foto?:unknown; valorFoto?:unknown; negrilla?:unknown; valorNegrilla?:unknown; mayuscula?:unknown; valorMayuscula?:unknown; tarifa?:unknown; detalle?:unknown; fondoColor?:unknown; valorFondoColor?:unknown; logoGrande?:unknown; valorLogoGrande?:unknown; descripcionLogoGrande?:unknown; logoPequeno?:unknown; valorLogoPequeno?:unknown; descripcionLogoPequeno?:unknown; fechas?:unknown; valor?:unknown; total?:unknown; publica?:unknown; unidad?:unknown; }
