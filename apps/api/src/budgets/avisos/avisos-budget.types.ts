import { RowDataPacket } from 'mysql2';

export const AVISOS_BUDGET_TYPE = 1;
export const AVISOS_BUDGET_DOCUMENT = 'aviso';
export const AVISOS_BUDGET_MODULE = 1;

export const AVISOS_BUDGET_STATUS = {
  active: 1,
  printed: 5,
  creditNote: 47,
  cancelled: 9999,
} as const;

export const AVISOS_BUDGET_BLOCKED_STATUSES = [4, 38, 7] as const;

export interface AvisosBudgetTaxConfiguration {
  iva: number;
  spa: number;
  ivaSpa: number;
  specialSpa: number;
}

export interface AvisosBudgetConfiguration extends AvisosBudgetTaxConfiguration {
  budgetType: typeof AVISOS_BUDGET_TYPE;
  documentType: typeof AVISOS_BUDGET_DOCUMENT;
  module: typeof AVISOS_BUDGET_MODULE;
  specialSpaClientId: number | null;
  specialSpaServiceIds: number[];
}

export interface AvisosBudgetHeaderContract extends RowDataPacket {
  id: number;
  idCliente: number | null;
  idProveedor: number | null;
  idCampana: number | null;
  idProducto: number | null;
  idServicio: number | null;
  contrato: number | string | null;
  medio: number | null;
  ordenCliente: string | null;
  cotizacion: string | null;
  observacion: string | null;
  fecha: Date | string | null;
  /** Legacy `psav_fechafactprov`; kept separate from `psav_fechfact`. */
  fechaFacturacionProveedor: Date | string | null;
  /** Legacy `psav_fechfact`; its business meaning is not inferred here. */
  fechaFacturacion: Date | string | null;
  estado: number | null;
  numImpresiones: number | null;
  cargado: number | null;
  descuento: number | null;
  iva: number | null;
  spa: number | null;
  ivaSpa: number | null;
  valor: number | null;
  total: number | null;
  incentivoXServicio: number | null;
}

export interface AvisosBudgetDetailContract extends RowDataPacket {
  id: number;
  numColumnas: number | null;
  numCentimetros: number | null;
  numAvisos: number | null;
  fechaInsercion: Date | string | null;
  titulo: string | null;
  tinta: number | null;
  tarifa: number | null;
  tarifaAviso: number | null;
  posicion: string | null;
  numDias: number | null;
  valor: number | null;
  detalle: string | null;
  pagina: number | null;
  total: number | null;
  tamano: string | null;
  tipo: string | null;
  unidad: string | null;
  idCopy: number | null;
  ordenCosto: number | null;
  valorAsignadoOc: number | null;
}

export interface ApiResponse<T = unknown> { success: boolean; data: T | null; message: string | null; errorCode?: string; }
export interface AvisosListQuery { page?: unknown; pageSize?: unknown; search?: unknown; estado?: unknown; }
export interface AvisosBudgetPayload {
  idCliente?: unknown; idProveedor?: unknown; idCampana?: unknown; idProducto?: unknown;
  idServicio?: unknown; contrato?: unknown; medio?: unknown; ordenCliente?: unknown;
  cotizacion?: unknown; observacion?: unknown; ordenObservacion?: unknown;
  fechaFacturacionProveedor?: unknown; fechaFacturacion?: unknown; descuento?: unknown;
  iva?: unknown; spa?: unknown; ivaSpa?: unknown; cargado?: unknown;
}
export interface AvisosDetailPayload {
  numColumnas?: unknown; numCentimetros?: unknown; numAvisos?: unknown; fechaInsercion?: unknown;
  titulo?: unknown; tinta?: unknown; tarifa?: unknown; tarifaAviso?: unknown; posicion?: unknown;
  numDias?: unknown; valor?: unknown; detalle?: unknown; pagina?: unknown; total?: unknown;
  tamano?: unknown; tipo?: unknown; unidad?: unknown; idCopy?: unknown; ordenCosto?: unknown;
  valorAsignadoOc?: unknown;
}
export interface AvisosCostOrderPayload extends AvisosDetailPayload { orderId?: unknown; orderDetailId?: unknown; assigned?: unknown; pageEnabled?: unknown; }
export interface AvisosOptionRow extends RowDataPacket { id: number; label: string; }
export interface AvisosOrderRow extends RowDataPacket { id: number; fecha: Date|string|null; fechaImp: Date|string|null; proveedor: string|null; observacion: string|null; numImpresiones: number|null; }
