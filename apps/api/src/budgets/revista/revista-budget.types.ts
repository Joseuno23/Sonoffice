import { RowDataPacket } from 'mysql2';

export const REVISTA_BUDGET_TYPE = 3;
export const REVISTA_BUDGET_DOCUMENT = 'revista';
export const REVISTA_BUDGET_MODULE = 3;
export const REVISTA_STATUS = { active: 1, printed: 5, creditNote: 47, cancelled: 9999 } as const;
export interface ApiResponse<T = unknown> { success: boolean; data: T | null; message: string | null; errorCode?: string; }
export interface OptionRow extends RowDataPacket { id: number; label: string; }
export interface DetailRow extends RowDataPacket { id:number; titulo:string|null; tintaId:number|null; posicion:string|null; fechas:string|null; numAvisos:number|null; frecuencia:string|null; tarifa:number|null; valor:number|null; observacion:string|null; detalle:string|null; descuento:number|null; total:number|null; tamano:string|null; tipo:number|null; unidad:string|null; idCopy:number|null; ordenCosto:number|null; valorAsignadoOc:number|null; }
export interface BudgetPayload { idCliente?:unknown; idProveedor?:unknown; idCampana?:unknown; idProducto?:unknown; idServicio?:unknown; contrato?:unknown; medio?:unknown; ordenCliente?:unknown; cotizacion?:unknown; observacion?:unknown; ordenObservacion?:unknown; descuento?:unknown; iva?:unknown; spa?:unknown; ivaSpa?:unknown; }
export interface DetailPayload { palabras?:unknown; numAvisos?:unknown; seccion?:unknown; titulo?:unknown; foto?:unknown; valorFoto?:unknown; negrilla?:unknown; valorNegrilla?:unknown; mayuscula?:unknown; valorMayuscula?:unknown; tarifa?:unknown; detalle?:unknown; fondoColor?:unknown; valorFondoColor?:unknown; logoGrande?:unknown; valorLogoGrande?:unknown; descripcionLogoGrande?:unknown; logoPequeno?:unknown; valorLogoPequeno?:unknown; descripcionLogoPequeno?:unknown; fechas?:unknown; valor?:unknown; total?:unknown; publica?:unknown; unidad?:unknown; }
