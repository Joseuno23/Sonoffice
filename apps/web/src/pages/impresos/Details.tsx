import {useEffect,useState} from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import AlertMessage from '../../components/AlertMessage';
import {fmtMoneyFull} from '../../lib/format';
import {Icon} from '../../lib/icons';
import {api} from '../../services/api';
import {button,control,grid,label,moneyText,panel,primary} from './layout';
import type {Fields,Option} from './header';

type Props = {id?:string;disabled?:boolean;request?:{fromOrder:boolean}|null;onRequestHandled?:()=>void;onActions?:(actions:string[])=>void;onValue?:(value:number)=>void};
type Catalogs = {actions:string[];rows:Fields[];elements:Option[];concepts:Option[];units:Option[]};
type Cost = {id_detalle:number;detalle:string;total:number;available:number;assigned:number};
const required = ['elemento_id','concp_id','unidad','dimp_cantidad','dimp_tintas','dimp_valor'];
const empty = {dimp_cantidad:1,dimp_valor:0};

export default function Details({id,disabled,request,onRequestHandled,onActions,onValue}:Props={}) {
  const [data,setData] = useState<Catalogs>();
  const [draft,setDraft] = useState<Fields>();
  const [orderLookup,setOrderLookup] = useState(false);
  const [order,setOrder] = useState('');
  const [costs,setCosts] = useState<{historical:boolean;items:Cost[]}>();
  const [selectedCost,setSelectedCost] = useState<Cost>();
  const [confirm,setConfirm] = useState<{action:string;body:Fields;title:string}>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const can = (action:string) => data?.actions.includes(action);
  const canSearch = can('add-order');
  const canEdit = can('edit');

  async function load() {
    const response = await api.impresosDetails(id,'detail-list');
    if (!response.success) throw new Error(response.message);
    setData(response.data);
    onActions?.(response.data.actions || []);
  }
  useEffect(()=>{
    load().catch(e=>setError(e.message || 'No se pudieron cargar los detalles.'));
  },[id]);

  useEffect(()=>{
    if(!request) return;
    if (request.fromOrder) {
      setError(''); setNotice(''); setCosts(undefined); setSelectedCost(undefined); setOrder('');
      setDraft({...empty}); setOrderLookup(true);
    } else {
      open();
    }
    onRequestHandled?.();
  },[request,onRequestHandled]);

  function open(row?:Fields) {
    setError('');
    setNotice('');
    setCosts(undefined);
    setOrder('');
    setDraft(row || empty);
    setOrderLookup(false);
  }

  async function submit(action:string,body:Fields) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.impresosDetails(id,action,body);
      if (!result.success) return setError(result.message);
      if (action==='cost-search') {
        setCosts({...result.data,items:result.data.items.map(item=>({...item,assigned:item.available}))});
        setNotice(result.data.historical ? 'Orden histórica de solo consulta.' :
          result.data.items.length ? result.message : 'La orden no tiene detalles.');
        return;
      }
      setDraft(undefined);
      setOrderLookup(false);
      setCosts(undefined);
      setOrder('');
      setNotice(result.message);
      onValue?.(result.data.value);
      await load();
    } catch (e) {
      setError(e.message || 'No se pudo procesar el detalle.');
    } finally {
      setBusy(false);
      setConfirm(undefined);
    }
  }

  function save() {
    if (required.some(key=>!String(draft[key] ?? '').trim())) return setError('Completa los campos obligatorios.');
    if (Number(draft.dimp_cantidad)<=0 || Number(draft.dimp_valor)<0) return setError('Revisa la cantidad y el valor.');
    if (draft.detalle_orden) {
      const item = costs?.items.find(row=>row.id_detalle===draft.detalle_orden);
      const amount = Number(draft.valor_asignado_oc);
      if (!item || !(amount>0 && amount<=item.available)) return setError('El valor debe ser positivo y no superar el saldo disponible.');
      setConfirm({action:'cost-assign',body:draft,title:'¿Asignar el costo al presupuesto?'});
    } else {
      submit(draft.dimp_id?'detail-edit':'detail-add',draft);
    }
  }

  function assign(item:Cost) {
    if (!draft || required.some(key=>!String(draft[key] ?? '').trim())) return setError('Completa los campos obligatorios del detalle.');
    if (Number(draft.dimp_cantidad)<=0 || Number(draft.dimp_valor)<0) return setError('Revisa la cantidad y el valor.');
    const amount=Number(draft.valor_asignado_oc);
    if (!(amount>0 && amount<=item.available)) return setError('El valor debe ser positivo y no superar el saldo disponible.');
    setError('');
    submit('cost-assign',{...draft,dimp_observacion:item.detalle,ordcos_id:order,detalle_orden:item.id_detalle,
      valor_asignado_oc:amount});
  }

  const feedback = <>{error && <AlertMessage type="error">{error}</AlertMessage>}
    {notice && <AlertMessage type="success">{notice}</AlertMessage>}</>;
  const requiredMark = (isRequired:boolean) => isRequired && <span aria-hidden="true" style={{color:'#dc2626',marginLeft:3}}>*</span>;
  const field = (key:string) => ({id:`impresos-detail-${key}`,style:control,value:draft[key] ?? '',
    onChange:event=>setDraft({...draft,[key]:event.target.value})});
  const select = (title:string,key:string,items:Option[],isRequired=false) => {
    const controlId=`impresos-detail-${key}`;
    return <div><label htmlFor={controlId} style={label}>{title}{requiredMark(isRequired)}</label><select id={controlId}
      required={isRequired} aria-required={isRequired}
      value={String(draft[key] ?? '')} onChange={event=>setDraft({...draft,[key]:event.target.value})}
      style={{...control,cursor:'pointer'}}><option value="">Selecciona</option>
      {items.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </select></div>;
  };
  const inputField = (title:string,key:string,type='text',isRequired=false) => <div>
    <label htmlFor={`impresos-detail-${key}`} style={label}>{title}{requiredMark(isRequired)}</label>
    <input type={type} required={isRequired} aria-required={isRequired} {...field(key)} />
  </div>;
  const textArea = (title:string,key:string,full=false) => <div style={full?{gridColumn:'1 / -1'}:undefined}>
    <label htmlFor={`impresos-detail-${key}`} style={label}>{title}</label>
    <textarea {...field(key)} rows={2} style={{...control,height:'auto',padding:'9px 13px',resize:'vertical',fontFamily:'inherit'}} />
  </div>;
  const orderLookupPanel = <div role="dialog" aria-modal="true" aria-label="Asociar detalle de orden de costo"
    style={{position:'fixed',inset:0,zIndex:1000,background:'rgba(15,23,42,.45)',display:'grid',placeItems:'center',padding:18}}>
    <section id="impresos-cost-order-lookup" style={{...panel,width:'min(1040px,100%)',maxHeight:'calc(100vh - 36px)',overflow:'auto'}}>
    <h2 style={{margin:0,fontSize:16}}>Orden de costo</h2>
    {feedback}
    <div style={{display:'flex',gap:10,alignItems:'end'}}>
      <div style={{flex:1}}>
        <label htmlFor="impresos-detail-order" style={label}>Número de OC</label>
        <input id="impresos-detail-order" style={control} value={order}
          onChange={e=>{setOrder(e.target.value.replace(/[^0-9]/g,'').slice(0,20));setCosts(undefined);setSelectedCost(undefined);setNotice('');}} />
      </div>
      <button style={button} disabled={!order || busy} onClick={()=>submit('cost-search',{ordcos_id:order})}>
        {busy?'Consultando…':'Consultar'}
      </button>
       <button style={button} disabled={busy} onClick={()=>{setOrderLookup(false);setDraft(undefined);setCosts(undefined);setSelectedCost(undefined);setError('');setNotice('');}}>Cancelar</button>
     </div>
     {costs && <div style={{overflowX:'auto',marginTop:16}}><table style={{width:'100%',minWidth:720,borderCollapse:'collapse',textAlign:'left'}}>
       <thead><tr>{['Detalle de OC','Total','Disponible',''].map(title=><th key={title} style={{padding:'0 10px 8px 0',color:'var(--muted)',fontSize:12,textTransform:'uppercase'}}>{title}</th>)}</tr></thead>
       <tbody>{costs.items.map(item=><tr key={item.id_detalle} style={{borderBottom:'1px solid var(--border)'}}>
         <td style={{padding:'12px 10px 12px 0'}}>{item.detalle}</td>
         <td style={{padding:'12px 10px 12px 0'}}>{fmtMoneyFull(item.total)}</td>
         <td style={{padding:'12px 10px 12px 0'}}>{fmtMoneyFull(item.available)}</td>
         <td style={{padding:'12px 0'}}>{!costs.historical && canSearch && item.available>0 && <button type="button" style={button} disabled={busy}
           onClick={()=>{setSelectedCost(item);setDraft({...draft,detalle_orden:item.id_detalle,ordcos_id:order,dimp_observacion:item.detalle,valor_asignado_oc:item.assigned});setError('');setNotice('');}}>Seleccionar detalle</button>}</td>
       </tr>)}</tbody>
     </table></div>}
     {selectedCost && draft && data && <>
       <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,marginTop:18}}>
         <strong>Detalle seleccionado: {selectedCost.detalle}</strong>
         <button type="button" style={button} disabled={busy} onClick={()=>setSelectedCost(undefined)}>Cambiar detalle</button>
       </div>
       <div className="impresos-detail-fields" style={{margin:'20px 0'}}>
       {select('Pieza','elemento_id',data.elements,true)}{select('Concepto','concp_id',data.concepts,true)}
      {inputField('Cantidad','dimp_cantidad','number',true)}{select('Unidad','unidad',data.units,true)}
      {inputField('Tintas','dimp_tintas','text',true)}{inputField('Área impresión','dimp_area_impresion')}
      {inputField('Área Visual','dimp_area_visual')}{inputField('Distribución','dimp_distribucion')}
      {textArea('Acabados','dimp_acabados')}{textArea('Material y Gramaje','dimp_material')}
       {textArea('Tamaño','dimp_tamano')}{textArea('Páginas','dimp_pagina')}
       {inputField('Valor','dimp_valor','number',true)}
       {inputField('Valor a asignar OC','valor_asignado_oc','number',true)}
       </div>
       <div style={{display:'flex',justifyContent:'flex-end',gap:10}}>
         <button type="button" style={primary} disabled={busy} onClick={()=>assign(selectedCost)}>{busy?'Agregando…':'Agregar detalle'}</button>
       </div>
     </>}
    </section>
  </div>;
  return <>
  <section style={{...panel,marginTop:20}}>
    <style>{`.imp-detail table{font-size:14px}
      .impresos-detail-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
      @media(max-width:900px){.impresos-detail-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:560px){.impresos-detail-fields{grid-template-columns:minmax(0,1fr)}}`}</style>
    <fieldset className="imp-detail" disabled={busy || disabled} style={{border:0,margin:0,padding:0,minWidth:0}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <h2 style={{margin:0,fontSize:16}}>Detalles</h2>
      </div>
      <p style={{margin:'4px 0 18px',color:'var(--muted)',fontSize:13}}>Resumen de piezas y acciones de detalle</p>
      {!draft && !orderLookup && feedback}
      {!data && !error && <div role="status">Cargando detalles…</div>}
      {data && <div style={{overflowX:'auto'}}><table style={{width:'100%',minWidth:620,borderCollapse:'collapse',textAlign:'left'}}>
        <thead><tr>{['#','Pieza','Orden de costo','Cantidad','Total','Acciones'].map(title=><th key={title} scope="col"
          style={{padding:'0 10px 8px 0',color:'var(--muted)',fontSize:12,fontWeight:700,textTransform:'uppercase',
            letterSpacing:'.04em',textAlign:title==='Total'?'right':'left'}}>{title}</th>)}</tr></thead>
        <tbody>{data.rows.map((row,i)=>{
          const linked = !!Number(row.ordcos_id);
          return <tr key={row.dimp_id} style={{borderBottom:'1px solid var(--border)'}}>
            <td style={{padding:'12px 10px 12px 0',fontSize:13}}>{i+1}</td>
            <td style={{padding:'12px 10px 12px 0',fontSize:13}}>{row.elemento || '—'}</td>
            <td style={{padding:'12px 10px 12px 0',fontSize:13}}>{row.ordcos_id || '—'}</td>
            <td style={{padding:'12px 10px 12px 0',fontSize:13}}>{row.dimp_cantidad}</td>
            <td style={{...moneyText,padding:'12px 10px 12px 0',textAlign:'right',fontWeight:700}}>{fmtMoneyFull(Number(row.dimp_total))}</td>
            <td style={{padding:'12px 0'}}>{row.historical ? <span style={{color:'var(--muted)',fontSize:12}}>Solo consulta</span> :
              <div style={{display:'flex',gap:6}}>
                {!linked && canEdit && <button type="button" title="Editar detalle" aria-label="Editar detalle"
                  onClick={()=>open(row)} style={{...button,width:36,height:36,padding:0,borderRadius:9,fontWeight:400}}>
                  <Icon d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" size={15} sw={1.8} />
                </button>}
                {(linked ? canSearch : canEdit) && <button type="button" title={linked?'Revertir costo':'Eliminar detalle'}
                  aria-label={linked?'Revertir costo':'Eliminar detalle'}
                  onClick={()=>setConfirm({action:linked?'cost-reverse':'detail-delete',body:row,
                    title:linked?'¿Eliminar el detalle y revertir el costo?':'¿Eliminar el detalle?'})}
                  style={{...button,width:36,height:36,padding:0,borderRadius:9,fontWeight:400,color:linked?'#b45309':'#dc2626'}}>
                  <Icon d={linked?'M3 10a9 9 0 1 1 2.6 6.4M3 4v6h6':'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14'} size={15} sw={1.8} />
                </button>}
              </div>}
            </td>
          </tr>;
        })}</tbody>
      </table>{!data.rows.length && <p>Sin detalles.</p>}</div>}
      {draft && !orderLookup && !confirm && <div role="dialog" aria-modal="true" aria-label="Detalle" style={{position:'fixed',inset:0,zIndex:1000,
        background:'rgba(15,23,42,.45)',display:'grid',placeItems:'center'}}>
         <div style={{...panel,width:'min(1040px,100%)',maxHeight:'calc(100vh - 36px)',overflow:'auto'}}>
           <h2 style={{margin:0,fontSize:16}}>{draft.dimp_id?'Editar detalle':orderLookup?'Agregar desde orden de costo':'Nuevo detalle'}</h2>
           {feedback}
            {(draft.dimp_id || draft.detalle_orden || canEdit) && <div className="impresos-detail-fields" style={{margin:'20px 0'}}>
              {select('Pieza','elemento_id',data.elements)}
              {select('Concepto','concp_id',data.concepts)}
              {inputField('Cantidad','dimp_cantidad','number')}
              {inputField('Tintas','dimp_tintas')}
              {textArea('Material y Gramaje','dimp_material')}
              {textArea('Tamaño','dimp_tamano')}
              {textArea('Páginas','dimp_pagina')}
              {textArea('Acabados','dimp_acabados')}
              {inputField('Área impresión','dimp_area_impresion')}
              {inputField('Área Visual','dimp_area_visual')}
              {inputField('Distribución','dimp_distribucion')}
              {select('Unidad','unidad',data.units)}
              {inputField('Valor','dimp_valor','number')}
              {draft.detalle_orden && inputField('Valor asignado OC','valor_asignado_oc','number')}
              <div><label htmlFor="impresos-detail-total" style={label}>Total</label><input id="impresos-detail-total" style={{...control,background:'var(--surface-2)'}} readOnly value={fmtMoneyFull(draft.detalle_orden ? Number(draft.valor_asignado_oc) :
                Number(draft.dimp_cantidad)*Number(draft.dimp_valor))} /></div>
              {textArea('Detalle','dimp_observacion',true)}
            </div>}
          <div style={{display:'flex',justifyContent:'flex-end',gap:10}}>
             <button style={button} onClick={()=>{setDraft(undefined);setOrderLookup(false);setError('');setNotice('');}}>Cancelar</button>
             {(draft.dimp_id || draft.detalle_orden || canEdit) && !orderLookup && <button style={primary} onClick={save}>Guardar detalle</button>}
          </div>
        </div>
      </div>}
    </fieldset>
    {confirm && <ConfirmDialog title={confirm.title} tone={confirm.action==='cost-assign'?'default':'danger'} loading={busy}
      onCancel={()=>setConfirm(undefined)} onConfirm={()=>submit(confirm.action,confirm.body)} />}
  </section>
  {orderLookup && orderLookupPanel}
  </>;
}
