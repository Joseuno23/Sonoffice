import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import Details from './impresos/Details';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';
import { changeClient, preview, type Defaults, type Fields, type Option } from './impresos/header';
import { base, button, control, grid, SearchSelect, panel, primary, moneyText } from './impresos/layout';

type Catalogs = { clients:Option[]; providers:Option[]; services:Option[]; defaults:Defaults };
type Related = { campaigns:Option[]; products:Option[]; contracts:Option[] };

export default function ImpresosBudgetForm() {
  const {id} = useParams();
  const navigate = useNavigate();
  const [data,setData] = useState<Catalogs>();
  const [fields,setFields] = useState<Fields>({});
  const [related,setRelated] = useState<Related>();
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const client = String(fields.pvcl_id_clie ?? '');

  useEffect(() => {
    let active = true;
    setData(undefined);
    setError('');
    api.getImpresosForm(id).then(result => {
      if (!active) return;
      if (!result.success) return setError(result.message);
      const {header,defaults} = result.data;
      setFields(header ?? {imp_desc:0,imp_iva:defaults.iva,imp_spa:defaults.spa,imp_ivaspa:defaults.ivaSpa});
      setData(result.data);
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
      if (result.success) setRelated(result.data);
      else setError(result.message);
    }).catch(()=>active && setError('No se pudieron cargar los catálogos.'));
    return () => { active = false; };
  },[client,id,data]);

  const ready = !!related && ['pvcl_id_clie','pvcl_id_prov','camp_id','pdcl_id','tpsv_id','contrato']
    .every(key => String(fields[key] ?? '') !== '');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !ready) return;
    setSaving(true);
    setError('');
    try {
      const result = await api.saveImpresosBudget(id,fields);
      if (!result.success) return setError(result.message);
      navigate(`${base}/listar`,{replace:true,state:{notice:`${result.message} N.º ${result.data.id}`}});
    } catch {
      setError('No se pudo guardar el presupuesto.');
    } finally {
      setSaving(false);
    }
  }

  const field = (key: string) => ({
    style:control, value:fields[key] ?? '', onChange:event => {
      const value = event.target.value;
      setFields(key === 'pvcl_id_clie' ? changeClient(fields,value,data.defaults) : {...fields,[key]:value});
    },
  });
  const select = (title:string,key:string,items?:Option[]) => <SearchSelect
    title={title} items={items} value={String(fields[key] ?? '')}
    onSelect={value => setFields(key === 'pvcl_id_clie'
      ? changeClient(fields,value,data.defaults) : {...fields,[key]:value})} />;
  const totals = preview(fields);
  const back = () => navigate(`${base}/listar`);
  const heading = {margin:0,fontSize:16};
  return <div style={{animation:'scfade .25s ease',maxWidth:1200,margin:'0 auto'}}>
    <form onSubmit={save}>
    <style>{`
      .impresos-budget-layout { display:grid; grid-template-columns:minmax(0,1.85fr) minmax(280px,1fr); gap:20px; align-items:start }
      @media(max-width:900px) { .impresos-budget-layout { grid-template-columns:minmax(0,1fr) } }
    `}</style>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:20,flexWrap:'wrap',marginBottom:22}}>
      <div>
        <div style={{display:'flex',gap:8,fontSize:13,color:'var(--muted)',marginBottom:11}}>
          <button type="button" onClick={back} disabled={saving}
            style={{border:0,background:'transparent',color:'inherit',padding:0,cursor:'pointer'}}>Presupuestos de Impresos</button>
          <span>›</span><span style={{color:'var(--fg-2)',fontWeight:600}}>{id ? `Editar #${id}` : 'Nuevo'}</span>
        </div>
        <h1 style={{margin:0,fontSize:'1.5rem'}}>{id ? `Editar presupuesto de impresos #${id}` : 'Nuevo presupuesto de impresos'}</h1>
      </div>
      <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
        <button type="button" disabled={saving} style={button} onClick={back}>{data ? 'Cancelar' : 'Volver'}</button>
        {data && <button disabled={saving || !ready} style={{...primary,opacity:saving || !ready ? .55 : 1}}>
          {saving ? 'Guardando…' : 'Guardar cabecera'}</button>}
      </div>
    </div>
    {error && <AlertMessage type="error" style={{marginBottom:16}}>{error}</AlertMessage>}
    {!error && (!data || (client && !related)) && <div role="status">Cargando…</div>}
    {data && <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}>
      <div className="impresos-budget-layout">
        <section style={panel}>
          <h2 style={heading}>Información general</h2>
          <p style={{margin:'4px 0 18px',color:'var(--muted)',fontSize:13}}>Datos principales del presupuesto</p>
          <div style={grid}>
          {select('Cliente','pvcl_id_clie',data.clients)}
          {select('Proveedor','pvcl_id_prov',data.providers)}
          {select('Campaña','camp_id',related?.campaigns)}
          {select('Producto','pdcl_id',related?.products)}
          {select('Servicio','tpsv_id',data.services)}
          {select('Contrato','contrato',related && [...related.contracts,{id:0,label:'No aplica'}])}
          <label>Orden del cliente<input {...field('imp_numorden')} /></label>
          <label>Cotización<input {...field('imp_numcotizacion')} /></label>
          <label>Observaciones<textarea {...field('imp_observacion')} /></label>
          <label>Observaciones de la orden<textarea {...field('ord_observacion')} /></label>
          </div>
        </section>
        <aside style={panel}>
          <h2 style={heading}>Valores</h2>
          <div style={{...grid,gap:12,margin:'16px 0'}}>
            {[['Descuento','imp_desc'],['IVA','imp_iva'],['SPA','imp_spa']].map(([label,key]) =>
              <label key={key}>{label} %<input type="number" step="any" {...field(key)} /></label>)}
            <label>IVA sobre SPA %<input type="number" step="any" readOnly style={control} value={fields.imp_ivaspa} /></label>
          </div>
          <div aria-live="polite">
            {Object.entries({Valor:totals.value,'Total descuento':-totals.discount,
              'Base posterior al descuento':totals.value-totals.discount,'Total IVA':totals.tax,
              'Total SPA':totals.spa,'Total IVA SPA':totals.spaTax}).map(([label,value]) =>
              <div key={label} style={{display:'flex',justifyContent:'space-between',marginTop:10,fontSize:13.5}}>
                <span>{label}</span><b style={moneyText}>{fmtMoneyFull(value)}</b>
              </div>)}
            <div style={{display:'flex',justifyContent:'space-between',borderTop:'1px solid var(--border)',
              paddingTop:13,marginTop:14,fontSize:16,fontWeight:850}}>
              <span>Total</span><span style={moneyText}>{fmtMoneyFull(totals.total)}</span>
            </div>
          </div>
        </aside>
      </div>
    </fieldset>}
    </form>
    {id && data && <Details key={id} id={id} disabled={saving}
      onValue={value=>setFields(previous=>({...previous,imp_valor:value}))} />}
  </div>;
}
