import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Search, CheckCircle, XCircle, Ticket } from 'lucide-react';
import { apiClient, normalizeApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AccesoResult {
  code: string;
  codigo: string;
  titularNombre: string | null;
  titularDni: string | null;
  fixture: { id: string; torneo: string; rival: string; fecha: string } | null;
  evento: { id: string; titulo: string; fecha: string } | null;
  venta: { id: string; status: string };
  consumido: boolean;
  consumidoAt: string | null;
  disponible: boolean;
  motivoNoDisponible: string | null;
}

interface BuscarItem {
  code: string;
  codigo: string;
  titularNombre: string | null;
  titularDni: string | null;
  evento: { id: string; titulo: string } | null;
  fixture: { id: string; torneo: string; rival: string } | null;
  venta: { id: string; status: string };
  consumido: boolean;
  consumidoAt: string | null;
}

const tituloDe = (r: AccesoResult | BuscarItem) =>
  r.evento ? `★ ${r.evento.titulo}` : r.fixture ? `${r.fixture.torneo} vs ${r.fixture.rival}` : '—';

export const EntradasPuertaPage: React.FC = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [result, setResult] = useState<AccesoResult | null>(null);
  const [buscar, setBuscar] = useState('');
  const [buscarRows, setBuscarRows] = useState<BuscarItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [consuming, setConsuming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const validar = async (raw?: string) => {
    const value = (raw ?? code).trim();
    if (!value || loading) return;
    setLoading(true);
    setError(null);
    setOkMsg(null);
    setResult(null);
    try {
      const res = await apiClient.get<AccesoResult>(`/entradas/acceso/validar/${encodeURIComponent(value)}`);
      setResult(res.data);
    } catch (e) {
      const msg = normalizeApiError(e);
      // 404 con code ACCESO_NO_ENCONTRADO → mostrar como rojo sin romper
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const consumir = async () => {
    if (!result || consuming) return;
    setConsuming(true);
    setError(null);
    try {
      await apiClient.post(`/entradas/acceso/validar/${encodeURIComponent(result.code)}/consumir`, {});
      setOkMsg(`Ingreso confirmado: ${result.codigo}${result.titularNombre ? ` · ${result.titularNombre}` : ''}`);
      setResult({ ...result, consumido: true, disponible: false, consumidoAt: new Date().toISOString(), motivoNoDisponible: 'Ya ingresó' });
      setCode('');
    } catch (e) {
      setError(normalizeApiError(e));
    } finally {
      setConsuming(false);
    }
  };

  const doBuscar = async () => {
    const q = buscar.trim();
    if (q.length < 2) return;
    setError(null);
    setBuscarRows(null);
    try {
      const res = await apiClient.get<BuscarItem[]>(`/entradas/acceso/buscar?q=${encodeURIComponent(q)}`);
      setBuscarRows(res.data);
      if (res.data.length === 0) setError('Sin resultados para esa búsqueda');
    } catch (e) {
      setError(normalizeApiError(e));
    }
  };

  const cardColor = !result ? undefined : result.disponible ? 'var(--color-success)' : 'var(--color-danger)';

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--color-bg)', paddingBottom: '2rem' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', position: 'sticky', top: 0, background: 'var(--color-bg)', zIndex: 5 }}>
        <Ticket size={20} />
        <strong style={{ flex: 1 }}>Puerta · Entradas</strong>
        <button type="button" className="btn-ghost btn-sm" onClick={doLogout} aria-label="Salir">
          <LogOut size={16} /> Salir
        </button>
      </header>

      <main style={{ maxWidth: 560, margin: '0 auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Escaneo / tipeo */}
        <section className="card" style={{ padding: '1rem' }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Escanear o tipear QR</label>
          <form
            onSubmit={(e) => { e.preventDefault(); validar(); }}
            style={{ display: 'flex', gap: '0.5rem' }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX-XXXX-XXXX o E-013"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              style={{ flex: 1, fontSize: '1.1rem', padding: '0.7rem', textTransform: 'uppercase' }}
            />
            <button type="submit" className="btn-primary" disabled={loading || !code.trim()}>
              {loading ? '...' : 'Ver'}
            </button>
          </form>
          {error && !result && <p className="error-text" style={{ marginTop: '0.5rem' }}>{error}</p>}
        </section>

        {/* Resultado */}
        {result && (
          <section className="card" style={{ padding: '1.25rem', borderTop: `6px solid ${cardColor}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              {result.disponible ? <CheckCircle size={28} color="var(--color-success)" /> : <XCircle size={28} color="var(--color-danger)" />}
              <strong style={{ fontSize: '1.4rem', color: cardColor }}>
                {result.disponible ? 'PUEDE ENTRAR' : result.consumido ? 'YA INGRESÓ' : 'NO VÁLIDA'}
              </strong>
            </div>
            <div style={{ fontSize: '1.05rem', marginBottom: '0.25rem' }}>{tituloDe(result)}</div>
            <div style={{ fontFamily: 'monospace', fontSize: '1.3rem', fontWeight: 700 }}>{result.codigo}</div>
            {(result.titularNombre || result.titularDni) && (
              <div style={{ marginTop: '0.25rem' }}>{result.titularNombre ?? ''}{result.titularDni ? ` · DNI ${result.titularDni}` : ''}</div>
            )}
            {result.consumidoAt && (
              <div style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
                Ingreso: {new Date(result.consumidoAt).toLocaleString('es-AR')}
              </div>
            )}
            {result.motivoNoDisponible && !result.disponible && (
              <div style={{ color: 'var(--color-danger)', fontWeight: 600 }}>{result.motivoNoDisponible}</div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
              {result.disponible && (
                <button type="button" className="btn-primary" onClick={consumir} disabled={consuming} style={{ flex: 1, padding: '0.9rem', fontSize: '1.1rem' }}>
                  {consuming ? 'Confirmando...' : 'Confirmar ingreso'}
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={() => { setResult(null); setCode(''); setError(null); }}>
                Limpiar
              </button>
            </div>
            {error && <p className="error-text" style={{ marginTop: '0.5rem' }}>{error}</p>}
            {okMsg && <p style={{ color: 'var(--color-success)', fontWeight: 600 }}>{okMsg}</p>}
          </section>
        )}

        {/* Lateral: buscar por DNI/celu/MP */}
        <section className="card" style={{ padding: '1rem' }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Lateral · buscar por DNI, celu, nombre o nro MP</label>
          <form
            onSubmit={(e) => { e.preventDefault(); doBuscar(); }}
            style={{ display: 'flex', gap: '0.5rem' }}
          >
            <input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="DNI, celu, nombre, MP..."
              style={{ flex: 1, padding: '0.7rem' }}
            />
            <button type="submit" className="btn-ghost" aria-label="Buscar"><Search size={18} /></button>
          </form>
          {buscarRows && (
            <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {buscarRows.map((r) => (
                <button
                  key={r.code}
                  type="button"
                  onClick={() => { setCode(r.code); validar(r.code); window.scrollTo({ top: 0 }); }}
                  style={{
                    textAlign: 'left', padding: '0.6rem', borderRadius: 8,
                    border: `2px solid ${r.consumido ? 'var(--color-danger)' : 'var(--color-success)'}`,
                    background: 'var(--color-surface)',
                  }}
                >
                  <strong style={{ fontFamily: 'monospace' }}>{r.codigo}</strong>
                  {' · '}{tituloDe(r)}
                  {(r.titularNombre || r.titularDni) && <span> · {r.titularNombre ?? ''}{r.titularDni ? ` (${r.titularDni})` : ''}</span>}
                  <span style={{ color: r.consumido ? 'var(--color-danger)' : 'var(--color-success)', fontWeight: 700 }}>
                    {' · '}{r.consumido ? 'YA INGRESÓ' : r.venta.status === 'APPROVED' ? 'OK' : r.venta.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
