import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import Details from './impresos/Details';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';
import { changeClient, preview, type Defaults, type Fields, type Option } from './impresos/header';
import { base, button, control, grid, label, SearchSelect, panel, primary, moneyText } from './impresos/layout';

type Catalogs = { clients:Option[]; providers:Option[]; services:Option[]; defaults:Defaults };
type Related = { campaigns:Option[]; products:Option[]; contracts:Option[] };
const includeCurrent = (items:Option[]|undefined,value:unknown,labelValue:unknown):Option[] => {
  const id=Number(value), label=String(labelValue ?? '').trim(), options=items ?? [];
  return id && label && !options.some(option=>Number(option.id)===id) ? [...options,{id,label}] : options;
};

export default function ImpresosBudgetForm() {
  const {id} = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [data,setData] = useState<Catalogs>();
  const [editable,setEditable] = useState(!id);
  const [fields,setFields] = useState<Fields>({});
  const [related,setRelated] = useState<Related>();
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [detailRequest,setDetailRequest] = useState<{fromOrder:boolean}|null>(null);
  const [detailActions,setDetailActions] = useState<string[]>([]);
  const [notice,setNotice] = useState('');
  const client = String(fields.pvcl_id_clie ?? '');

  useEffect(()=>{
    const state=location.state as {createdImpresosMessage?:string}|null;
    if(!id || !state?.createdImpresosMessage) return;
    setNotice(state.createdImpresosMessage);
    navigate(location.pathname,{replace:true,state:null});
  },[id,location.pathname,location.state,navigate]);

  useEffect(() => {
    let active = true;
    setData(undefined);
    setEditable(!id);
    setError('');
    api.getImpresosForm(id).then(result => {
      if (!active) return;
      if (!result.success) return setError(result.message);
      const {header,defaults} = result.data;
      setEditable(result.data.editable ?? !id);
      setFields(header ?? {imp_desc:0,imp_iva:defaults.iva,imp_spa:defaults.spa,imp_ivaspa:defaults.ivaSpa});
      setData({...result.data,
        clients:includeCurrent(result.data.clients,header?.pvcl_id_clie,header?.cliente),
        providers:includeCurrent(result.data.providers,header?.pvcl_id_prov,header?.proveedor),
        services:includeCurrent(result.data.services,header?.tpsv_id,header?.servicio),
      });
    }).catch(()=>active && setError('No se pudo cargar el presupuesto.'));
    return () => { active = false; };
  },[id]);

  useEffect(() => {
    let active = true;
    setRelated(undefined);
    if (!client || !data) return;
    setError('');
    api.getImpresosOptions(client,!!id).then(result => {
      if (!active) return;
      if (result.success) setRelated(editable ? result.data : {
        campaigns:includeCurrent(result.data.campaigns,fields.camp_id,fields.campana),
        products:includeCurrent(result.data.products,fields.pdcl_id,fields.producto),
        contracts:includeCurrent(result.data.contracts,fields.contrato,fields.contrato_label),
      });
      else setError(result.message);
    }).catch(()=>active && setError('No se pudieron cargar los catálogos.'));
    return () => { active = false; };
  },[client,id,data]);

  const ready = !!related && ['pvcl_id_clie','pvcl_id_prov','camp_id','pdcl_id','tpsv_id','contrato']
    .every(key => String(fields[key] ?? '') !== '');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !ready || (!!id && !editable)) return;
    setSaving(true);
    setError('');
    try {
      const result = await api.saveImpresosBudget(id,fields);
      if (!result.success) return setError(result.message);
       navigate(`${base}/${result.data.id}/editar`,{state:{createdImpresosMessage:result.message || `Presupuesto de Impresos #${result.data.id} creado correctamente.`}});
    } catch {
      setError('No se pudo guardar el presupuesto.');
    } finally {
      setSaving(false);
    }
  }

  const field = (key: string) => ({
    id:`impresos-${key}`, style:control, value:fields[key] ?? '', disabled:saving || (!!id && !editable), onChange:event => {
      const value = event.target.value;
      setFields(key === 'pvcl_id_clie' ? changeClient(fields,value,data.defaults) : {...fields,[key]:value});
    },
  });
  const select = (title:string,key:string,items?:Option[],required=false) => {
    return <SearchSelect title={title} items={items} value={String(fields[key] ?? '')} disabled={saving || !items?.length}
      onSelect={value=>setFields({...fields,[key]:value})} required={required} />;
  };
  const inputField = (title:string,key:string) => <div><label htmlFor={`impresos-${key}`} style={label}>{title}</label><input {...field(key)} /></div>;
  const totals = preview(fields);
  const back = () => navigate(`${base}/listar`);
  const heading = {margin:0,fontSize:16};
  return <div style={{animation:'scfade .25s ease',margin:'0 auto'}}>
    <form onSubmit={save}>
    <style>{`
      .impresos-budget-layout { display:grid; grid-template-columns:minmax(0,1.85fr) minmax(280px,1fr); gap:20px; align-items:start }
      @media(max-width:900px) { .impresos-budget-layout { grid-template-columns:minmax(0,1fr) } .impresos-budget-layout aside { min-width:0 } }
    `}</style>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:20,flexWrap:'wrap',marginBottom:22}}>
      <div>
        <div style={{display:'flex',gap:8,fontSize:13,color:'var(--muted)',marginBottom:11}}>
          <button type="button" onClick={back} disabled={saving}
            style={{border:0,background:'transparent',color:'inherit',padding:0,cursor:'pointer'}}>Presupuestos de Impresos</button>
        <span>›</span><span style={{color:'var(--fg-2)',fontWeight:600}}>{id ? `${editable?'Editar':'Ver'} #${id}` : 'Nuevo'}</span>
      </div>
        <h1 style={{margin:0,fontSize:'1.5rem'}}>{id ? `${editable?'Editar':'Ver'} presupuesto de impresos #${id}` : 'Nuevo presupuesto de impresos'}</h1>
      </div>
      <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
        <button type="button" disabled={saving} style={button} onClick={back}>{data ? 'Cancelar' : 'Volver'}</button>
        {id && editable && data && detailActions.includes('edit') &&
          <button type="button" disabled={saving} style={button} onClick={()=>setDetailRequest({fromOrder:false})}>Agregar detalle</button>}
        {id && editable && data && detailActions.includes('add-order') &&
          <button type="button" disabled={saving} style={button} onClick={()=>setDetailRequest({fromOrder:true})}>Agregar desde orden de costo</button>}
        {data && (!id || editable) && <button disabled={saving || !ready} style={{...primary,opacity:saving || !ready ? .55 : 1}}>
          {saving ? 'Guardando…' : 'Guardar cabecera'}</button>}
      </div>
    </div>
    {error && <AlertMessage type="error" style={{marginBottom:16}}>{error}</AlertMessage>}
    {notice && <AlertMessage type="success" style={{marginBottom:16}}>{notice}</AlertMessage>}
    {id && data && !editable && <div role="status" style={{marginBottom:16,padding:'11px 14px',borderRadius:10,color:'#b45309',background:'rgba(245,158,11,.12)'}}>
      Este presupuesto está en estado de solo lectura. Puedes consultar su contenido, pero no modificarlo.
    </div>}
    {!error && (!data || (client && !related)) && <div role="status">Cargando…</div>}
    {data && <fieldset disabled={saving || (!!id && !editable)} style={{border:0,padding:0,margin:0,minWidth:0}}>
      <div className="impresos-budget-layout">
        <div style={{display:'flex',flexDirection:'column',gap:20,minWidth:0}}>
          <section style={panel}>
            <h2 style={heading}>Información general</h2>
            <p style={{margin:'4px 0 18px',color:'var(--muted)',fontSize:13}}>Datos principales del presupuesto</p>
            <div style={grid}>
               <SearchSelect title="Cliente" items={data.clients} value={client} disabled={saving || (!!id && !editable)}
                onSelect={value=>setFields(changeClient(fields,value,data.defaults))} />
               <SearchSelect title="Proveedor" items={data.providers} value={String(fields.pvcl_id_prov ?? '')} disabled={saving || (!!id && !editable)}
                onSelect={value=>setFields({...fields,pvcl_id_prov:value})} />
              {select('Campaña','camp_id',related?.campaigns,true)}
              {select('Producto','pdcl_id',related?.products,true)}
              {select('Servicio','tpsv_id',data.services,true)}
              {select('Contrato','contrato',related && [...related.contracts,{id:0,label:'No aplica'}],true)}
              {inputField('Orden cliente','imp_numorden')}
              {inputField('No. cotización','imp_numcotizacion')}
            </div>
          </section>
        </div>
        <aside style={{display:'flex',flexDirection:'column',gap:20,minWidth:0}}>
          <section style={panel}>
            <h2 style={heading}>Valores</h2>
            <div style={{...grid,gap:12,margin:'16px 0'}}>
              {[['Descuento','imp_desc'],['IVA','imp_iva'],['SPA','imp_spa']].map(([title,key]) =>
                <div key={key}><label htmlFor={`impresos-${key}`} style={label}>{title} %</label>
                  <input type="number" step="any" {...field(key)} /></div>)}
              <div><label htmlFor="impresos-imp-ivaspa" style={label}>IVA sobre SPA %</label>
                <input id="impresos-imp-ivaspa" type="number" readOnly style={{...control,background:'var(--surface-2)'}} value={fields.imp_ivaspa} /></div>
            </div>
            <div aria-live="polite">
              {Object.entries({Valor:totals.value,'Total descuento':-totals.discount,
                'Base posterior al descuento':totals.value-totals.discount,'Total IVA':totals.tax,
                'Total SPA':totals.spa,'Total IVA SPA':totals.spaTax}).map(([title,value]) =>
                <div key={title} style={{display:'flex',justifyContent:'space-between',marginTop:10,fontSize:13.5}}>
                  <span>{title}</span><b style={moneyText}>{fmtMoneyFull(value)}</b>
                </div>)}
              <div style={{display:'flex',justifyContent:'space-between',borderTop:'1px solid var(--border)',
                paddingTop:13,marginTop:14,fontSize:16,fontWeight:850}}>
                <span>Total</span><span style={moneyText}>{fmtMoneyFull(totals.total)}</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </fieldset>}
    </form>
    {id && data && <Details key={id} id={id} disabled={saving || !editable} request={detailRequest}
      onRequestHandled={()=>setDetailRequest(null)}
      onActions={setDetailActions}
      onValue={value=>setFields(previous=>({...previous,imp_valor:value}))} />}
    {data && <section style={{...panel,marginTop:20}}>
      <h2 style={heading}>Observaciones</h2>
      <div style={{...grid,marginTop:16}}>
        <div><label htmlFor="impresos-imp_observacion" style={label}>Observación presupuesto</label>
          <textarea {...field('imp_observacion')} rows={3} style={{...control,height:'auto',padding:'11px 13px',resize:'vertical',fontFamily:'inherit'}} /></div>
        <div><label htmlFor="impresos-ord_observacion" style={label}>Observación orden</label>
          <textarea {...field('ord_observacion')} rows={3} style={{...control,height:'auto',padding:'11px 13px',resize:'vertical',fontFamily:'inherit'}} /></div>
      </div>
    </section>}
  </div>;
}
