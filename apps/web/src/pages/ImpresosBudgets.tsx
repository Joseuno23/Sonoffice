import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import PageHeader from '../components/PageHeader';
import { fmtMoneyFull } from '../lib/format';
import { api } from '../services/api';
import type { Option } from './impresos/header';
import { base, moneyText } from './impresos/layout';
import { TableSkeleton } from '../components/Skeletons';
import ToastMessage from '../components/ToastMessage';
import { Icon } from '../lib/icons';
import type { CSSProperties } from 'react';

type Row = {
  id:number; fecha:string; cliente:string; proveedor:string; campana:string; usuario:string;
  estado:string; orden:string; total:number; actions:string[];
};
type Result = { rows:Row[]; total:number; pageSize:number; page:number; moduleActions:string[]; statuses:Option[] };
const initial = { search:'', status:'', page:'1' };
const border = '1px solid var(--border,#e5e8ec)';
const surface = 'var(--surface,#fff)';
const muted = 'var(--muted,#64748b)';
const cell = { padding:'13px 16px', fontSize:13, color:'var(--fg-2,#334155)' };
const th: CSSProperties = {
  padding:'11px 16px', fontSize:11, fontWeight:700, letterSpacing:'.06em',
  textTransform:'uppercase', color:muted, borderBottom:border,
};
const bar: CSSProperties = { display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' };
const nav = (disabled:boolean): CSSProperties => ({
  display:'flex', alignItems:'center', gap:6, height:34, padding:'0 14px', borderRadius:9,
  border, background:surface, fontSize:13, fontWeight:600, opacity:disabled ? .55 : 1,
  cursor:disabled ? 'default' : 'pointer', color:disabled ? 'var(--faint,#cbd5e1)' : cell.color,
});

function Badge({ value }: { value:string }) {
  if (!value) return <span style={{color:muted}}>—</span>;
  const name = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const [color, background] = /^activ[oa]$/.test(name) ? ['#047857', 'rgba(16,185,129,.14)']
    : /^impres[oa]$/.test(name) ? ['#0369a1', 'rgba(56,189,248,.16)']
    : /^anulad[oa]$/.test(name) ? ['#b91c1c', 'rgba(239,68,68,.12)']
    : ['#475569', 'rgba(148,163,184,.16)'];
  return <span style={{display:'inline-flex', alignItems:'center', gap:6, padding:'3px 10px',
    borderRadius:7, fontSize:11.5, fontWeight:700, color, background}}>
    <span style={{width:6, height:6, borderRadius:999, background:'currentColor'}} />{value}
  </span>;
}

export default function ImpresosBudgets() {
  const navigate = useNavigate();
  const location = useLocation();
  const [search,setSearch] = useState('');
  const [menu,setMenu] = useState<{id:number; x:number; y:number}>();
  const [query,setQuery] = useState(initial);
  const [data,setData] = useState<Result>();
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState(location.state?.notice);

  useEffect(() => {
    if (search.trim() === query.search) return;
    const timer = setTimeout(() => {
      setQuery(previous => ({...previous, search:search.trim(), page:'1'}));
    }, 350);
    return () => clearTimeout(timer);
  }, [search, query.search]);

  useEffect(() => {
    let active = true;
    setMenu(undefined);
    setLoading(true);
    setError('');
    api.getImpresosBudgets(query).then(result => {
      if (!active) return;
      if (result.success) setData(result.data);
      else setError(result.message);
    }).catch(() => active && setError('No se pudo consultar el listado.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  },[query]);

  const page = Number(query.page);
  const go = (target:number) => setQuery({...query, page:String(target)});
  const filtered = query.search || query.status;
  const start = data ? (page-1)*data.pageSize : 0;
  const pages = data ? Math.max(1,Math.ceil(data.total / data.pageSize)) : 1;
  return <>
    <PageHeader crumb="Medios · Presupuestos" title="Presupuestos de Impresos"
      sub="Consulta y da seguimiento a los presupuestos de impresos."
      primary={data?.moduleActions.includes('create') ? {label:'Nuevo presupuesto',onClick:()=>navigate(`${base}/nuevo`)} : undefined} />
    {error && <AlertMessage type="error" style={{marginBottom:14}}>{error}</AlertMessage>}
    <div style={{background:surface, border, borderRadius:16, boxShadow:'var(--shadow)', overflow:'hidden'}}>
      <div style={{...bar, padding:'14px 18px', borderBottom:border}}>
        <input id="impresos-budget-search" aria-label="Buscar presupuestos de impresos" value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Buscar por presupuesto, cliente, proveedor, campaña, orden o usuario…"
          style={{flex:1, minWidth:240, minHeight:38, padding:'9px 11px', borderRadius:9, border,
            background:'var(--surface-2,#f7f8fa)', color:'var(--fg)', fontSize:13}} />
        <div style={{...bar,gap:6}}>
          {[{id:'', label:'Todos'}, ...(data?.statuses ?? [])].map(option => {
            const status = String(option.id);
            const active = query.status === status;
            return <button key={status} aria-pressed={active} onClick={()=>setQuery({...query,status,page:'1'})}
              style={{...nav(false), padding:'0 13px', borderRadius:8, fontSize:12.5,
                background:active ? 'var(--primary,#0f172a)' : surface,
                color:active ? 'var(--primary-fg,#fff)' : cell.color}}>{option.label}</button>;
          })}
        </div>
      </div>
      {loading ? <TableSkeleton /> : error ? null : data?.rows.length ? <>
        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',minWidth:980,textAlign:'left',borderCollapse:'collapse'}}>
            <thead><tr style={{background:'var(--surface-2,#f7f8fa)'}}>
              {['Presupuesto','Cliente','Proveedor','Campaña','Usuario','Estado'].map(title =>
                <th style={th} key={title}>{title}</th>)}
              <th style={{...th,textAlign:'right'}}>Total</th><th style={th} aria-label="Acciones" />
            </tr></thead>
            <tbody>{data.rows.map(row => <tr key={row.id} style={{borderBottom:border}}>
              <td style={{...cell,fontFamily:'JetBrains Mono,monospace',fontWeight:700}}>
                #{row.id}
                <div style={{color:muted,fontSize:11,marginTop:3}}>
                  {row.fecha ? new Date(row.fecha.slice(0,10)+'T00:00:00').toLocaleDateString('es-CO') : 'Sin registro'}
                </div>
              </td>
              {[row.cliente,row.proveedor,row.campana,row.usuario].map((value,i) =>
                <td style={{...cell,maxWidth:i===2 ? 200 : 220}} key={i}>{value || '—'}</td>)}
              <td style={cell}><Badge value={row.estado} /></td>
              <td style={{...cell,...moneyText,textAlign:'right',fontWeight:600,whiteSpace:'nowrap'}}>
                {fmtMoneyFull(Number(row.total || 0))}
              </td>
              <td style={{...cell,textAlign:'right'}}>{row.actions.includes('edit') ?
                <button title="Acciones" aria-label="Acciones" onClick={event => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setMenu({id:row.id,x:rect.right,y:rect.bottom});
                }} style={{width:32,height:32,border,background:surface,borderRadius:8,color:muted,
                  cursor:'pointer',display:'inline-grid',placeItems:'center'}}>
                  <Icon d="M12 6h.01M12 12h.01M12 18h.01" size={18} sw={2.5} />
                </button> : <span style={{color:'var(--faint)'}}>—</span>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div style={{...bar,padding:'13px 18px',borderTop:border,justifyContent:'space-between',fontSize:12.5}}>
          <div style={{color:muted}}>Mostrando <b>{start+1}–{start+data.rows.length}</b> de <b>{data.total.toLocaleString('es-CO')}</b> presupuestos</div>
          <div style={{...bar,gap:8}}>
            <button onClick={()=>go(page-1)} disabled={page<=1} style={nav(page<=1)}>
              <Icon d="M15 6l-6 6 6 6" size={15} sw={2} />Anterior</button>
            <span style={{fontWeight:600,fontFamily:'JetBrains Mono,monospace'}}>{page} / {pages.toLocaleString('es-CO')}</span>
            <button onClick={()=>go(page+1)} disabled={page>=pages} style={nav(page>=pages)}>
              Siguiente<Icon d="M9 6l6 6-6 6" size={15} sw={2} /></button>
          </div>
        </div>
      </> : <div role="status" style={{padding:'70px 20px',textAlign:'center',color:muted}}>
        {filtered ? 'No encontramos presupuestos que coincidan con los filtros aplicados.' : 'Todavía no hay presupuestos de impresos.'}
        {filtered && <button style={{...nav(false),margin:'16px auto 0'}} onClick={()=>{
          setSearch('');
          setQuery(initial);
        }}>Limpiar filtros</button>}
      </div>}
    </div>
    {menu && <>
      <div onClick={()=>setMenu(undefined)} style={{position:'fixed',inset:0,zIndex:40}} />
      <div style={{position:'fixed',top:`min(${menu.y+6}px, 100vh - 60px)`,left:Math.max(0,menu.x-190),
        width:190,zIndex:41,background:surface,border,borderRadius:10,boxShadow:'var(--shadow-lg)',padding:6}}>
        <button style={{...nav(false),border:0,width:'100%'}} onClick={()=>navigate(`${base}/${menu.id}/editar`)}>
          <Icon d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" size={16} sw={2} />Editar
        </button>
      </div>
    </>}
    <ToastMessage type="success" message={notice} onDismiss={()=>setNotice('')} />
  </>;
}
