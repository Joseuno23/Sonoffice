import { useEffect, useRef, useState } from 'react';
import { useNavigate,useParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import PageHeader from '../components/PageHeader';
import { api } from '../services/api';

const formats='.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx';
export default function ImpresosBudgetSupport() {
  const {id}=useParams(); const navigate=useNavigate(); const input=useRef<HTMLInputElement>(null);
  const [data,setData]=useState<any>(); const [file,setFile]=useState<File>(); const [busy,setBusy]=useState(false); const [message,setMessage]=useState<{type:'error'|'success';text:string}>();
  const load=()=>{ if(id) api.getImpresosDocument(id,'support').then(r=>r.success?setData(r.data):setMessage({type:'error',text:r.message})).catch(()=>setMessage({type:'error',text:'No se pudo consultar los soportes.'})); };
  useEffect(load,[id]);
  async function upload(){if(!id||!file||busy)return;setBusy(true);try{const r=await api.uploadImpresosSupport(id,file);if(!r.success){setMessage({type:'error',text:r.message});return;}setMessage({type:'success',text:r.message||'Soporte cargado correctamente.'});setFile(undefined);if(input.current)input.current.value='';load();}catch{setMessage({type:'error',text:'No se pudo cargar el soporte.'});}finally{setBusy(false);}}
  async function download(name:string){try{const r=await api.downloadImpresosSupport(id,name);const url=URL.createObjectURL(r.blob);const a=document.createElement('a');a.href=url;a.download=r.filename||name;a.click();URL.revokeObjectURL(url);}catch{setMessage({type:'error',text:'No se pudo descargar el soporte.'});}}
  return <><PageHeader crumb="Medios · Presupuestos" title={`Soporte de Pauta #${id||''}`} primary={{label:'Volver',onClick:()=>navigate('/medios/presupuestos/impreso/listar')}}/>
    {message&&<AlertMessage type={message.type}>{message.text}</AlertMessage>}
    <section aria-label="Cargar soporte"><h2>Cargar archivo</h2><p>Un archivo por selección. Máximo 10 MB. Formatos: PDF, JPEG, PNG, WebP, GIF, DOC, DOCX, XLS y XLSX.</p>
      <label htmlFor="impresos-support-file">Archivo</label><input id="impresos-support-file" ref={input} type="file" accept={formats} disabled={!data?.upload||busy} onChange={e=>{const f=e.target.files?.[0];setMessage(undefined);if(f&&f.size>10*1024*1024){setFile(undefined);setMessage({type:'error',text:'El archivo no debe superar 10 MB.'});}else setFile(f);}}/>
      <button disabled={!file||busy||!data?.upload} onClick={()=>void upload()}>{busy?'Cargando…':'Cargar'}</button>
    </section><section aria-label="Soportes cargados"><h2>Soportes cargados</h2>{data?.attachments?.length?data.attachments.map((a:any)=><p key={`${a.nombre}-${a.fecha}`}>{a.nombre} · {a.fecha} <button onClick={()=>void download(a.nombre)}>Descargar</button></p>):<p>No hay soportes cargados para este presupuesto.</p>}</section>
  </>;
}
