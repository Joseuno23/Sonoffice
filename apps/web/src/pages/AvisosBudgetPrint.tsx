import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AlertMessage from '../components/AlertMessage';
import { api } from '../services/api';

export default function AvisosBudgetPrint() {
  const { id } = useParams(); const [params] = useSearchParams(); const navigate = useNavigate(); const order = params.get('orden') === '1'; const [data, setData] = useState<any>(null); const [error, setError] = useState('');
  useEffect(() => { if (!id) return; api.getAvisosBudgetPrintData(id, { order }).then((r) => r.success ? setData(r.data) : setError(r.message || 'No se pudo cargar el documento.')).catch(() => setError('No se pudo cargar el documento.')); }, [id, order]);
  if (error) return <AlertMessage type="error">{error}</AlertMessage>;
  return <div style={{ maxWidth: 900, margin: '30px auto', background: 'var(--surface,#fff)', padding: 28, border: '1px solid var(--border,#e5e8ec)', borderRadius: 16 }}><button onClick={() => navigate('/medios/presupuestos/prensa-aviso/listar')}>Volver</button><h1>{order ? 'Orden de prensa' : 'Presupuesto de prensa / aviso'}</h1>{data ? <><p>Documento #{data.header?.id}</p><p>La ruta y los datos de impresión están preparados. La composición visual final se implementará en el slice de impresión.</p></> : <p>Cargando documento…</p>}</div>;
}
