import {useEffect,useState} from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import AlertMessage from '../../components/AlertMessage';
import {fmtMoneyFull} from '../../lib/format';
import {api} from '../../services/api';
import {button,control,grid,panel,primary,SearchSelect} from './layout';
import type {Fields,Option} from './header';

type Props = {id?:string;disabled?:boolean;onValue?:(value:number)=>void};
type Catalogs = {actions:string[];rows:Fields[];elements:Option[];concepts:Option[];units:Option[]};
type Cost = {id_detalle:number;detalle:string;total:number;available:number};
const extras = [ ['Tintas','dimp_tintas'],['Área de impresión','dimp_area_impresion'],['Área visual','dimp_area_visual'],
  ['Distribución','dimp_distribucion'],['Acabados','dimp_acabados'],['Material','dimp_material'],
  ['Tamaño','dimp_tamano'],['Páginas','dimp_pagina'],['Observaciones','dimp_observacion'] ];
const required = ['elemento_id','concp_id','unidad','dimp_cantidad','dimp_tintas','dimp_valor'];
const empty = {dimp_cantidad:1,dimp_valor:0};

export default function Details({id,disabled,onValue}:Props={}) {
  const [data,setData] = useState<Catalogs>();
  const [draft,setDraft] = useState<Fields>();
  const [order,setOrder] = useState('');
  const [costs,setCosts] = useState<{historical:boolean;items:Cost[]}>();
  const [confirm,setConfirm] = useState<{action:string;body:Fields;title:string}>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const can = (action:string) => data?.actions.includes(action);
  const canSearch = can('cost-search');

  async function load() {
    const response = await api.impresosDetails(id,'detail-list');
    if (!response.success) throw new Error(response.message);
    setData(response.data);
  }
  useEffect(()=>{
    load().catch(e=>setError(e.message || 'No se pudieron cargar los detalles.'));
  },[id]);

  function open(row?:Fields) {
    setError('');
    setNotice('');
    setCosts(undefined);
    setOrder('');
    setDraft(row || empty);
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
        setCosts(result.data);
        setNotice(result.data.historical ? 'Orden histórica de solo consulta.' :
          result.data.items.length ? result.message : 'La orden no tiene detalles.');
        return;
      }
      setDraft(undefined);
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

  const feedback = <>{error && <AlertMessage type="error">{error}</AlertMessage>}
    {notice && <AlertMessage type="success">{notice}</AlertMessage>}</>;
  const field = (key:string) => ({style:control,value:draft[key] ?? '',
    onChange:event=>setDraft({...draft,[key]:event.target.value})});
  const select = (title:string,key:string,items:Option[]) => <SearchSelect title={title} items={items}
    value={String(draft[key] ?? '')} onSelect={value=>setDraft({...draft,[key]:value})} />;
  return <section style={{...panel,marginTop:20}}>
    <style>{`.imp-detail table{width:100%;border-collapse:collapse;font-size:14px}
      .imp-detail :is(td,th){padding:12px;text-align:left;border-bottom:1px solid var(--border)}
      .imp-detail th{color:var(--muted);font-size:12px}`}</style>
    <fieldset className="imp-detail" disabled={busy || disabled} style={{border:0,margin:0,padding:0,minWidth:0}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <h2 style={{fontSize:16}}>Detalles</h2>
        {(can('detail-add') || canSearch) && <button style={primary} onClick={()=>open()}>
          {can('detail-add')?'Agregar detalle':'Consultar orden'}</button>}
      </div>
      {!draft && feedback}
      {!data && !error && <div role="status">Cargando detalles…</div>}
      {data && <div style={{overflowX:'auto'}}><table>
        <thead><tr>{['#','Pieza','Orden de costo','Cantidad','Total','Acciones'].map(s=><th key={s}>{s}</th>)}</tr></thead>
        <tbody>{data.rows.map((row,i)=>{
          const linked = !!Number(row.ordcos_id);
          const action = linked?'cost-reverse':'detail-delete';
          return <tr key={row.dimp_id}><td>{i+1}</td><td>{row.elemento}</td><td>{row.ordcos_id || '—'}</td>
            <td>{row.dimp_cantidad}</td><td>{fmtMoneyFull(Number(row.dimp_total))}</td>
            {row.historical ? <td>Solo consulta</td> : <td>
              {!linked && can('detail-edit') && <button style={button} onClick={()=>open(row)}>Editar</button>}
              {can(action) && <button style={button} onClick={()=>setConfirm({action,body:row,
                title:linked?'¿Eliminar el detalle y revertir el costo?':'¿Eliminar el detalle?'})}>{linked?'Revertir':'Eliminar'}</button>}
            </td>}</tr>;
        })}</tbody>
      </table>{!data.rows.length && <p>Sin detalles.</p>}</div>}
      {draft && !confirm && <div role="dialog" aria-modal="true" aria-label="Detalle" style={{position:'fixed',inset:0,zIndex:1000,
        background:'rgba(15,23,42,.45)',display:'grid',placeItems:'center'}}>
        <div style={{...panel,width:'min(920px,94vw)',maxHeight:'90vh',overflow:'auto'}}>
          <h2>{draft.dimp_id?'Editar detalle':'Nuevo detalle'}</h2>
          {feedback}
          {canSearch && !draft.dimp_id && !draft.detalle_orden && <>
            <label>Orden de costo<input style={control} value={order} onChange={e=>{setOrder(e.target.value);setCosts(undefined);setNotice('');}} /></label>
            <button style={button} disabled={!order} onClick={()=>submit('cost-search',{ordcos_id:order})}>Buscar orden</button>
            {costs && <table><thead><tr><th>Detalle</th><th>Total</th><th>Disponible</th><th></th></tr></thead>
              <tbody>{costs.items.map(item=><tr key={item.id_detalle}><td>{item.detalle}</td><td>{fmtMoneyFull(item.total)}</td>
                <td>{fmtMoneyFull(item.available)}</td><td>{!costs.historical && can('cost-assign') && item.available>0 &&
                  <button style={button} onClick={()=>setDraft({...draft,ordcos_id:order,detalle_orden:item.id_detalle,
                    dimp_observacion:item.detalle,valor_asignado_oc:item.available})}>Asignar</button>}</td></tr>)}</tbody></table>}
          </>}
          {(draft.dimp_id || draft.detalle_orden || can('detail-add')) && <div style={{...grid,margin:'20px 0'}}>
            {select('Pieza','elemento_id',data.elements)}{select('Concepto','concp_id',data.concepts)}
            {select('Unidad','unidad',data.units)}
            <label>Cantidad<input type="number" {...field('dimp_cantidad')} /></label>
            {extras.map(([title,key],index)=><label key={key}>{title}{index<4?<input {...field(key)} />:<textarea {...field(key)} />}</label>)}
            <label>Valor unitario<input type="number" step="any" {...field('dimp_valor')} /></label>
            {draft.detalle_orden && <label>Valor asignado OC #{order}<input type="number" step="any" {...field('valor_asignado_oc')} /></label>}
            <label>Total<input style={control} readOnly value={fmtMoneyFull(draft.detalle_orden ? Number(draft.valor_asignado_oc) :
              Number(draft.dimp_cantidad)*Number(draft.dimp_valor))} /></label>
          </div>}
          <div style={{display:'flex',justifyContent:'flex-end',gap:10}}>
            <button style={button} onClick={()=>{setDraft(undefined);setError('');setNotice('');}}>Cancelar</button>
            {(draft.dimp_id || draft.detalle_orden || can('detail-add')) && <button style={primary} onClick={save}>Guardar detalle</button>}
          </div>
        </div>
      </div>}
    </fieldset>
    {confirm && <ConfirmDialog title={confirm.title} tone={confirm.action==='cost-assign'?'default':'danger'} loading={busy}
      onCancel={()=>setConfirm(undefined)} onConfirm={()=>submit(confirm.action,confirm.body)} />}
  </section>;
}
