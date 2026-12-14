import { useState, type CSSProperties } from 'react';
import type { Option } from './header';

export const base = '/medios/presupuestos/impreso';
export const panel: CSSProperties = {
  background:'var(--surface)', border:'1px solid var(--border)', borderRadius:16,
  padding:'22px 24px', boxShadow:'var(--shadow)', minWidth:0,
};
export const grid: CSSProperties = {
  display:'grid', gridTemplateColumns:'repeat(2,minmax(0,1fr))',
  gap:'16px 18px', fontSize:13, fontWeight:600, color:'var(--fg-2)',
};
export const control: CSSProperties = {
  display:'block', width:'100%', boxSizing:'border-box', marginTop:8, minHeight:44, padding:'9px 13px',
  background:'var(--surface,#fff)', border:'1px solid var(--border-strong)', borderRadius:10, color:'var(--fg)', fontSize:14,
};
export const button: CSSProperties = {
  ...control, display:'inline-flex', alignItems:'center', width:'auto', margin:0, minHeight:40, padding:'0 15px',
  cursor:'pointer', fontSize:13, fontWeight:700,
};
export const primary: CSSProperties = { ...button, border:0, background:'var(--primary,#0f172a)', color:'white' };
export const moneyText: CSSProperties = { fontFamily:'Inter, system-ui, sans-serif', fontVariantNumeric:'tabular-nums' };

type SelectProps = {
  title:string;
  items?:Option[];
  value:string;
  onSelect:(value:string)=>void;
};

export function SearchSelect({ title, items, value, onSelect }: SelectProps) {
  const [query,setQuery] = useState<string>();
  const selected = items?.find(option => String(option.id) === value);
  const matching = items?.filter(option => option.label.toLowerCase().includes(query?.trim().toLowerCase() || ''));
  return <div style={{position:'relative'}} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setQuery(undefined);
  }}>
    <label>{title}
      <input style={control} disabled={!items} placeholder={`Buscar ${title.toLowerCase()}…`}
        value={query ?? selected?.label ?? ''} autoComplete="off"
        onFocus={()=>setQuery('')} onChange={event=>setQuery(event.target.value)}
        onKeyDown={event=>{
          if (event.key === 'Escape') event.currentTarget.blur();
          if (event.key === 'Enter') {
            event.preventDefault();
            if (matching?.length) onSelect(String(matching[0].id));
            event.currentTarget.blur();
          }
        }} />
    </label>
    {query !== undefined && items && <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:10,
      background:'var(--surface,#fff)',border:'1px solid var(--border)',borderRadius:10,
      boxShadow:'var(--shadow-lg)',maxHeight:230,overflowY:'auto',padding:6}}>
      {matching.length ? matching.map(item => <button type="button" key={item.id}
        style={{...button,width:'100%',border:0,textAlign:'left',fontWeight:500}}
        onMouseDown={event=>event.preventDefault()}
        onClick={event=>{
          if (value !== String(item.id)) onSelect(String(item.id));
          event.currentTarget.focus();
          setQuery(undefined);
        }}>{item.label}</button>) : <div style={{padding:10}}>Sin resultados</div>}
    </div>}
  </div>;
}
