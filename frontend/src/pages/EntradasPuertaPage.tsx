import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import { Camera, CheckCircle, Keyboard, LogOut, Search, Ticket, XCircle } from 'lucide-react';
import { apiClient, normalizeApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AccesoConsumo {
  at: string | null;
  canal: string;
  por: string | null;
}

interface AccesoVenta {
  id: string;
  status: string;
  cantidad: number;
  compradorNombre: string | null;
  compradorTelefono: string | null;
  compradorDni: string | null;
  mpPaymentId: string | null;
  paidAt: string | null;
}

interface AccesoResult {
  code: string;
  codigo: string;
  titularNombre: string | null;
  titularDni: string | null;
  fixture: { id: string; torneo: string; rival: string; fecha: string } | null;
  evento: { id: string; titulo: string; fecha: string } | null;
  venta: AccesoVenta;
  consumido: boolean;
  consumo: AccesoConsumo | null;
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

const fmtHora = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const EntradasPuertaPage: React.FC = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const eventoId = searchParams.get('eventoId');
  const [eventoTitulo, setEventoTitulo] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [result, setResult] = useState<AccesoResult | null>(null);
  const [buscar, setBuscar] = useState('');
  const [buscarRows, setBuscarRows] = useState<BuscarItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [consuming, setConsuming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  // Cámara
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef(0);

  useEffect(() => {
    if (!eventoId) return;
    let active = true;
    apiClient.get<{ id: string; titulo: string }[]>(`/entradas/eventos`)
      .then((res) => {
        if (!active) return;
        const found = (res.data ?? []).find((e) => e.id === eventoId);
        if (found) setEventoTitulo(found.titulo);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [eventoId]);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const stopScan = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => () => stopScan(), [stopScan]);

  const validar = useCallback(async (raw: string) => {
    const value = raw.trim();
    if (!value || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiClient.get<AccesoResult>(`/entradas/acceso/validar/${encodeURIComponent(value)}`);
      setResult(res.data);
    } catch (e) {
      setError(normalizeApiError(e));
    } finally {
      setLoading(false);
    }
  }, [loading]);

  const startScan = async () => {
    setCamError(null);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Este celu no soporta cámara web. Usá el tipeo manual.');
      setManual(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
    } catch {
      setCamError('No se pudo abrir la cámara (permiso denegado o sin cámara). Usá el tipeo manual.');
      setManual(true);
    }
  };

  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      const now = Date.now();
      if (now - lastScanRef.current < 350) return;
      if (video.readyState !== video.HAVE_ENOUGH_DATA) return;
      lastScanRef.current = now;
      const w = 480;
      const h = Math.round((480 * video.videoHeight) / Math.max(video.videoWidth, 1)) || 480;
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      try {
        const img = ctx.getImageData(0, 0, w, h);
        const qr = jsQR(img.data, w, h);
        if (qr?.data) {
          const value = qr.data.trim();
          stopScan();
          setCode(value.toUpperCase());
          void validar(value);
        }
      } catch {
        // frame ilegible, seguir intentando
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [scanning, stopScan, validar]);

  const consumir = async () => {
    if (!result || consuming) return;
    setConsuming(true);
    setError(null);
    try {
      await apiClient.post(`/entradas/acceso/validar/${encodeURIComponent(result.code)}/consumir`, {});
      // Flash verde y vuelta automática al escáner
      setConfirmedCode(result.codigo);
      setResult(null);
      setCode('');
      setError(null);
        window.setTimeout(() => setConfirmedCode(null), 1800);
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

  const resetResult = () => {
    setResult(null);
    setCode('');
    setError(null);
    setCamError(null);
    setConfirmedCode(null);
  };

  const cardColor = !result ? undefined : result.disponible ? 'var(--color-success)' : 'var(--color-danger)';

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--color-bg)', paddingBottom: '2rem' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', position: 'sticky', top: 0, background: 'var(--color-bg)', zIndex: 5 }}>
        <Ticket size={20} />
        <strong style={{ flex: 1 }}>Puerta{eventoTitulo ? ` · ★ ${eventoTitulo}` : ' · Entradas'}</strong>
        <button type="button" className="btn-ghost btn-sm" onClick={doLogout} aria-label="Salir">
          <LogOut size={16} /> Salir
        </button>
      </header>

      <main style={{ maxWidth: 560, margin: '0 auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {confirmedCode && !result && (
          <section className="card" style={{ padding: '2rem 1rem', textAlign: 'center', borderTop: '8px solid var(--color-success)' }}>
            <CheckCircle size={48} color="var(--color-success)" />
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-success)', marginTop: '0.5rem' }}>¡Adentro!</div>
            <div style={{ fontFamily: 'monospace', fontSize: '1.2rem', fontWeight: 700 }}>{confirmedCode}</div>
          </section>
        )}
        {/* Escaneo con cámara */}
        {!result && (
          <section className="card" style={{ padding: '1rem', textAlign: 'center' }}>
            {!scanning ? (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={startScan}
                  style={{ width: '100%', padding: '1.1rem', fontSize: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem' }}
                >
                  <Camera size={26} /> Escanear QR
                </button>
                {camError && <p className="error-text" style={{ marginTop: '0.5rem' }}>{camError}</p>}
                {!manual && (
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setManual(true)} style={{ marginTop: '0.5rem' }}>
                    <Keyboard size={14} /> Tipear código a mano
                  </button>
                )}
              </>
            ) : (
              <>
                <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000' }}>
                  <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block' }} />
                  <div style={{ position: 'absolute', inset: '18%', border: '3px solid var(--color-success)', borderRadius: 12, pointerEvents: 'none' }} />
                </div>
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Apuntá al QR dentro del recuadro</p>
                <button type="button" className="btn-ghost" onClick={stopScan}>Cancelar</button>
              </>
            )}
            {loading && <p style={{ marginTop: '0.5rem' }}>Verificando...</p>}
            {error && !result && <p className="error-text" style={{ marginTop: '0.5rem' }}>{error}</p>}
          </section>
        )}
        {/* canvas oculto para el loop de lectura */}

        {/* Tipeo manual (alternativa) */}
        {!result && manual && !scanning && (
          <section className="card" style={{ padding: '1rem' }}>
            <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Código manual</label>
            <form
              onSubmit={(e) => { e.preventDefault(); validar(code); }}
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
          </section>
        )}

        {/* Resultado verde/rojo */}
        {result && (
          <section className="card" style={{ padding: '1.25rem', borderTop: `8px solid ${cardColor}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              {result.disponible ? <CheckCircle size={32} color="var(--color-success)" /> : <XCircle size={32} color="var(--color-danger)" />}
              <strong style={{ fontSize: '1.6rem', color: cardColor }}>
                {result.disponible ? 'PUEDE ENTRAR' : result.consumido ? 'YA INGRESÓ' : 'NO VÁLIDA'}
              </strong>
            </div>
            <div style={{ fontSize: '1.05rem', marginBottom: '0.25rem' }}>{tituloDe(result)}</div>
            <div style={{ fontFamily: 'monospace', fontSize: '1.4rem', fontWeight: 700 }}>{result.codigo}</div>
            {(result.titularNombre || result.titularDni) && (
              <div style={{ marginTop: '0.25rem', fontSize: '1.05rem' }}>{result.titularNombre ?? ''}{result.titularDni ? ` · DNI ${result.titularDni}` : ''}</div>
            )}

            <div style={{ marginTop: '0.75rem', padding: '0.6rem', borderRadius: 8, background: 'var(--color-surface-alt)', fontSize: '0.92rem', display: 'grid', gap: '0.15rem' }}>
              <strong>Compra</strong>
              <span>Comprador: {result.venta.compradorNombre ?? '—'}{result.venta.compradorTelefono ? ` · ${result.venta.compradorTelefono}` : ''}</span>
              <span>Operación MP: {result.venta.mpPaymentId ? <code>{result.venta.mpPaymentId}</code> : '— (efectivo/terminal)'}</span>
              <span>Pagada: {result.venta.paidAt ? fmtHora(result.venta.paidAt) : '—'}</span>
            </div>

            {result.consumido && result.consumo && (
              <div style={{ marginTop: '0.5rem', padding: '0.6rem', borderRadius: 8, background: 'var(--color-danger-soft, #fee2e2)', fontSize: '0.92rem', display: 'grid', gap: '0.15rem' }}>
                <strong>Ingreso ya registrado</strong>
                <span>Fecha/hora: {fmtHora(result.consumo.at)}</span>
                <span>Canal: {result.consumo.canal}{result.consumo.por ? ` · por ${result.consumo.por}` : ''}</span>
              </div>
            )}
            {result.motivoNoDisponible && !result.disponible && (
              <div style={{ color: 'var(--color-danger)', fontWeight: 700, marginTop: '0.5rem' }}>{result.motivoNoDisponible}</div>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
              {result.disponible && (
                <button type="button" className="btn-primary" onClick={consumir} disabled={consuming} style={{ flex: 1, padding: '0.9rem', fontSize: '1.1rem' }}>
                  {consuming ? 'Confirmando...' : 'Confirmar ingreso'}
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={resetResult}>
                {result.disponible ? 'Cancelar' : 'Siguiente'}
              </button>
            </div>
            {error && <p className="error-text" style={{ marginTop: '0.5rem' }}>{error}</p>}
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
