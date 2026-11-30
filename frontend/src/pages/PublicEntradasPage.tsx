import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'react-qr-code';
import { buildImageUrl } from '../api/client';
import './PublicEntradas.css';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

interface FiestaEvento {
  id: string;
  titulo: string;
  fecha: string;
  lugar: string | null;
  descripcion: string | null;
  precio: string;
  precioPuerta: string | null;
  corteAnticipadaAt: string | null;
  cupoMax: number | null;
  vendidos: number;
  quedan: number | null;
  debug?: boolean;
}

interface FiestaStatus {
  available: boolean;
  reason: 'AVAILABLE' | 'ENTRADAS_DISABLED' | 'MP_NOT_LINKED' | 'NO_FIESTA' | 'CORTE_ALCANZADO' | 'CUPO_COMPLETO';
  storeName: string;
  clubName: string;
  logoUrl: string | null;
  evento?: FiestaEvento;
}

interface FiestaEntry {
  codigo: string;
  accessCode: string | null;
  titularNombre: string | null;
  titularDni: string | null;
}

interface FiestaOrder {
  orderId: string;
  status: string;
  evento: { id: string; titulo: string; fecha: string; lugar: string | null };
  cantidad: number;
  total: string;
  compradorNombre: string | null;
  paidAt: string | null;
  mpPaymentId: string | null;
  entries: FiestaEntry[];
}

const REASON_TEXT: Record<FiestaStatus['reason'], string> = {
  AVAILABLE: '',
  ENTRADAS_DISABLED: 'La venta de entradas no está habilitada en este momento.',
  MP_NOT_LINKED: 'El pago online no está disponible en este momento. Probá más tarde.',
  NO_FIESTA: 'No hay fiesta publicada en este momento. Volvé pronto.',
  CORTE_ALCANZADO: 'La preventa online ya cerró. Te esperamos en puerta.',
  CUPO_COMPLETO: 'Se agotaron las anticipadas. Te esperamos en puerta.',
};

function formatPrice(value: string | number): string {
  const n = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}

