// Tiny fetch wrapper for the Node backend (proxied at /api by Vite).
const BASE = '/api';
const ASSET_ORIGIN = import.meta.env.DEV ? 'http://localhost:3001' : '';
const UNAUTHORIZED_EVENT = 'sonoffice:unauthorized';
type AvisosCostOrderPayload = { orderId: number; orderDetailId: number; assigned: number; titulo: string; unidad: number; pagina: number; tinta: number; numColumnas: number; numCentimetros: number; tamano: string; pageEnabled: boolean; posicion: string; tipo: string; tarifa: number; valor: number; numAvisos: number; fechaInsercion?: string; tarifaAviso?: number | null; numDias?: number | null; detalle?: string; idCopy?: number | null };

export class ApiError extends Error {
  status: number;

  constructor(status: number, message = 'Request failed') {
    super(message + ': ' + status);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  const normalized = path.startsWith('/') ? path : '/' + path;
  return ASSET_ORIGIN + normalized;
}

export function setAuthToken(token) {
  if (token) localStorage.setItem('son_token', token);
  else localStorage.removeItem('son_token');
}

function handleUnauthorized() {
  setAuthToken(null);
  localStorage.removeItem('son_user');
  window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
}

export function onUnauthorizedSession(handler) {
  window.addEventListener(UNAUTHORIZED_EVENT, handler);
  return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler);
}

function getAuthToken() {
  return localStorage.getItem('son_token');
}

async function req(path, options: any = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: 'Bearer ' + token } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(BASE + path, {
    ...options,
    cache: options.cache ?? 'no-store',
    headers,
  });
  if (res.status === 401) handleUnauthorized();
  if (!res.ok) throw new ApiError(res.status);
  return res.json();
}

async function reqForm(path, formData) {
  const token = getAuthToken();
  const headers = token ? { Authorization: 'Bearer ' + token } : undefined;
  const res = await fetch(BASE + path, { method: 'POST', body: formData, headers });
  if (res.status === 401) handleUnauthorized();
  if (!res.ok) throw new ApiError(res.status);
  return res.json();
}

async function reqBlob(path, options: any = {}) {
  const token = getAuthToken();
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) handleUnauthorized();
  if (!res.ok) throw new ApiError(res.status);
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return { blob: await res.blob(), filename: match?.[1] || 'reporte-ordenes-costo.csv' };
}

