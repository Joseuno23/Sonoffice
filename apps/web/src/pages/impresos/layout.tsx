import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icon } from '../../lib/icons';
import type { Option } from './header';

export const base = '/medios/presupuestos/impreso';
export const panel: CSSProperties = {
  background:'var(--surface,#fff)', border:'1px solid var(--border,#e6e8ec)', borderRadius:16,
  padding:'22px 24px', boxShadow:'var(--shadow)', minWidth:0,
};
export const label: CSSProperties = { display:'block',fontSize:13,fontWeight:600,color:'var(--fg-2,#334155)',marginBottom:8 };
export const grid: CSSProperties = {
  display:'grid', gridTemplateColumns:'repeat(2,minmax(0,1fr))',
  gap:'16px 18px', fontSize:13, fontWeight:600, color:'var(--fg-2)',
};
export const control: CSSProperties = {
  display:'block', width:'100%', boxSizing:'border-box', height:44, padding:'0 13px',
  background:'var(--surface,#fff)', border:'1px solid var(--border-strong,#d5d9e0)', borderRadius:10,
  color:'var(--fg,#0f172a)', fontSize:14, fontFamily:'inherit', fontWeight:400, letterSpacing:'normal', outline:'none',
};
export const button: CSSProperties = {
  display:'inline-flex', alignItems:'center', justifyContent:'center', width:'auto', height:40,
  padding:'0 15px', border:'1px solid var(--border-strong,#d5d9e0)', background:'var(--surface,#fff)',
  color:'var(--fg-2,#334155)', borderRadius:10, cursor:'pointer', fontSize:13, fontWeight:700,
};
export const primary: CSSProperties = { ...button, border:0, background:'var(--primary,#0f172a)', color:'white' };
export const moneyText: CSSProperties = { fontFamily:'Inter, system-ui, sans-serif', fontVariantNumeric:'tabular-nums' };

type SelectProps = {
  title:string;
  items?:Option[];
  value:string;
  onSelect:(value:string)=>void;
  disabled?:boolean;
  required?:boolean;
};

export function SearchSelect({ title, items, value, onSelect, disabled=false, required=false }: SelectProps) {
  const [query,setQuery] = useState<string>();
  const [active,setActive] = useState(0);
  const selected = items?.find(option => String(option.id) === value);
  const matching = items?.filter(option => option.label.toLowerCase().includes(query?.trim().toLowerCase() || ''));
  const controlId = `impresos-${title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
  const searchId = `${controlId}-search`;
  const key = (event:KeyboardEvent<HTMLInputElement>) => {
    if (event.key==='ArrowDown') { event.preventDefault(); setActive(index=>Math.min(index+1,(matching?.length??0)-1)); }
    else if (event.key==='ArrowUp') { event.preventDefault(); setActive(index=>Math.max(index-1,0)); }
    else if (event.key==='Enter' && matching?.[active]) {
      event.preventDefault(); onSelect(String(matching[active].id)); setQuery(undefined);
    } else if (event.key==='Escape') setQuery(undefined);
  };
  return <div style={{position:'relative'}} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setQuery(undefined);
  }}>
    <label htmlFor={controlId} style={label}>{title}</label>
    <button id={controlId} type="button" disabled={disabled || !items} aria-expanded={query!==undefined} aria-required={required}
      onClick={()=>{ setQuery(''); setActive(0); }}
      style={{...control,textAlign:'left',display:'flex',alignItems:'center',justifyContent:'space-between',
        color:selected?'var(--fg,#0f172a)':'var(--muted)',cursor:disabled||!items?'default':'pointer'}}>
      <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{selected?.label || `Selecciona ${title.toLowerCase()}`}</span>
      <Icon d="M6 9l6 6 6-6" size={16} sw={2} />
    </button>
    {query!==undefined && items && <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:30,marginTop:4,
      background:'var(--surface,#fff)',border:'1px solid var(--border)',borderRadius:10,boxShadow:'var(--shadow-lg)',overflow:'hidden'}}>
      <div style={{padding:8,borderBottom:'1px solid var(--border)'}}>
        <label htmlFor={searchId} style={{position:'absolute',width:1,height:1,padding:0,margin:-1,overflow:'hidden',clip:'rect(0,0,0,0)',whiteSpace:'nowrap',border:0}}>Buscar {title}</label>
        <input id={searchId} autoFocus value={query} onChange={event=>{setQuery(event.target.value);setActive(0);}}
          onKeyDown={key} placeholder="Buscar…" style={{...control,height:38}} />
      </div>
      <div style={{maxHeight:230,overflow:'auto',padding:6}}>
        {matching?.length ? matching.map((item,index)=><button key={item.id} type="button"
          style={{display:'block',width:'100%',padding:'9px 10px',border:0,borderRadius:7,
            background:active===index?'var(--surface-2)':'transparent',textAlign:'left',color:'var(--fg-2)',cursor:'pointer'}}
          onMouseEnter={()=>setActive(index)} onMouseDown={event=>event.preventDefault()}
          onClick={()=>{if(value!==String(item.id))onSelect(String(item.id));setQuery(undefined);}}>{item.label}</button>)
          : <div style={{padding:12,color:'var(--muted)',fontSize:13}}>Escribe para buscar.</div>}
      </div>
    </div>}
  </div>;
}
