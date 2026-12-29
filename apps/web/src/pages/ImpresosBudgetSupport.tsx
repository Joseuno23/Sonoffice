import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import PageHeader from '../components/PageHeader';
import { Icon } from '../lib/icons';
import { api } from '../services/api';

const formats='.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx';
const card: CSSProperties = { background: 'var(--surface,#fff)', border: '1px solid var(--border,#e5e8ec)', borderRadius: 16, boxShadow: 'var(--shadow)', overflow: 'hidden' };
const primary: CSSProperties = { height: 40, padding: '0 18px', border: 0, background: 'var(--primary,#0f172a)', color: '#fff', borderRadius: 10, fontWeight: 800, fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 };
const ghost: CSSProperties = { height: 36, padding: '0 12px', border: '1px solid var(--border-strong,#d5d9e0)', background: 'var(--surface,#fff)', color: 'var(--fg-2,#334155)', borderRadius: 9, fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 };
const visuallyHidden: CSSProperties = { position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 };

export default function ImpresosBudgetSupport() {
  const {id}=useParams();
  const navigate=useNavigate();
  const inputRef=useRef<HTMLInputElement>(null);
  const [data,setData]=useState<any>({});
  const [file,setFile]=useState<File|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState<{type:'error'|'success';text:string}|null>(null);
  const attachments=data.attachments||[];
  const canUpload=data.upload===true;
  const canDownload=data.download===true;

  const load=()=>{
    if(!id)return;
    setLoading(true);
    api.getImpresosDocument(id,'support').then(r=>{
      if(r?.success)setData(r.data||{});
      else setMessage({type:'error',text:r?.message||'No se pudo cargar el soporte.'});
    }).catch(()=>setMessage({type:'error',text:'No se pudo cargar el soporte.'})).finally(()=>setLoading(false));
  };
  useEffect(()=>{load();},[id]);

  const select=(value?:File)=>{
    setMessage(null);
    if(!value){setFile(null);return;}
    if(value.size>10*1024*1024){setFile(null);setMessage({type:'error',text:'El archivo no debe superar 10 MB.'});return;}
    setFile(value);
  };
  const upload=()=>{
    if(!id||!file||saving||!canUpload)return;
    setSaving(true);
    api.uploadImpresosSupport(id,file).then(r=>{
      if(!r?.success)throw new Error(r?.message||'No se pudo cargar el soporte.');
      setMessage({type:'success',text:r.message||'Soporte cargado correctamente.'});
      setFile(null);
      if(inputRef.current)inputRef.current.value='';
      load();
    }).catch(e=>setMessage({type:'error',text:e.message||'No se pudo cargar el soporte.'})).finally(()=>setSaving(false));
  };
  const download=async(name:string)=>{
    try{
      const result=await api.downloadImpresosSupport(id,name);
      const url=URL.createObjectURL(result.blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=result.filename||name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }catch{setMessage({type:'error',text:'No se pudo descargar el soporte.'});}
  };

  return <>
    <PageHeader crumb="Medios · Presupuestos" title={`Soporte de Pauta #${id||''}`} sub="Carga y descarga de adjuntos del presupuesto de impresos." primary={{label:'Volver',onClick:()=>navigate('/medios/presupuestos/impreso/listar')}} />
    {message&&<AlertMessage type={message.type} style={{marginBottom:14}}>{message.text}</AlertMessage>}
    <style>{'@media(max-width:760px){.impresos-budget-support-grid{grid-template-columns:1fr!important}}'}</style>
    <div className="impresos-budget-support-grid" style={{display:'grid',gridTemplateColumns:'minmax(280px, .85fr) minmax(360px, 1.15fr)',gap:18,alignItems:'start'}}>
      <section style={card} aria-label="Cargar soporte">
        <div style={{padding:18,borderBottom:'1px solid var(--border,#e5e8ec)'}}><div style={{fontSize:16,fontWeight:850}}>Cargar archivo</div><div style={{marginTop:5,fontSize:13,color:'var(--muted,#64748b)'}}>Máximo 10 MB. Formatos: PDF, JPEG, PNG, WebP, GIF, DOC, DOCX, XLS y XLSX.</div></div>
        <div style={{padding:18}}>
          {!canUpload&&!loading&&<AlertMessage type="error" style={{marginBottom:14}}>El presupuesto no permite cargar soportes.</AlertMessage>}
          <label htmlFor="impresos-support-file" style={visuallyHidden}>Archivo de soporte de pauta</label>
          <input ref={inputRef} id="impresos-support-file" type="file" accept={formats} disabled={!canUpload||saving||loading} onChange={e=>select(e.target.files?.[0])} style={{width:'100%',border:'1px dashed var(--border-strong)',borderRadius:12,padding:14,color:'var(--fg-2,#334155)',background:'var(--surface-2,#f7f8fa)'}} />
          {file&&<div style={{marginTop:12,fontSize:13,color:'var(--muted,#64748b)'}}><strong style={{color:'var(--fg)'}}>{file.name}</strong> · {(file.size/1024/1024).toFixed(2)} MB</div>}
          <button type="button" onClick={upload} disabled={!file||saving||!canUpload} style={{...primary,marginTop:16,opacity:(!file||saving||!canUpload) ? 0.6 : 1}}>{saving?'Cargando…':<><Icon d="M12 3v12M7 8l5-5 5 5M5 21h14" size={16} sw={2}/>Cargar</>}</button>
        </div>
      </section>
      <section style={card} aria-label="Soportes cargados">
        <div style={{padding:18,borderBottom:'1px solid var(--border,#e5e8ec)',display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><div><div style={{fontSize:16,fontWeight:850}}>Soportes cargados</div><div style={{marginTop:5,fontSize:13,color:'var(--muted,#64748b)'}}>Archivos adjuntos al presupuesto.</div></div><span style={{padding:'5px 9px',borderRadius:999,background:'var(--surface-2,#f7f8fa)',color:'var(--muted,#64748b)',fontSize:12,fontWeight:800}}>{attachments.length}</span></div>
        <div style={{padding:18}}>
          {loading?<div role="status" style={{padding:'22px 12px',textAlign:'center',color:'var(--muted,#64748b)'}}>Cargando soportes…</div>:attachments.length?<div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}><thead><tr>{['Archivo','Fecha','Acción'].map(title=><th key={title} style={{padding:'0 10px 10px 0',fontSize:11,textTransform:'uppercase',letterSpacing:'.04em',color:'var(--muted,#64748b)',borderBottom:'1px solid var(--border,#e5e8ec)'}}>{title}</th>)}</tr></thead><tbody>{attachments.map((attachment:any)=><tr key={`${attachment.nombre}-${attachment.fecha}`} style={{borderBottom:'1px solid var(--border,#e5e8ec)'}}><td style={{padding:'12px 10px 12px 0',fontSize:13,fontWeight:700,overflowWrap:'anywhere'}}>{attachment.nombre}</td><td style={{padding:'12px 10px 12px 0',fontSize:12,color:'var(--muted,#64748b)',whiteSpace:'nowrap'}}>{attachment.fecha||'—'}</td><td style={{padding:'12px 0',textAlign:'right'}}><button type="button" onClick={()=>void download(attachment.nombre)} disabled={!canDownload} style={{...ghost,opacity:canDownload?1:.55}}><Icon d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" size={15} sw={1.8}/>Descargar</button></td></tr>)}</tbody></table></div>:<div style={{padding:'26px 12px',textAlign:'center',color:'var(--muted,#64748b)',fontSize:13}}>No hay soportes cargados para este presupuesto.</div>}
        </div>
      </section>
    </div>
  </>;
}
