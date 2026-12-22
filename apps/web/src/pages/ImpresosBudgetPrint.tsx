import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';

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
    try { const result=await api.printImpresosBudget(id,order); if (!result.success) { setError(result.message); return; } window.print(); }
    catch { setError('No se pudo registrar la impresión.'); }
    finally { setBusy(false); }
  }
  useEffect(()=>{ if (data && params.get('autoprint')==='1' && !auto.current) { auto.current=true; void print(); } },[data,params]);
  if (error && !data) return <div role="alert">{error}</div>;
  if (!data) return <div role="status">Cargando documento…</div>;
  const h=data.header, a=data.amounts;
  const rows: [string,number][]=[['Valor',a.value],['Descuento',-a.discount],['Subtotal',a.net],['IVA',a.tax],...(order?[]:[['SPA',a.spa] as [string,number],['IVA SPA',a.spaTax] as [string,number]])];
  return <main style={{maxWidth:1180,margin:'24px auto',padding:20,background:'#fff',color:'#0f172a'}}>
    <style>{'@page{size:A4 portrait;margin:10mm}@media print{.print-toolbar{display:none!important}main{margin:0!important;max-width:none!important}}'}</style>
    <div className="print-toolbar" style={{display:'flex',justifyContent:'space-between',marginBottom:16}}><span>Vista de impresión de {order?'orden':'presupuesto'} de Impresos</span><button disabled={busy} onClick={()=>void print()}>{busy?'Preparando…':'Imprimir'}</button></div>
    {error&&<div role="alert">{error}</div>}
    <header><div style={{textAlign:'right',fontWeight:800}}>{data.duplicate?'DUPLICADO':'ORIGINAL'}</div><h1>{order?`ORDEN DE IMPRESO No. ${data.orderId}`:`PRESUPUESTO DE IMPRESO No. ${h.id}`}</h1>
      <p>Fecha: {String(h.fecha||'').slice(0,10)} · Cliente: {h.cliente||'—'} · Producto: {h.producto||'—'} · Proveedor: {h.proveedor||'—'}</p>
      <p>NIT: {h.documento||'—'} · Orden cliente: {h.orden||'—'} · Cotización: {h.cotizacion||'—'} · Campaña: {h.campana||'—'} · Servicio: {h.servicio||'—'}</p></header>
    <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}><thead><tr>{['Elemento','Material','Tamaño','Páginas','Conceptos','Área','Tintas','Acabados','Cantidad','Unitario','Total'].map(x=><th key={x} style={{borderBottom:'1px solid #aaa',padding:5,textAlign:'left'}}>{x}</th>)}</tr></thead><tbody>{data.details.map((d:any)=><><tr key={d.dimp_id}>{[d.elemento,d.dimp_material,d.dimp_tamano,d.dimp_pagina,d.concepto,d.dimp_area_impresion,d.dimp_tintas,d.dimp_acabados,d.dimp_cantidad,fmtMoneyFull(Number(d.dimp_valor)),fmtMoneyFull(Number(d.dimp_total))].map((x:any,i)=><td key={i} style={{padding:5,borderBottom:'1px solid #ddd'}}>{x??'—'}</td>)}</tr>{d.dimp_observacion&&<tr key={`${d.dimp_id}-note`}><td colSpan={11} style={{padding:5}}>Detalle: {d.dimp_observacion}</td></tr>}</>)}</tbody></table>
    <section style={{marginLeft:'auto',maxWidth:330}}>{rows.map(([name,value])=><p key={name} style={{display:'flex',justifyContent:'space-between'}}><span>{name}</span><b>{fmtMoneyFull(value)}</b></p>)}<h2>Total: {fmtMoneyFull(data.total)}</h2></section>
    <section><b>Observaciones</b><p style={{whiteSpace:'pre-wrap'}}>{data.note||'Sin observaciones'}</p><b>Nota</b><p>Su firma en este presupuesto constituye su aprobación y autorización para ordenar el trabajo y servicio comprendido en el mismo.</p>{order&&<p>Favor elaborar su factura a nombre de Sonovista Publicidad S.A.</p>}</section>
    <footer style={{display:'grid',gridTemplateColumns:`repeat(${order?2:3},1fr)`,gap:20,textAlign:'center',marginTop:40}}><div>{h.usuario}<hr/>Dpto de medios</div>{order?<div><hr/>Recibido Por</div>:<><div><hr/>Ejecutivo de cuentas</div><div><hr/>Cliente aprobación</div></>}</footer>
  </main>;
}
