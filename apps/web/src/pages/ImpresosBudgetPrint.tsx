import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';

const page: CSSProperties = { minHeight: '100vh', background: 'var(--bg,#f3f5f8)', padding: '24px 16px 40px', color: 'var(--fg,#0f172a)' };
const sheet: CSSProperties = { width: 'min(1180px,100%)', margin: '0 auto', background: '#fff', border: '1px solid var(--border,#e5e8ec)', borderRadius: 18, boxShadow: '0 18px 45px rgba(15,23,42,.10)', overflow: 'hidden' };
const section: CSSProperties = { padding: '18px 24px', borderTop: '1px solid var(--border,#e5e8ec)' };
const label: CSSProperties = { fontSize: 10.5, letterSpacing: '.08em', textTransform: 'uppercase', fontWeight: 800, color: 'var(--muted,#64748b)' };
const th: CSSProperties = { padding: '9px 8px', textAlign: 'left', fontSize: 9.5, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--muted,#64748b)', borderBottom: '1px solid var(--border,#e5e8ec)', verticalAlign: 'bottom' };
const td: CSSProperties = { padding: '9px 8px', fontSize: 10.5, color: 'var(--fg-2,#334155)', borderBottom: '2px solid var(--border-strong,#cbd5e1)', verticalAlign: 'top' };

function date(value: unknown) {
  if (!value) return '—';
  const part = String(value).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const parsed = new Date(part ? `${part}T00:00:00` : String(value));
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('es-CO');
}

function Compact({ name, value }: { name: string; value: unknown }) {
  const shown = value === null || value === undefined || value === '' ? '—' : String(value);
  return <div style={{ display: 'grid', gridTemplateColumns: '100px minmax(0,1fr)', gap: 8, alignItems: 'baseline', minWidth: 0 }}><div style={{ ...label, fontSize: 9 }}>{name}</div><div style={{ fontSize: 11, fontWeight: 650, minWidth: 0, overflowWrap: 'anywhere', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{shown}</div></div>;
}

export default function ImpresosBudgetPrint() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const order = params.get('orden') === '1';
  const [data,setData] = useState<any>();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const auto = useRef(false);
  useEffect(() => { let live=true; api.getImpresosDocument(id,order?'print-order':'print').then(r=>live&&(r.success?setData(r.data):setError(r.message))).catch(()=>live&&setError('No se pudo cargar el documento')); return ()=>{live=false;}; },[id,order]);
  async function print() {
    if (!id || busy) return;
    setBusy(true); setError('');
    try {
      const result=await api.printImpresosBudget(id,order);
      if (!result.success) { setError(result.message); return; }
      const refreshed=await api.getImpresosDocument(id,order?'print-order':'print');
      if (!refreshed.success) { setError(refreshed.message || 'No se pudo actualizar el documento'); return; }
      setData(refreshed.data);
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
      window.print();
    } catch { setError('No se pudo registrar la impresión.'); }
    finally { setBusy(false); }
  }
  useEffect(()=>{ if (data && params.get('autoprint')==='1' && !auto.current) { auto.current=true; void print(); } },[data,params]);
  if (error && !data) return <div role="alert">{error}</div>;
  if (!data) return <div role="status">Cargando documento…</div>;
  const h=data.header, a=data.amounts, billing=data.billing||{};
  const totalRows: [string,number][]=[['Valor',a.value],['Descuento',-a.discount],['Subtotal',a.net],['IVA',a.tax],...(order?[]:[['SPA',a.spa] as [string,number],['IVA SPA',a.spaTax] as [string,number]])];
  return <div style={page} className="impresos-print-page"><style>{`@page{size:A4 portrait;margin:12mm 10mm}.impresos-print-page,.impresos-print-page *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.impresos-print-keep,.impresos-print-details tr{break-inside:avoid;page-break-inside:avoid}.impresos-print-details thead{display:table-header-group}@media print{html,body,#root{background:#fff!important}.impresos-print-page{padding:0!important;background:#fff!important}.impresos-print-toolbar{display:none!important}.impresos-print-sheet{width:100%!important;border:none!important;box-shadow:none!important;border-radius:0!important;overflow:visible!important}.impresos-print-details th{padding:4px 5px!important;font-size:8.5px!important;border-bottom:1px solid #cbd5e1!important}.impresos-print-details td{padding:3px 5px!important;font-size:9px!important;line-height:1.15!important;border-bottom:1px solid #cbd5e1!important}.impresos-print-grid{gap:8px!important}}@media(max-width:720px){.impresos-print-grid{grid-template-columns:1fr!important}}`}</style>
    <div className="impresos-print-toolbar" style={{ width: 'min(1180px,100%)', margin: '0 auto 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div style={{ fontSize: 13, color: 'var(--muted,#64748b)' }}>Vista de impresión de {order ? 'orden de Impresos' : 'presupuesto de Impresos'}</div><button onClick={()=>void print()} disabled={busy} style={{ height: 40, padding: '0 18px', border: 0, borderRadius: 11, background: 'var(--brand,#0891b2)', color: '#fff', fontWeight: 800, opacity: busy ? .6 : 1 }}>{busy?'Preparando…':'Imprimir'}</button></div>
    {error&&<div role="alert" style={{width:'min(1180px,100%)',margin:'0 auto 12px',color:'#b91c1c',fontWeight:700}}>{error}</div>}
    <div className="impresos-print-sheet" style={sheet}>
      <header className="impresos-print-keep" style={{ padding: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, background: 'linear-gradient(135deg,rgba(8,145,178,.10),rgba(15,23,42,.02))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 52%', minWidth: 0 }}><img src="/logo.png" alt="Sonoffice" style={{ width: 46, height: 46, flex: 'none' }} /><div style={{ minWidth: 0 }}><div style={{ fontSize: 19, fontWeight: 900, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{billing.razonSocial || billing.nombreComercial || '—'}</div><div style={{ marginTop: 4, fontSize: 12.5, lineHeight: 1.4, color: 'var(--muted,#64748b)', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{[billing.nit && `NIT ${billing.nit}${billing.dv ? `-${billing.dv}` : ''}`, billing.direccion, billing.ciudad, billing.telefono].filter(Boolean).join(' · ')}</div></div></div>
        <div style={{ textAlign: 'right', flex: '0 1 48%', minWidth: 0 }}><div style={{ fontSize: 12, fontWeight: 900, color: 'var(--muted,#64748b)' }}>{data.duplicate?'DUPLICADO':'ORIGINAL'}</div><div style={{ fontSize: 18, fontWeight: 950, lineHeight: 1.15, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{order?`ORDEN DE IMPRESO No. ${data.orderId??'—'}`:`PRESUPUESTO DE IMPRESO No. ${data.id}${data.invoice?` · FACTURA ${data.invoice}`:''}`}</div></div>
      </header>
      <section style={{...section,paddingTop:13,paddingBottom:13}} className="impresos-print-keep"><div className="impresos-print-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',columnGap:26,rowGap:7}}><Compact name="Fecha" value={date(h.fecha)}/><Compact name="Presupuesto" value={data.id}/><Compact name="Orden" value={data.orderId}/><Compact name="Cliente" value={h.cliente}/><Compact name="NIT cliente" value={h.documento}/><Compact name="Proveedor" value={h.proveedor}/><Compact name="NIT proveedor" value={h.nit_proveedor}/><Compact name="Producto" value={h.producto}/><Compact name="Campaña" value={h.campana}/><Compact name="Orden cliente" value={h.orden}/><Compact name="Cotización" value={h.cotizacion}/><Compact name="Servicio" value={h.servicio}/></div></section>
      <section style={section}><div style={{...label,marginBottom:10,textAlign:'center'}}>Detalle de Impresos</div><table className="impresos-print-details" style={{width:'100%',borderCollapse:'collapse',tableLayout:'fixed'}}><thead><tr>{['Pieza','Concepto','Cantidad','Valor unitario','Total'].map(name=><th key={name} style={th}>{name}</th>)}</tr></thead><tbody>{data.details.map((d:any)=><><tr key={d.dimp_id}><td style={td}>{d.elemento||'—'}</td><td style={td}>{d.concepto||'—'}</td><td style={{...td,textAlign:'right'}}>{d.dimp_cantidad??'—'}</td><td style={{...td,textAlign:'right'}}>{fmtMoneyFull(Number(d.dimp_valor||0))}</td><td style={{...td,textAlign:'right',fontWeight:800}}>{fmtMoneyFull(Number(d.dimp_total||0))}</td></tr><tr key={`${d.dimp_id}-fields`}><td colSpan={5} style={{...td,paddingTop:6}}><div style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:'5px 12px'}}><Compact name="Material y gramaje" value={d.dimp_material}/><Compact name="Tamaño" value={d.dimp_tamano}/><Compact name="Páginas" value={d.dimp_pagina}/><Compact name="Área impresión" value={d.dimp_area_impresion}/><Compact name="Área visual" value={d.dimp_area_visual}/><Compact name="Distribución" value={d.dimp_distribucion}/><Compact name="Tintas" value={d.dimp_tintas}/><Compact name="Acabados" value={d.dimp_acabados}/></div>{d.dimp_observacion&&<div style={{marginTop:7,whiteSpace:'pre-wrap'}}><b>Detalle:</b> {d.dimp_observacion}</div>}</td></tr></>)}</tbody></table>{!data.details.length&&<p>Sin detalles.</p>}</section>
      <section className="impresos-print-grid impresos-print-keep" style={{...section,display:'grid',gridTemplateColumns:'1.25fr .75fr',gap:14,paddingTop:14,paddingBottom:14}}><div><div style={label}>Observaciones</div><div style={{marginTop:6,minHeight:38,padding:10,border:'1px solid var(--border,#e5e8ec)',borderRadius:10,fontSize:11.5,whiteSpace:'pre-wrap'}}>{data.note||'Sin observaciones'}</div></div><div style={{border:'1px solid var(--border,#e5e8ec)',borderRadius:12,padding:11}}>{totalRows.map(([name,value])=><div key={name} style={{display:'flex',justifyContent:'space-between',padding:'3px 0',fontSize:11.5}}><span>{name}</span><b>{fmtMoneyFull(value)}</b></div>)}<div style={{display:'flex',justifyContent:'space-between',marginTop:6,paddingTop:8,borderTop:'1px solid var(--border,#e5e8ec)',fontSize:14,fontWeight:900}}><span>Total</span><span>{fmtMoneyFull(data.total)}</span></div></div></section>
      <section style={{...section,paddingTop:12,paddingBottom:10}}><div style={label}>Nota</div><div style={{marginTop:6,fontSize:11,lineHeight:1.35}}>Su firma en este presupuesto constituye su aprobación y autorización para ordenar el trabajo y servicio comprendido en el mismo.</div>{order&&<div style={{marginTop:8,fontSize:11,lineHeight:1.35}}>Favor elaborar su factura a nombre de Sonovista Publicidad S.A.</div>}<footer className="impresos-print-keep" style={{marginTop:22,display:'grid',gridTemplateColumns:order?'repeat(2,1fr)':'repeat(3,1fr)',gap:20,textAlign:'center',fontSize:11}}><div><b>{h.usuario||''}</b><div style={{borderTop:'1px solid #334155',marginTop:14,paddingTop:5}}>Dpto de medios</div></div>{order?<div><div style={{borderTop:'1px solid #334155',marginTop:29,paddingTop:5}}>Recibido por</div></div>:<><div><div style={{borderTop:'1px solid #334155',marginTop:29,paddingTop:5}}>Ejecutivo de cuentas</div></div><div><div style={{borderTop:'1px solid #334155',marginTop:29,paddingTop:5}}>Cliente aprobación</div></div></>}</footer></section>
    </div>
  </div>;
}