function formatFecha(iso: string): string {
  try {
    // Fecha pura (YYYY-MM-DD) como mediodía local: evita que UTC-3 muestre el día anterior
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : new Date(iso);
    return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    return iso.slice(0, 10);
  }
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data?.message === 'string') message = data.message;
    } catch { /* fallback */ }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const PublicEntradasPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');

  const [status, setStatus] = useState<FiestaStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [cantidad, setCantidad] = useState(2);
  const [titulares, setTitulares] = useState<{ nombre: string; dni: string }[]>([
    { nombre: '', dni: '' },
    { nombre: '', dni: '' },
  ]);
  const [compradorNombre, setCompradorNombre] = useState('');
  const [compradorTelefono, setCompradorTelefono] = useState('');
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  const [order, setOrder] = useState<FiestaOrder | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [printSelection, setPrintSelection] = useState<string | 'all' | null>(null);
  const pollRef = useRef<number | null>(null);

  const [showRecuperar, setShowRecuperar] = useState(false);
  const [recTel, setRecTel] = useState('');
  const [recRows, setRecRows] = useState<FiestaOrder[] | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await apiGet<FiestaStatus>('/entradas/public/fiesta');
        if (active) setStatus(s);
      } catch (err) {
        if (active) setStatusError(err instanceof Error ? err.message : 'No se pudo cargar la fiesta');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const setCant = (n: number) => {
    const c = Math.min(10, Math.max(1, n));
    setCantidad(c);
    setTitulares((prev) => Array.from({ length: c }, (_, i) => prev[i] ?? { nombre: '', dni: '' }));
  };

  const stopPolling = () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const fetchOrder = useCallback(async (id: string) => {
    try {
      const o = await apiGet<FiestaOrder>(`/entradas/public/orders/${id}`);
      setOrder(o);
      setOrderError(null);
      if (o.status === 'APPROVED' || o.status === 'REJECTED' || o.status === 'EXPIRED' || o.status === 'CANCELLED') {
        stopPolling();
      }
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'No se pudo consultar la orden');
      stopPolling();
    }
  }, []);

  useEffect(() => {
    if (!orderId) return;
    void fetchOrder(orderId);
    stopPolling();
    pollRef.current = window.setInterval(() => void fetchOrder(orderId), 2500);
    const timeout = window.setTimeout(stopPolling, 10 * 60 * 1000);
    return () => { stopPolling(); window.clearTimeout(timeout); };
  }, [orderId, fetchOrder]);

  useEffect(() => {
    if (printSelection === null) return;
    const t = window.setTimeout(() => {
      window.print();
      setPrintSelection(null);
    }, 150);
    return () => window.clearTimeout(t);
  }, [printSelection]);

  const handleBuy = async () => {
    if (!status?.evento || buying) return;
    setBuyError(null);
    if (!compradorNombre.trim() || !compradorTelefono.trim()) {
      setBuyError('Completá tu nombre y tu celu para poder recuperar tus entradas.');
      return;
    }
    if (titulares.some((t) => !t.nombre.trim())) {
      setBuyError('Cada entrada necesita el nombre de quien la usa.');
      return;
    }
    setBuying(true);
    try {
      const res = await fetch(`${API_BASE}/entradas/public/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          eventoId: status.evento.id,
          cantidad,
          compradorNombre: compradorNombre.trim(),
          compradorTelefono: compradorTelefono.trim(),
          titulares: titulares.map((t) => ({ nombre: t.nombre.trim(), dni: t.dni.trim() || undefined })),
          returnBaseUrl: window.location.origin,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'No se pudo iniciar el pago');
      if (!data?.initPoint) throw new Error('Mercado Pago no devolvió link de pago');
      window.location.href = data.initPoint as string;
    } catch (err) {
      setBuyError(err instanceof Error ? err.message : 'No se pudo iniciar el pago');
      setBuying(false);
    }
  };

  const handleRecuperar = async () => {
    setRecError(null);
    setRecRows(null);
    if (recTel.trim().length < 4) {
      setRecError('Escribí el celu que usaste en la compra.');
      return;
    }
    setRecLoading(true);
    try {
      const rows = await apiGet<FiestaOrder[]>(`/entradas/public/recuperar?telefono=${encodeURIComponent(recTel.trim())}`);
      setRecRows(rows);
      if (rows.length === 0) setRecError('No encontramos compras aprobadas con ese celu.');
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'No se pudo buscar');
    } finally {
      setRecLoading(false);
    }
  };

  const brand = useMemo(() => {
    const name = status?.storeName || 'Entradas';
    const logo = status?.logoUrl ? buildImageUrl(status.logoUrl) : undefined;
    return { name, club: status?.clubName || '', logo };
  }, [status]);

  const printEntries: FiestaEntry[] =
    order && printSelection
      ? printSelection === 'all'
        ? order.entries
        : order.entries.filter((e) => (e.accessCode ?? e.codigo) === printSelection)
      : [];

  if (loading) {
    return (
      <div className="pub-entradas-page">
        <div className="pub-entradas-card pub-entradas-state">
          <div className="spinner" aria-hidden="true" />
          <p>Cargando fiesta...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pub-entradas-page">
      <div className="pub-entradas-card pub-entradas-screen">
        <div className="pub-entradas-brand">
          {brand.logo ? (
            <img src={brand.logo} alt={brand.name} className="pub-entradas-logo" />
          ) : (
            <div className="pub-entradas-logo-placeholder">★</div>
          )}
          <div>
            <h1 className="pub-entradas-title">{brand.name}</h1>
            {brand.club && <p className="pub-entradas-subtitle">{brand.club}</p>}
            <p className="pub-entradas-tag">Fiesta de fin de año · Entradas anticipadas</p>
          </div>
        </div>

        {statusError && <p className="error-text">{statusError}</p>}

        {!statusError && status && !status.available && (
          <div className="pub-entradas-state">
            <p className="pub-entradas-unavailable-title">Venta online cerrada</p>
            <p>{REASON_TEXT[status.reason]}</p>
            {status.evento && <p className="pub-entradas-hint">★ {status.evento.titulo} · {formatFecha(status.evento.fecha)}</p>}
            <button type="button" className="pub-entradas-link" onClick={() => setShowRecuperar((v) => !v)}>
              ¿Pagaste y no te llegaron? Recuperar con tu celu
            </button>
            {showRecuperar && (
              <RecuperarBox
                recTel={recTel} setRecTel={setRecTel} recRows={recRows} recError={recError}
                recLoading={recLoading} onSearch={handleRecuperar}
              />
            )}
          </div>
        )}

        {!statusError && status?.available && status.evento && !orderId && (
          <>
            <FiestaInfo evento={status.evento} />
            {status.evento.debug && (
              <p className="pub-entradas-debug">🧪 MODO PRUEBA — no se cobra, la compra se aprueba directo</p>
            )}
            <div className="pub-entradas-form">
              <h2>Tus entradas</h2>
              <div className="pub-entradas-cant">
                <span>Cantidad</span>
                <div className="pub-entradas-stepper">
                  <button type="button" onClick={() => setCant(cantidad - 1)} disabled={cantidad <= 1} aria-label="Menos">−</button>
                  <strong>{cantidad}</strong>
                  <button type="button" onClick={() => setCant(cantidad + 1)} disabled={cantidad >= 10 || (status.evento.quedan !== null && cantidad >= status.evento.quedan)} aria-label="Más">+</button>
                </div>
                <span className="pub-entradas-total">{formatPrice(Number(status.evento.precio) * cantidad)}</span>
              </div>
              {titulares.map((t, i) => (
                <div key={i} className="pub-entradas-titular">
                  <span className="pub-entradas-titular-nro">Entrada {i + 1}</span>
                  <input
                    value={t.nombre}
                    onChange={(e) => setTitulares((prev) => prev.map((p, j) => (j === i ? { ...p, nombre: e.target.value } : p)))}
                    placeholder="Nombre y apellido"
                    maxLength={120}
                    autoComplete="off"
                  />
                  <input
                    value={t.dni}
                    onChange={(e) => setTitulares((prev) => prev.map((p, j) => (j === i ? { ...p, dni: e.target.value } : p)))}
                    placeholder="DNI (opcional)"
                    maxLength={20}
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </div>
              ))}
              <div className="pub-entradas-titular">
                <span className="pub-entradas-titular-nro">Comprador</span>
                <input value={compradorNombre} onChange={(e) => setCompradorNombre(e.target.value)} placeholder="Tu nombre" maxLength={120} autoComplete="name" />
                <input value={compradorTelefono} onChange={(e) => setCompradorTelefono(e.target.value)} placeholder="Tu celu (para recuperar)" maxLength={40} inputMode="tel" autoComplete="tel" />
              </div>
              {buyError && <p className="error-text">{buyError}</p>}
              <button type="button" className="pub-entradas-pay" disabled={buying} onClick={handleBuy}>
                {buying ? 'Generando...' : status.evento.debug ? `Confirmar (prueba, sin pago) · ${formatPrice(Number(status.evento.precio) * cantidad)}` : `Pagar ${formatPrice(Number(status.evento.precio) * cantidad)} con Mercado Pago`}
              </button>
              <p className="pub-entradas-hint">
                Te redirigimos a Mercado Pago (tarjeta, débito o plata en cuenta). Al acreditarse volvés acá y descargás tus QRs.
                Cada QR vale 1 ingreso: si lo compartís, entra el primero que llegue.
              </p>
            </div>
            <button type="button" className="pub-entradas-link" onClick={() => setShowRecuperar((v) => !v)}>
              ¿Pagaste y no te llegaron? Recuperar con tu celu
            </button>
            {showRecuperar && (
              <RecuperarBox
                recTel={recTel} setRecTel={setRecTel} recRows={recRows} recError={recError}
                recLoading={recLoading} onSearch={handleRecuperar}
              />
            )}
          </>
        )}

        {!statusError && status?.available && orderId && (
          <OrderResult
            order={order}
            orderError={orderError}
            onPrintOne={(key) => setPrintSelection(key)}
            onPrintAll={() => setPrintSelection('all')}
          />
        )}
      </div>

      {/* Zona de impresión: solo visible en print */}
      <div className="pub-entradas-print">
        {order && printEntries.map((e) => (
          <PrintTicket key={e.codigo} entry={e} order={order} />
        ))}
      </div>
    </div>
  );
};

const FiestaInfo: React.FC<{ evento: FiestaEvento }> = ({ evento }) => (
  <div className="pub-entradas-fiesta">
    <h2 className="pub-entradas-fiesta-title">★ {evento.titulo}</h2>
    <p className="pub-entradas-fiesta-line">{formatFecha(evento.fecha)}{evento.lugar ? ` · ${evento.lugar}` : ''}</p>
    {evento.descripcion && <p className="pub-entradas-fiesta-desc">{evento.descripcion}</p>}
    <div className="pub-entradas-precios">
      <div className="pub-entradas-precio pub-entradas-precio--now">
        <span>Anticipada</span>
        <strong>{formatPrice(evento.precio)}</strong>
      </div>
      <div className="pub-entradas-precio">
        <span>En puerta</span>
        <strong>{evento.precioPuerta ? formatPrice(evento.precioPuerta) : '—'}</strong>
      </div>
      {evento.quedan !== null && (
        <div className="pub-entradas-precio">
          <span>Quedan</span>
          <strong>{evento.quedan}</strong>
        </div>
      )}
    </div>
    {evento.corteAnticipadaAt && (
      <p className="pub-entradas-hint">
        Anticipadas hasta el {new Date(evento.corteAnticipadaAt).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} hs.
      </p>
    )}
  </div>
);

const OrderResult: React.FC<{
  order: FiestaOrder | null;
  orderError: string | null;
  onPrintOne: (key: string) => void;
  onPrintAll: () => void;
}> = ({ order, orderError, onPrintOne, onPrintAll }) => {
  const [waNumber, setWaNumber] = useState('');
  if (orderError) {
    return (
      <div className="pub-entradas-state">
        <p className="pub-entradas-unavailable-title">No pudimos encontrar tu compra</p>
        <p>{orderError}</p>
        <a className="pub-entradas-link" href="/entradas">Volver a la fiesta</a>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="pub-entradas-state">
        <div className="spinner" aria-hidden="true" />
        <p>Consultando tu pago...</p>
      </div>
    );
  }
  if (order.status === 'APPROVED' && order.entries.length > 0) {
    const orderUrl = `${window.location.origin}/entradas/retorno?orderId=${order.orderId}`;
    const waHref = waNumber.trim()
      ? `https://wa.me/${encodeURIComponent(waNumber.trim())}?text=${encodeURIComponent(`Mis entradas ${order.evento.titulo}: ${orderUrl}`)}`
      : `https://wa.me/?text=${encodeURIComponent(`Mis entradas ${order.evento.titulo}: ${orderUrl}`)}`;
    return (
      <div className="pub-entradas-success">
        <p className="pub-entradas-success-title">¡Pago acreditado! 🎉</p>
        <p className="pub-entradas-plan-line">{order.evento.titulo} · {order.cantidad} {order.cantidad === 1 ? 'entrada' : 'entradas'} · {formatPrice(order.total)}</p>
        <div className="pub-entradas-wa">
          <input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="Celu para enviar por WhatsApp (opcional)" inputMode="tel" />
          <a className="pub-entradas-wa-btn" href={waHref} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>
        </div>
        {order.entries.map((e) => {
          const key = e.accessCode ?? e.codigo;
          return (
            <div key={e.codigo} className="pub-entradas-ticket">
              <div className="pub-entradas-ticket-qr">
                <QRCode value={e.accessCode ?? e.codigo} size={180} />
              </div>
              <div className="pub-entradas-ticket-data">
                <strong className="pub-entradas-ticket-code">{e.codigo}</strong>
                <span>{e.titularNombre ?? ''}{e.titularDni ? ` · DNI ${e.titularDni}` : ''}</span>
                <span className="pub-entradas-ticket-event">{order.evento.titulo} · {formatFecha(order.evento.fecha)}</span>
                <span className="pub-entradas-ticket-warn">Vale 1 ingreso · Mostralo en puerta</span>
              </div>
              <button type="button" className="pub-entradas-copy" onClick={() => onPrintOne(key)}>
                Imprimir / PDF
              </button>
            </div>
          );
        })}
        <button type="button" className="pub-entradas-pay" onClick={onPrintAll}>
          Descargar todo en PDF (imprimir)
        </button>
        <p className="pub-entradas-hint">Guardá esta página: <a href={orderUrl}>{orderUrl}</a>. Si la perdés, recuperala con tu celu desde /entradas.</p>
      </div>
    );
  }
  if (order.status === 'REJECTED' || order.status === 'EXPIRED' || order.status === 'CANCELLED') {
    return (
      <div className="pub-entradas-state">
        <p className="pub-entradas-unavailable-title">El pago no se completó</p>
        <p>Estado: {order.status}. Probá de nuevo con otro medio de pago.</p>
        <a className="pub-entradas-link" href="/entradas">Volver a intentarlo</a>
      </div>
    );
  }
  return (
    <div className="pub-entradas-state">
      <div className="spinner" aria-hidden="true" />
      <p>Esperando la confirmación de Mercado Pago...</p>
      <p className="pub-entradas-hint">No cierres esta página. Tus QRs aparecen acá automáticamente al acreditarse el pago. Si ya pagaste y tardó, recuperalos con tu celu desde /entradas.</p>
      <a className="pub-entradas-link" href="/entradas">Volver a la fiesta</a>
    </div>
  );
};

const RecuperarBox: React.FC<{
  recTel: string;
  setRecTel: (v: string) => void;
  recRows: FiestaOrder[] | null;
  recError: string | null;
  recLoading: boolean;
  onSearch: () => void;
}> = ({ recTel, setRecTel, recRows, recError, recLoading, onSearch }) => (
  <div className="pub-entradas-rec">
    <div className="pub-entradas-rec-row">
      <input value={recTel} onChange={(e) => setRecTel(e.target.value)} placeholder="Tu celu de la compra" inputMode="tel" />
      <button type="button" onClick={onSearch} disabled={recLoading}>{recLoading ? '...' : 'Buscar'}</button>
    </div>
    {recError && <p className="error-text">{recError}</p>}
    {recRows && recRows.length > 0 && (
      <div className="pub-entradas-rec-list">
        {recRows.map((r) => (
          <a key={r.orderId} href={`/entradas/retorno?orderId=${r.orderId}`} className="pub-entradas-rec-item">
            ★ {r.evento?.titulo} · {r.cantidad} {r.cantidad === 1 ? 'entrada' : 'entradas'} · ver QRs
          </a>
        ))}
      </div>
    )}
  </div>
);

const PrintTicket: React.FC<{ entry: FiestaEntry; order: FiestaOrder }> = ({ entry, order }) => (
  <div className="pub-entradas-print-ticket">
    <h2>{order.evento.titulo}</h2>
    <p>{formatFecha(order.evento.fecha)}{order.evento.lugar ? ` · ${order.evento.lugar}` : ''}</p>
    <div className="pub-entradas-print-qr">
      <QRCode value={entry.accessCode ?? entry.codigo} size={220} />
    </div>
    <p className="pub-entradas-print-code">{entry.codigo}</p>
    <p>{entry.titularNombre ?? ''}{entry.titularDni ? ` · DNI ${entry.titularDni}` : ''}</p>
    <p>Vale 1 ingreso · Mostralo en puerta</p>
    <p><small>Operación MP: {order.mpPaymentId ?? '—'}</small></p>
  </div>
);