export const api = {
  getImpresosBudgets: (filters: Record<string,string>) => req('/budgets/impresos?' + new URLSearchParams(filters)),
  impresosOperation: (id:number,action:string,body:object) =>
    req(`/budgets/impresos/${id}/operations/${encodeURIComponent(action)}`,{method:'POST',body:JSON.stringify(body)}),
  getImpresosForm: (id?: string) => req('/budgets/impresos/' + (id ? encodeURIComponent(id) : 'new')),
  impresosDetails: (id:string,action:string,body:object={}) =>
    req(`/budgets/impresos/${encodeURIComponent(id)}/details/${encodeURIComponent(action)}`,{method:'POST',body:JSON.stringify(body)}),
  getImpresosOptions: (client: string, editing: boolean) =>
    req(`/budgets/impresos/options/${encodeURIComponent(client)}?action=${editing ? 'edit' : 'create'}`),
  saveImpresosBudget: (id: string | undefined, body: object) =>
    req('/budgets/impresos' + (id ? '/' + encodeURIComponent(id) : ''), { method:id ? 'PUT' : 'POST', body:JSON.stringify(body) }),
  getImpresosDocument: (id: string, action: 'print'|'print-order'|'support') => req(`/budgets/impresos/${encodeURIComponent(id)}/document/${action}`),
  uploadImpresosSupport: (id: string, file: File) => { const data = new FormData(); data.append('files',file); return reqForm(`/budgets/impresos/${encodeURIComponent(id)}/document/support-upload`,data); },
  downloadImpresosSupport: (id: string, filename: string) => reqBlob(`/budgets/impresos/${encodeURIComponent(id)}/document/support-download/${encodeURIComponent(filename)}`),
  printImpresosBudget: (id: string, order: boolean) => req(`/budgets/impresos/${encodeURIComponent(id)}/document/${order?'print-order':'print'}`,{method:'POST'}),
  login: (email, password) => req('/auth/login', { method: 'POST', body: JSON.stringify({ username: email, password }) }),
  changeRequiredPassword: (payload) => req('/auth/change-required-password', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (payload) => req('/auth/forgot-password', { method: 'POST', body: JSON.stringify(payload) }),
  getMenus: () => req('/menus'),
  getSystemMenus: () => req('/system/menus'),
  getSystemMenu: (id) => req('/system/menus/' + encodeURIComponent(id)),
  createSystemMenu: (payload) => req('/system/menus', { method: 'POST', body: JSON.stringify(payload) }),
  updateSystemMenu: (id, payload) => req('/system/menus/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) }),
  updateSystemMenuStatus: (id, isActive) => req('/system/menus/' + encodeURIComponent(id) + '/status', { method: 'PATCH', body: JSON.stringify({ isActive }) }),
  getSystemRoles: () => req('/system/roles'),
  getSystemRole: (id) => req('/system/roles/' + encodeURIComponent(id)),
  createSystemRole: (payload) => req('/system/roles', { method: 'POST', body: JSON.stringify(payload) }),
  updateSystemRole: (id, payload) => req('/system/roles/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) }),
  updateSystemRoleStatus: (id, isActive) => req('/system/roles/' + encodeURIComponent(id) + '/status', { method: 'PATCH', body: JSON.stringify({ isActive }) }),
  getSystemRoleMenuPermissions: (id) => req('/system/roles/' + encodeURIComponent(id) + '/menu-permissions'),
  updateSystemRoleMenuPermissions: (id, menuIds) => req('/system/roles/' + encodeURIComponent(id) + '/menu-permissions', { method: 'PUT', body: JSON.stringify({ menuIds }) }),
  getSystemRoleActionPermissions: (id) => req('/system/roles/' + encodeURIComponent(id) + '/action-permissions'),
  updateSystemRoleActionPermissions: (id, actionIds) => req('/system/roles/' + encodeURIComponent(id) + '/action-permissions', { method: 'PUT', body: JSON.stringify({ actionIds }) }),
  getSystemUsers: () => req('/system/users'),
  getSystemUser: (id) => req('/system/users/' + encodeURIComponent(id)),
  createSystemUser: (payload) => req('/system/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateSystemUser: (id, payload) => req('/system/users/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) }),
  uploadSystemUserAvatar: (id, file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return reqForm('/system/users/' + encodeURIComponent(id) + '/avatar', formData);
  },
  updateSystemUserStatus: (id, isActive) => req('/system/users/' + encodeURIComponent(id) + '/status', { method: 'PATCH', body: JSON.stringify({ isActive }) }),
  resetSystemUserPassword: (id) => req('/system/users/' + encodeURIComponent(id) + '/reset-password', { method: 'POST' }),
  getSystemUserOptions: () => req('/system/users/options'),
  getHelpdesk: () => req('/helpdesk'),
  createHelpdeskTicket: (payload, file) => {
    const formData = new FormData();
    formData.append('description', payload.description || '');
    if (file) formData.append('attachment', file);
    return reqForm('/helpdesk', formData);
  },
  resolveHelpdeskTicket: (id, payload) => req('/helpdesk/' + encodeURIComponent(id) + '/resolve', { method: 'PATCH', body: JSON.stringify(payload) }),
  rateHelpdeskTicket: (id, rating) => req('/helpdesk/' + encodeURIComponent(id) + '/rating', { method: 'POST', body: JSON.stringify({ rating }) }),
  getHelpdeskServiceTypes: () => req('/helpdesk/service-types'),
  getHelpdeskServiceDetails: (serviceType) => req('/helpdesk/service-details?serviceType=' + encodeURIComponent(serviceType || '')),
  getCostOrders: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/cost-orders' + (qs ? '?' + qs : ''));
  },
  getCostOrderDefaults: () => req('/cost-orders/defaults'),
  getCostOrderDuplicateCandidates: (search) => req('/cost-orders/duplicate-candidates' + (search ? '?search=' + encodeURIComponent(search) : '')),
  getCostOrderStatuses: () => req('/cost-orders/statuses'),
  getCostOrderClients: (search) => req('/cost-orders/clients' + (search ? '?search=' + encodeURIComponent(search) : '')),
  getCostOrderProviders: (search) => req('/cost-orders/providers' + (search ? '?search=' + encodeURIComponent(search) : '')),
  getCostOrderServices: (tipo) => req('/cost-orders/services?tipo=' + encodeURIComponent(tipo || 'I')),
  getCostOrderCampaigns: (clientId) => req('/cost-orders/campaigns?clientId=' + encodeURIComponent(clientId || '')),
  getCostOrderProducts: (clientId) => req('/cost-orders/products?clientId=' + encodeURIComponent(clientId || '')),
  createCostOrder: (payload) => req('/cost-orders', { method: 'POST', body: JSON.stringify(payload) }),
  getCostOrder: (id) => req('/cost-orders/' + encodeURIComponent(id)),
  getCostOrderFinalObservation: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/final-observation'),
  addCostOrderFinalObservation: (id, observacion) => req('/cost-orders/' + encodeURIComponent(id) + '/final-observation', { method: 'POST', body: JSON.stringify({ observacion }) }),
  getCostOrderPrintData: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/print-data'),
  printCostOrder: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/print', { method: 'POST' }),
  updateCostOrder: (id, payload) => req('/cost-orders/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  finalizeCostOrder: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/finalize', { method: 'POST' }),
  anuleCostOrder: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/anule', { method: 'POST' }),
  replaceCostOrder: (id) => req('/cost-orders/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  duplicateCostOrders: (orderIds) => req('/cost-orders/duplicate', { method: 'POST', body: JSON.stringify({ orderIds }) }),
  getCostOrderCompensateContext: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/cost-orders/compensate' + (qs ? '?' + qs : ''));
  },
  suggestCostOrderCompensation: (payload) => req('/cost-orders/compensate/suggestions', { method: 'POST', body: JSON.stringify(payload) }),
  associateCostOrderCompensation: (payload) => req('/cost-orders/compensate/associate', { method: 'POST', body: JSON.stringify(payload) }),
  reverseCostOrderCompensationAssociation: (payload) => req('/cost-orders/compensate/association/reverse', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCostOrderDetail: (id, detailId) => req('/cost-orders/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getCostOrderBudgetLines: (id, tipo, ppto) => req('/cost-orders/' + encodeURIComponent(id) + '/budget-lines?tipo=' + encodeURIComponent(tipo || '') + '&ppto=' + encodeURIComponent(ppto || '')),
  getCostOrderBudgetLinesForCreate: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/cost-orders/budget-lines' + (qs ? '?' + qs : ''));
  },
  attachCostOrderBudgetLine: (id, payload) => req('/cost-orders/' + encodeURIComponent(id) + '/budget-lines', { method: 'POST', body: JSON.stringify(payload) }),
  getExpenseOrders: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/expense-orders' + (qs ? '?' + qs : ''));
  },
  getExpenseOrderStatuses: () => req('/expense-orders/statuses'),
  getExpenseOrderProviders: (search) => req('/expense-orders/providers' + (search ? '?search=' + encodeURIComponent(search) : '')),
  getExpenseOrderDefaults: () => req('/expense-orders/defaults'),
  createExpenseOrder: (payload) => req('/expense-orders', { method: 'POST', body: JSON.stringify(payload) }),
  getExpenseOrder: (id) => req('/expense-orders/' + encodeURIComponent(id)),
  updateExpenseOrder: (id, payload) => req('/expense-orders/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  getExpenseOrderPrintData: (id) => req('/expense-orders/' + encodeURIComponent(id) + '/print-data'),
  printExpenseOrder: (id) => req('/expense-orders/' + encodeURIComponent(id) + '/print', { method: 'POST' }),
  approveExpenseOrder: (id) => req('/expense-orders/' + encodeURIComponent(id) + '/approve', { method: 'POST' }),
  approveExpenseOrdersBulk: (file) => {
    const formData = new FormData();
    formData.append('files', file);
    return reqForm('/expense-orders/approve-bulk', formData);
  },
  anuleExpenseOrder: (id) => req('/expense-orders/' + encodeURIComponent(id) + '/anule', { method: 'POST' }),
  setExpenseOrderRecurrence: (id, payload) => req('/expense-orders/' + encodeURIComponent(id) + '/recurrence', { method: 'POST', body: JSON.stringify(payload) }),
  clearExpenseOrderRecurrence: (id) => req('/expense-orders/' + encodeURIComponent(id) + '/recurrence', { method: 'DELETE' }),
  getExternalProductionBudgets: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/budgets/external-production' + (qs ? '?' + qs : ''));
  },
  getExternalProductionBudgetStatuses: () => req('/budgets/external-production/statuses'),
  getExternalProductionBudget: (id) => req('/budgets/external-production/' + encodeURIComponent(id)),
  getExternalProductionBudgetPrintData: (id, options: { order?: boolean } = {}) => req('/budgets/external-production/' + encodeURIComponent(id) + '/print-data' + (options.order ? '?orden=1' : '')),
  createExternalProductionBudget: (payload) => req('/budgets/external-production', { method: 'POST', body: JSON.stringify(payload) }),
  updateExternalProductionBudget: (id, payload) => req('/budgets/external-production/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  addExternalProductionBudgetDetail: (id, payload) => req('/budgets/external-production/' + encodeURIComponent(id) + '/details', { method: 'POST', body: JSON.stringify(payload) }),
  updateExternalProductionBudgetDetail: (id, detailId, payload) => req('/budgets/external-production/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'PUT', body: JSON.stringify(payload) }),
  deleteExternalProductionBudgetDetail: (id, detailId) => req('/budgets/external-production/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getExternalProductionBudgetCostOrderDetails: (id, orderId) => req('/budgets/external-production/' + encodeURIComponent(id) + '/cost-order-details?orderId=' + encodeURIComponent(orderId || '')),
  addExternalProductionBudgetCostOrderDetail: (id, payload) => req('/budgets/external-production/' + encodeURIComponent(id) + '/cost-order-details', { method: 'POST', body: JSON.stringify(payload) }),
  printExternalProductionBudget: (id, options: { order?: boolean } = {}) => req('/budgets/external-production/' + encodeURIComponent(id) + '/print' + (options.order ? '?orden=1' : ''), { method: 'POST' }),
  anuleExternalProductionBudget: (id, observacion) => req('/budgets/external-production/' + encodeURIComponent(id) + '/anule', { method: 'POST', body: JSON.stringify({ observacion }) }),
  duplicateExternalProductionBudget: (id) => req('/budgets/external-production/' + encodeURIComponent(id) + '/duplicate', { method: 'POST' }),
  replaceExternalProductionBudget: (id) => req('/budgets/external-production/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  addExternalProductionBudgetOrder: (id, order) => req('/budgets/external-production/' + encodeURIComponent(id) + '/order', { method: 'POST', body: JSON.stringify({ order }) }),
  getExternalProductionBudgetSupport: (id) => req('/budgets/external-production/' + encodeURIComponent(id) + '/support'),
  uploadExternalProductionBudgetSupport: (id, file) => {
    const formData = new FormData();
    formData.append('files', file);
    return reqForm('/budgets/external-production/' + encodeURIComponent(id) + '/support', formData);
  },
  downloadExternalProductionBudgetSupport: (id, filename) => reqBlob('/budgets/external-production/' + encodeURIComponent(id) + '/support/' + encodeURIComponent(filename)),
  getExternalProductionBudgetDefaults: (idCliente, idServicio) => req('/budgets/external-production/defaults?idCliente=' + encodeURIComponent(idCliente || '') + '&idServicio=' + encodeURIComponent(idServicio || '')),
  getExternalProductionBudgetOptions: (type, params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/budgets/external-production/options/' + encodeURIComponent(type) + (qs ? '?' + qs : ''));
  },
  getExternalProductionBudgetIncentives: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/budgets/external-production/incentives' + (qs ? '?' + qs : ''));
  },
  getInternalProductionBudgets: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/budgets/internal-production' + (qs ? '?' + qs : ''));
  },
  getInternalProductionBudgetStatuses: () => req('/budgets/internal-production/statuses'),
  getInternalProductionBudget: (id) => req('/budgets/internal-production/' + encodeURIComponent(id)),
  getInternalProductionBudgetPrintData: (id) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/print-data'),
  createInternalProductionBudget: (payload) => req('/budgets/internal-production', { method: 'POST', body: JSON.stringify(payload) }),
  updateInternalProductionBudget: (id, payload) => req('/budgets/internal-production/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  addInternalProductionBudgetDetail: (id, payload) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/details', { method: 'POST', body: JSON.stringify(payload) }),
  updateInternalProductionBudgetDetail: (id, detailId, payload) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'PUT', body: JSON.stringify(payload) }),
  deleteInternalProductionBudgetDetail: (id, detailId) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getInternalProductionBudgetCostOrderDetails: (id, orderId) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/cost-order-details?orderId=' + encodeURIComponent(orderId || '')),
  addInternalProductionBudgetCostOrderDetail: (id, payload) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/cost-order-details', { method: 'POST', body: JSON.stringify(payload) }),
  printInternalProductionBudget: (id) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/print', { method: 'POST' }),
  anuleInternalProductionBudget: (id, observacion) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/anule', { method: 'POST', body: JSON.stringify({ observacion }) }),
  duplicateInternalProductionBudget: (id) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/duplicate', { method: 'POST' }),
  replaceInternalProductionBudget: (id) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  addInternalProductionBudgetOrder: (id, order) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/order', { method: 'POST', body: JSON.stringify({ order }) }),
  getInternalProductionBudgetSupport: (id) => req('/budgets/internal-production/' + encodeURIComponent(id) + '/support'),
  uploadInternalProductionBudgetSupport: (id, file) => {
    const formData = new FormData();
    formData.append('files', file);
    return reqForm('/budgets/internal-production/' + encodeURIComponent(id) + '/support', formData);
  },
  downloadInternalProductionBudgetSupport: (id, filename) => reqBlob('/budgets/internal-production/' + encodeURIComponent(id) + '/support/' + encodeURIComponent(filename)),
  getInternalProductionBudgetDefaults: (idCliente, idServicio) => req('/budgets/internal-production/defaults?idCliente=' + encodeURIComponent(idCliente || '') + '&idServicio=' + encodeURIComponent(idServicio || '')),
  getInternalProductionBudgetOptions: (type, params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return req('/budgets/internal-production/options/' + encodeURIComponent(type) + (qs ? '?' + qs : ''));
  },
  getInternalProductionBudgetIncentives: () => Promise.resolve({ success: true, data: [], message: null }),
  getAvisosBudgets: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]).toString();
    return req('/budgets/avisos' + (qs ? '?' + qs : ''));
  },
  getAvisosBudgetStatuses: () => req('/budgets/avisos/statuses'),
  getAvisosBudget: (id) => req('/budgets/avisos/' + encodeURIComponent(id)),
  getAvisosBudgetPrintData: (id, options: { order?: boolean } = {}) => req('/budgets/avisos/' + encodeURIComponent(id) + '/print-data' + (options.order ? '?orden=1' : '')),
  createAvisosBudget: (payload) => req('/budgets/avisos', { method: 'POST', body: JSON.stringify(payload) }),
  updateAvisosBudget: (id, payload) => req('/budgets/avisos/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  addAvisosBudgetDetail: (id, payload) => req('/budgets/avisos/' + encodeURIComponent(id) + '/details', { method: 'POST', body: JSON.stringify(payload) }),
  updateAvisosBudgetDetail: (id, detailId, payload) => req('/budgets/avisos/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAvisosBudgetDetail: (id, detailId) => req('/budgets/avisos/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getAvisosBudgetCostOrderDetails: (id, orderId) => req('/budgets/avisos/' + encodeURIComponent(id) + '/cost-order-details?orderId=' + encodeURIComponent(orderId || '')),
  addAvisosBudgetCostOrderDetail: (id, payload: AvisosCostOrderPayload) => req('/budgets/avisos/' + encodeURIComponent(id) + '/cost-order-details', { method: 'POST', body: JSON.stringify(payload) }),
  printAvisosBudget: (id, options: { order?: boolean } = {}) => req('/budgets/avisos/' + encodeURIComponent(id) + '/print' + (options.order ? '?orden=1' : ''), { method: 'POST' }),
  anuleAvisosBudget: (id, observacion) => req('/budgets/avisos/' + encodeURIComponent(id) + '/anule', { method: 'POST', body: JSON.stringify({ observacion }) }),
  duplicateAvisosBudget: (id) => req('/budgets/avisos/' + encodeURIComponent(id) + '/duplicate', { method: 'POST' }),
  replaceAvisosBudget: (id) => req('/budgets/avisos/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  addAvisosBudgetOrder: (id, order) => req('/budgets/avisos/' + encodeURIComponent(id) + '/order', { method: 'POST', body: JSON.stringify({ order }) }),
  getAvisosBudgetSupport: (id) => req('/budgets/avisos/' + encodeURIComponent(id) + '/support'),
  uploadAvisosBudgetSupport: (id, file) => { const formData = new FormData(); formData.append('files', file); return reqForm('/budgets/avisos/' + encodeURIComponent(id) + '/support', formData); },
  downloadAvisosBudgetSupport: (id, filename) => reqBlob('/budgets/avisos/' + encodeURIComponent(id) + '/support/' + encodeURIComponent(filename)),
  getClassifiedBudgets: (params = {}) => { const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]).toString(); return req('/budgets/clasificados' + (qs ? '?' + qs : '')); },
   getClassifiedBudgetStatuses: () => req('/budgets/clasificados/statuses'),
   getClassifiedBudgetDefaults: () => req('/budgets/clasificados/defaults'),
  getClassifiedBudget: (id) => req('/budgets/clasificados/' + encodeURIComponent(id)),
  getClassifiedBudgetPrintData: (id, options: { order?: boolean } = {}) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/print-data' + (options.order ? '?orden=1' : '')),
  createClassifiedBudget: (payload) => req('/budgets/clasificados', { method: 'POST', body: JSON.stringify(payload) }),
  updateClassifiedBudget: (id, payload) => req('/budgets/clasificados/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  addClassifiedBudgetDetail: (id, payload) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/details', { method: 'POST', body: JSON.stringify(payload) }),
  updateClassifiedBudgetDetail: (id, detailId, payload) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'PUT', body: JSON.stringify(payload) }),
  deleteClassifiedBudgetDetail: (id, detailId) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getClassifiedBudgetCostOrderDetails: (id, orderId) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/cost-order-details?orderId=' + encodeURIComponent(orderId || '')),
  addClassifiedBudgetCostOrderDetail: (id, payload) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/cost-order-details', { method: 'POST', body: JSON.stringify(payload) }),
  printClassifiedBudget: (id, options: { order?: boolean } = {}) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/print' + (options.order ? '?orden=1' : ''), { method: 'POST' }),
  anuleClassifiedBudget: (id, observacion) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/anule', { method: 'POST', body: JSON.stringify({ observacion }) }),
  duplicateClassifiedBudget: (id) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/duplicate', { method: 'POST' }),
  replaceClassifiedBudget: (id) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  addClassifiedBudgetOrder: (id, order) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/order', { method: 'POST', body: JSON.stringify({ order }) }),
  getClassifiedBudgetSupport: (id) => req('/budgets/clasificados/' + encodeURIComponent(id) + '/support'),
  uploadClassifiedBudgetSupport: (id, file) => { const formData = new FormData(); formData.append('files', file); return reqForm('/budgets/clasificados/' + encodeURIComponent(id) + '/support', formData); },
  downloadClassifiedBudgetSupport: (id, filename) => reqBlob('/budgets/clasificados/' + encodeURIComponent(id) + '/support/' + encodeURIComponent(filename)),
  getClassifiedBudgetOptions: (type, params = {}) => { const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]).toString(); return req('/budgets/clasificados/options/' + encodeURIComponent(type) + (qs ? '?' + qs : '')); },
  getRevistaBudgets: (params = {}) => { const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]).toString(); return req('/budgets/revista' + (qs ? '?' + qs : '')); },
  getRevistaBudgetStatuses: () => req('/budgets/revista/statuses'),
  getRevistaBudget: (id) => req('/budgets/revista/' + encodeURIComponent(id)),
  getRevistaBudgetPrintData: (id, options: { order?: boolean } = {}) => req('/budgets/revista/' + encodeURIComponent(id) + '/print-data' + (options.order ? '?orden=1' : '')),
  createRevistaBudget: (payload) => req('/budgets/revista', { method: 'POST', body: JSON.stringify(payload) }),
  updateRevistaBudget: (id, payload) => req('/budgets/revista/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) }),
  addRevistaBudgetDetail: (id, payload) => req('/budgets/revista/' + encodeURIComponent(id) + '/details', { method: 'POST', body: JSON.stringify(payload) }),
  updateRevistaBudgetDetail: (id, detailId, payload) => req('/budgets/revista/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRevistaBudgetDetail: (id, detailId) => req('/budgets/revista/' + encodeURIComponent(id) + '/details/' + encodeURIComponent(detailId), { method: 'DELETE' }),
  getRevistaBudgetCostOrderDetails: (id, orderId) => req('/budgets/revista/' + encodeURIComponent(id) + '/cost-order-details?orderId=' + encodeURIComponent(orderId || '')),
  addRevistaBudgetCostOrderDetail: (id, payload) => req('/budgets/revista/' + encodeURIComponent(id) + '/cost-order-details', { method: 'POST', body: JSON.stringify(payload) }),
  printRevistaBudget: (id, options: { order?: boolean } = {}) => req('/budgets/revista/' + encodeURIComponent(id) + '/print' + (options.order ? '?orden=1' : ''), { method: 'POST' }),
  anuleRevistaBudget: (id, observacion) => req('/budgets/revista/' + encodeURIComponent(id) + '/anule', { method: 'POST', body: JSON.stringify({ observacion }) }),
  duplicateRevistaBudget: (id) => req('/budgets/revista/' + encodeURIComponent(id) + '/duplicate', { method: 'POST' }),
  replaceRevistaBudget: (id) => req('/budgets/revista/' + encodeURIComponent(id) + '/replace', { method: 'POST' }),
  addRevistaBudgetOrder: (id, order) => req('/budgets/revista/' + encodeURIComponent(id) + '/order', { method: 'POST', body: JSON.stringify({ order }) }),
  getRevistaBudgetSupport: (id) => req('/budgets/revista/' + encodeURIComponent(id) + '/support'),
  uploadRevistaBudgetSupport: (id, file) => { const formData = new FormData(); formData.append('files', file); return reqForm('/budgets/revista/' + encodeURIComponent(id) + '/support', formData); },
  downloadRevistaBudgetSupport: (id, filename) => reqBlob('/budgets/revista/' + encodeURIComponent(id) + '/support/' + encodeURIComponent(filename)),
  getRevistaBudgetOptions: (type, params = {}) => { const value = (params as any).search ?? (params as any).value; return req('/budgets/revista/options/' + encodeURIComponent(type) + (value ? '?value=' + encodeURIComponent(value) : '')); },
  getRevistaBudgetDefaults: () => req('/budgets/revista/defaults'),
  getAvisosBudgetDefaults: (idCliente, idServicio) => req('/budgets/avisos/defaults?idCliente=' + encodeURIComponent(idCliente || '') + '&idServicio=' + encodeURIComponent(idServicio || '')),
  getAvisosBudgetOptions: (type, params = {}) => { const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]).toString(); return req('/budgets/avisos/options/' + encodeURIComponent(type) + (qs ? '?' + qs : '')); },
  getCostOrdersReportOptions: () => req('/reports/cost-orders/options'),
  getExpenseOrdersReportOptions: () => req('/reports/expense-orders/options'),
  downloadCostOrdersReport: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return reqBlob('/reports/cost-orders/export' + (qs ? '?' + qs : ''));
  },
  downloadExpenseOrdersReport: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return reqBlob('/reports/expense-orders/export' + (qs ? '?' + qs : ''));
  },
  downloadCostOrdersCompensationReport: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][],
    ).toString();
    return reqBlob('/reports/cost-orders/compensation/export' + (qs ? '?' + qs : ''));
  },
  getOrders: () => req('/orders'),
  getOrder: (id) => req('/orders/' + encodeURIComponent(id)),
  createOrder: (payload) => req('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getUsers: () => req('/users'),
  getDashboard: () => req('/dashboard'),
};
