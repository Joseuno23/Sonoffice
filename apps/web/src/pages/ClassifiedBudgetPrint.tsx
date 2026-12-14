import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';

type Party = { name: string | null; nit: string | null; address: string | null; phone: string | null; city: string | null };
type ClassifiedDetail = { id: number; palabras: number | null; numAvisos: number | null; seccion: string | null; titulo: string | null; tarifa: number | null; detalle: string | null; fechas: string | null; valor: number | null; total: number | null; publica: number | null; unidad: number | string | null; ordenCosto: number | null };
type PrintData = { header: any; details: ClassifiedDetail[]; billing: any; history: Array<{ texto: string | null }> };

const page: CSSProperties = { minHeight: '100vh', background: 'var(--bg,#f3f5f8)', padding: '24px 16px 40px', color: 'var(--fg,#0f172a)' };
const sheet: CSSProperties = { width: 'min(1180px,100%)', margin: '0 auto', background: '#fff', border: '1px solid var(--border,#e5e8ec)', borderRadius: 18, boxShadow: '0 18px 45px rgba(15,23,42,.10)', overflow: 'hidden' };
const section: CSSProperties = { padding: '18px 24px', borderTop: '1px solid var(--border,#e5e8ec)' };
const label: CSSProperties = { fontSize: 10.5, letterSpacing: '.08em', textTransform: 'uppercase', fontWeight: 800, color: 'var(--muted,#64748b)' };
const th: CSSProperties = { padding: '9px 8px', textAlign: 'left', fontSize: 9.5, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--muted,#64748b)', borderBottom: '1px solid var(--border,#e5e8ec)' };
const td: CSSProperties = { padding: '9px 8px', fontSize: 11, color: 'var(--fg-2,#334155)', borderBottom: '2px solid var(--border-strong,#cbd5e1)', verticalAlign: 'top' };

function date(value: string | null) {
  if (!value) return '—';
  const part = String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const parsed = new Date(part ? `${part}T00:00:00` : value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('es-CO');
}

function safe(value: unknown) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sin-nombre';
}

function Compact({ name, value }: { name: string; value: unknown }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '100px minmax(0,1fr)', gap: 8, alignItems: 'baseline', minWidth: 0 }}><div style={{ ...label, fontSize: 9 }}>{name}</div><div style={{ fontSize: 11, fontWeight: 650, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value ? String(value) : '—'}</div></div>;
}

function normalize(data: any): PrintData {
  return { header: data.header || {}, details: data.details || [], billing: data.billing || {}, history: data.history || [] };
}

