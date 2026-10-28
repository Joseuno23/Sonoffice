import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import PageHeader from '../components/PageHeader';
import { api } from '../services/api';

export default function AvisosBudgetSupport() {
  const { id } = useParams(); const navigate = useNavigate(); const ref = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<any>({}); const [file, setFile] = useState<File | null>(null); const [message, setMessage] = useState<any>(null);
  const load = () => { if (id) void api.getAvisosBudgetSupport(id).then((r) => r.success ? setData(r.data || {}) : setMessage({ type: 'error', text: r.message })); };
  useEffect(() => { load(); }, [id]);
  const upload = () => { if (!id || !file) return; api.uploadAvisosBudgetSupport(id, file).then((r) => { if (!r.success) throw new Error(r.message); setMessage({ type: 'success', text: r.message }); setFile(null); if (ref.current) ref.current.value = ''; load(); }).catch((e) => setMessage({ type: 'error', text: e.message })); };
  const download = async (name: string) => { const r = await api.downloadAvisosBudgetSupport(id, name); const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.filename || name; a.click(); URL.revokeObjectURL(a.href); };
  const canUpload = data.budget?.canUpload !== false && data.budget?.idEstado !== 9999;
  return <><PageHeader crumb="Medios · Presupuestos" title={`Soporte de Pauta #${id || ''}`} sub="Carga y descarga de adjuntos del presupuesto de avisos." primary={{ label: 'Volver', onClick: () => navigate('/medios/presupuestos/avisos/listar') }} />{message && <AlertMessage type={message.type}>{message.text}</AlertMessage>}<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}><section style={{ padding: 22, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16 }}><h3>Cargar archivo</h3><input ref={ref} type="file" disabled={!canUpload} onChange={(e) => setFile(e.target.files?.[0] || null)} />{file && <p>{file.name}</p>}<button disabled={!file || !canUpload} onClick={upload}>Cargar</button></section><section style={{ padding: 22, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16 }}><h3>Archivos</h3>{(data.attachments || []).map((x: any) => <div key={x.nombre} style={{ display: 'flex', justifyContent: 'space-between', padding: 9, borderBottom: '1px solid var(--border)' }}><span>{x.nombre}</span><button onClick={() => void download(x.nombre)}>Descargar</button></div>)}</section></div></>;
}