export default function ClassifiedBudgetPrint() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const order = params.get('orden') === '1';
  const [data, setData] = useState<PrintData | null>(null);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoPrint = useRef(false);

  useEffect(() => {
    let live = true;
    setLoading(true); setError(null);
    api.getClassifiedBudgetPrintData(id, { order }).then((response: any) => { if (!live) return; response?.success ? setData(normalize(response.data)) : setError(response?.message || 'No se pudo cargar el presupuesto'); }).catch(() => live && setError('No se pudo cargar el presupuesto')).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [id, order]);

  const runPrint = async () => {
    if (!id || printing) return;
    setPrinting(true); setError(null);
    try {
      const marked = await api.printClassifiedBudget(id, { order });
      if (!marked.success) { setError(marked.message || 'No se pudo preparar la impresión'); return; }
      const refreshed = await api.getClassifiedBudgetPrintData(id, { order });
      if (!refreshed.success) { setError(refreshed.message || 'No se pudo actualizar el documento'); return; }
      setData(normalize(refreshed.data));
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      window.print();
    } catch { setError('No se pudo preparar la impresión'); } finally { setPrinting(false); }
  };

  useEffect(() => {
    if (data && params.get('autoprint') === '1' && !autoPrint.current) { autoPrint.current = true; window.setTimeout(() => void runPrint(), 150); }
  }, [data, params]);

  useEffect(() => {
    if (!data) return;
    const previous = document.title;
    document.title = `${order ? 'Orden-Clasificados' : 'Presupuesto-Clasificados'}_${safe(order ? data.header.ordenId : data.header.id)}_${safe(data.header.cliente)}`;
    return () => { document.title = previous; };
  }, [data, order]);

  if (loading) return <div style={{ padding: 42, textAlign: 'center' }}>Cargando presupuesto...</div>;
  if (error || !data) return <div style={{ padding: 42, textAlign: 'center', color: '#b91c1c', fontWeight: 700 }}>{error || 'No se pudo cargar el presupuesto'}</div>;

  const h = data.header;
  const billing = data.billing;
  const prints = Number(h.numImpresiones ?? -1);
  const orderPrints = Number(h.ordenNumImpresiones ?? -1);
  const subtotal = data.details.reduce((sum, detail) => sum + Number(detail.total || 0), 0);
  const discountRate = Number(h.descuento || 0);
  const ivaRate = Number(h.iva || 0);
  const spaRate = Number(h.spa || 0);
  const ivaSpaRate = Number(h.ivaSpa || 0);
  const discount = subtotal * discountRate / 100;
  const base = subtotal - discount;
  const iva = base * ivaRate / 100;
  const subtotalWithIva = base + iva;
  const spa = base * spaRate / 100;
  const ivaSpa = spa * ivaSpaRate / 100;
  const total = base + iva + spa + ivaSpa;
  const totalRows: [string, number][] = [['Valor', subtotal], [`Descuento (${discountRate}%)`, -discount], ['Subtotal', base], [`IVA (${ivaRate}%)`, iva], ['Subtotal con IVA', subtotalWithIva], [`SPA (${spaRate}%)`, spa], [`IVA SPA (${ivaSpaRate}%)`, ivaSpa]];

  return <div style={page} className="classified-print-page">
    <style>{`@page{size:A4 portrait;margin:12mm 10mm}.classified-print-page,.classified-print-page *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.classified-print-keep,.classified-print-details tr{break-inside:avoid;page-break-inside:avoid}.classified-print-details thead{display:table-header-group}@media print{html,body,#root{background:#fff!important}.classified-print-page{padding:0!important;background:#fff!important}.classified-print-toolbar{display:none!important}.classified-print-sheet{width:100%!important;border:none!important;box-shadow:none!important;border-radius:0!important;overflow:visible!important}.classified-print-details th{padding:4px 5px!important;font-size:8.5px!important;border-bottom:1px solid #cbd5e1!important}.classified-print-details td{padding:3px 5px!important;font-size:9px!important;line-height:1.15!important;border-bottom:1px solid #cbd5e1!important}.classified-print-grid.classified-print-keep{break-inside:auto!important;page-break-inside:auto!important}.classified-print-grid{gap:8px!important}}@media(max-width:720px){.classified-print-grid{grid-template-columns:1fr!important}}`}</style>
    <div className="classified-print-toolbar" style={{ width: 'min(1180px,100%)', margin: '0 auto 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div style={{ fontSize: 13, color: 'var(--muted,#64748b)' }}>Vista de impresión de {order ? 'orden de clasificados' : 'presupuesto de clasificados'}</div><button onClick={runPrint} disabled={printing} style={{ height: 40, padding: '0 18px', border: 0, borderRadius: 11, background: 'var(--brand,#0891b2)', color: '#fff', fontWeight: 800, opacity: printing ? .6 : 1 }}>{printing ? 'Preparando...' : 'Imprimir'}</button></div>
    <div className="classified-print-sheet" style={sheet}>
      <div className="classified-print-keep" style={{ padding: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, background: 'linear-gradient(135deg,rgba(8,145,178,.10),rgba(15,23,42,.02))' }}><div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><img src="/logo.png" alt="Sonoffice" style={{ width: 46, height: 46 }} /><div><div style={{ fontSize: 19, fontWeight: 900 }}>{billing.razonSocial || billing.nombreComercial || '—'}</div><div style={{ marginTop: 4, fontSize: 12.5, color: 'var(--muted,#64748b)' }}>{[billing.nit && `NIT ${billing.nit}${billing.dv ? `-${billing.dv}` : ''}`, billing.direccion, billing.ciudad, billing.telefono].filter(Boolean).join(' · ')}</div></div></div><div style={{ textAlign: 'right' }}><div style={{ fontSize: 12, fontWeight: 900, color: 'var(--muted,#64748b)' }}>{prints < 0 ? 'ORIGINAL' : 'DUPLICADO'}</div><div style={{ fontSize: 22, fontWeight: 950 }}>{order ? `ORDEN DE CLASIFICADOS No. ${h.ordenId ?? '—'}` : `PRESUPUESTO DE CLASIFICADOS No. ${h.id}`}</div></div></div>
      <div style={{ ...section, paddingTop: 13, paddingBottom: 13 }} className="classified-print-keep"><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', columnGap: 26, rowGap: 7 }} className="classified-print-grid"><Compact name="Fecha" value={date(h.fecha)} /><Compact name="Presupuesto" value={h.id} /><Compact name="Orden" value={h.ordenId} /><Compact name="Cliente" value={h.cliente} /><Compact name="NIT cliente" value={h.clienteDocumento} /><Compact name="Proveedor" value={h.proveedor} /><Compact name="NIT proveedor" value={h.proveedorDocumento} /><Compact name="Producto" value={h.producto} /><Compact name="Campaña" value={h.campana} /><Compact name="Orden cliente" value={h.ordenCliente} /><Compact name="Cotización" value={h.cotizacion} /><Compact name="Servicio" value={h.servicio?.toUpperCase()} /></div></div>
      <div style={section}><div style={{ ...label, marginBottom: 10, textAlign: 'center' }}>Detalle de clasificados</div><table className="classified-print-details" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}><thead><tr><th style={{ ...th, width: '10%' }}>Sección</th><th style={{ ...th, width: '20%' }}>Título</th><th style={{ ...th, width: '8%', textAlign: 'right' }}>Palabras</th><th style={{ ...th, width: '8%', textAlign: 'right' }}>Avisos</th><th style={{ ...th, width: '23%' }}>Fechas de publicación</th><th style={{ ...th, width: '12%', textAlign: 'right' }}>Tarifa</th><th style={{ ...th, width: '9%', textAlign: 'right' }}>Valor</th><th style={{ ...th, width: '10%', textAlign: 'right' }}>Total</th></tr></thead><tbody>{data.details.map((detail) => <><tr key={detail.id}><td style={td}>{detail.seccion || '—'}</td><td style={{ ...td, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.titulo || '—'}</td><td style={{ ...td, textAlign: 'right' }}>{detail.palabras ?? '—'}</td><td style={{ ...td, textAlign: 'right' }}>{detail.publica ?? detail.numAvisos ?? '—'}</td><td style={{ ...td, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.fechas || '—'}</td><td style={{ ...td, textAlign: 'right' }}>{fmtMoneyFull(Number(detail.tarifa || 0))}</td><td style={{ ...td, textAlign: 'right' }}>{fmtMoneyFull(Number(detail.valor || 0))}</td><td style={{ ...td, textAlign: 'right', fontWeight: 800 }}>{fmtMoneyFull(Number(detail.total || 0))}</td></tr>{detail.detalle && <tr key={`${detail.id}-detail`}><td style={td}>DETALLE</td><td style={{ ...td, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} colSpan={7}>{detail.detalle}</td></tr>}</>)}</tbody></table></div>
      <div style={{ ...section, display: 'grid', gridTemplateColumns: '1.25fr .75fr', gap: 14, paddingTop: 14, paddingBottom: 14 }} className="classified-print-grid classified-print-keep"><div><div style={label}>Observaciones</div><div style={{ marginTop: 6, minHeight: 38, padding: 10, border: '1px solid var(--border,#e5e8ec)', borderRadius: 10, fontSize: 11.5, whiteSpace: 'pre-wrap' }}>{(order ? [h.ordenObservacion, ...data.history.map((item) => item.texto)].filter(Boolean).join('\n') : h.observacion) || 'Sin observaciones'}</div></div><div style={{ border: '1px solid var(--border,#e5e8ec)', borderRadius: 12, padding: 11 }}>{totalRows.map(([name, amount]) => <div key={name} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 11.5 }}><span>{name}</span><b>{fmtMoneyFull(amount)}</b></div>)}<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, paddingTop: 8, borderTop: '1px solid var(--border,#e5e8ec)', fontSize: 14, fontWeight: 900 }}><span>Total</span><span>{fmtMoneyFull(total)}</span></div></div></div>
      <div style={{ ...section, paddingTop: 12, paddingBottom: 10 }}><div style={label}>Nota</div><div style={{ marginTop: 6, fontSize: 11, lineHeight: 1.35 }}>Su firma en este presupuesto constituye su aprobación y autorización para que por su cuenta ordenemos todo el trabajo y servicio comprendido en el mismo a los precios y condiciones sujetos a aceptación de medios y proveedores.</div>{order && <div style={{ marginTop: 8, fontSize: 11, lineHeight: 1.35 }}>Favor elaborar su factura a nombre de Sonovista Publicidad S.A (Nit. 890.101.778-4) y enviarla al correo electrónico: facturacion@sonovista.co.</div>}<div className="classified-print-keep" style={{ marginTop: 22, display: 'grid', gridTemplateColumns: order ? 'repeat(2,1fr)' : 'repeat(3,1fr)', gap: 20, textAlign: 'center', fontSize: 11 }}><div><b>{h.usuario || ''}</b><div style={{ borderTop: '1px solid #334155', marginTop: 14, paddingTop: 5 }}>Dpto. de medios</div></div>{order ? <div><div style={{ borderTop: '1px solid #334155', marginTop: 29, paddingTop: 5 }}>Recibido por</div></div> : <><div><div style={{ borderTop: '1px solid #334155', marginTop: 29, paddingTop: 5 }}>Ejecutivo de cuentas</div></div><div><div style={{ borderTop: '1px solid #334155', marginTop: 29, paddingTop: 5 }}>Cliente aprobación</div></div></>}</div></div>
    </div>
  </div>;
}
