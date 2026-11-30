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

  const [cantidad, setCantidad] = useState(1);
  const [compradorNombre, setCompradorNombre] = useState('');
  const [compradorTelefono, setCompradorTelefono] = useState('');
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  const [order, setOrder] = useState<FiestaOrder | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [printSelection, setPrintSelection] = useState<string | 'all' | null>(null);
  const pollRef = useRef<number | null>(null);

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
    setCantidad(Math.min(10, Math.max(1, n)));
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
            {status.reason === 'CORTE_ALCANZADO' && status.evento ? (
              <>
                <p className="pub-entradas-unavailable-title">★ {status.evento.titulo}</p>
                <p className="pub-entradas-plan-line">{formatFecha(status.evento.fecha)}{status.evento.lugar ? ` · ${status.evento.lugar}` : ''}</p>
                <p>La preventa online terminó. Conseguí tu entrada en puerta el día del evento{status.evento.precioPuerta ? ` a ${formatPrice(status.evento.precioPuerta)}` : ''}.</p>
              </>
            ) : (
              <>
                <p className="pub-entradas-unavailable-title">Venta online cerrada</p>
                <p>{REASON_TEXT[status.reason]}</p>
                {status.evento && <p className="pub-entradas-hint">★ {status.evento.titulo} · {formatFecha(status.evento.fecha)}</p>}
              </>
            )}
            <p className="pub-entradas-comprobante">Si perdés tus QRs, pedilos en puerta con tu nombre y DNI.</p>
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
              <p className="pub-entradas-uno">1 entrada = 1 QR = 1 persona · cada QR vale 1 solo ingreso</p>
              <div className="pub-entradas-cant">
                <div className="pub-entradas-stepper" role="group" aria-label="Cantidad de entradas">
                  <button type="button" onClick={() => setCant(cantidad - 1)} disabled={cantidad <= 1} aria-label="Menos">−</button>
                  <strong>{cantidad} {cantidad === 1 ? 'entrada' : 'entradas'}</strong>
                  <button type="button" onClick={() => setCant(cantidad + 1)} disabled={cantidad >= 10 || (status.evento.quedan !== null && cantidad >= status.evento.quedan)} aria-label="Más">+</button>
                </div>
                <span className="pub-entradas-total">{formatPrice(Number(status.evento.precio) * cantidad)}</span>
              </div>
              <div className="pub-entradas-titular">
                <span className="pub-entradas-titular-nro">Tus datos (para recuperar tus QRs)</span>
                <input value={compradorNombre} onChange={(e) => setCompradorNombre(e.target.value)} placeholder="Tu nombre y apellido" maxLength={120} autoComplete="name" />
                <input value={compradorTelefono} onChange={(e) => setCompradorTelefono(e.target.value)} placeholder="Tu celu" maxLength={40} inputMode="tel" autoComplete="tel" />
              </div>
              {buyError && <p className="error-text">{buyError}</p>}
              <button type="button" className="pub-entradas-pay" disabled={buying} onClick={handleBuy}>
                {buying ? 'Generando...' : status.evento.debug ? `Confirmar (prueba, sin pago) · ${formatPrice(Number(status.evento.precio) * cantidad)}` : `Pagar ${formatPrice(Number(status.evento.precio) * cantidad)} con Mercado Pago`}
              </button>
              <p className="pub-entradas-hint">
                Te redirigimos a Mercado Pago (tarjeta, débito o plata en cuenta). Al acreditarse volvés acá y descargás tus QRs.
                Cada QR vale 1 solo ingreso: si lo compartís, entra el primero que llegue.
              </p>
            </div>
            <div className="pub-entradas-como">
              <h2>Cómo funciona</h2>
              <ol>
                <li>Elegí cuántas entradas querés y completá tus datos.</li>
                <li>Pagá con Mercado Pago. Al acreditarse aparecen tus QRs.</li>
                <li>Guardá esta página o descargá el PDF: es tu comprobante.</li>
                <li>En puerta mostrá cada QR: 1 entrada = 1 QR = 1 persona.</li>
              </ol>
            </div>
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
      {evento.quedan !== null && (
        <div className="pub-entradas-precio">
          <span>Quedan</span>
          <strong>{evento.quedan}</strong>
        </div>
      )}
    </div>
    <p className="pub-entradas-uno">1 entrada = 1 QR = 1 persona · cada QR vale 1 solo ingreso</p>
    {evento.corteAnticipadaAt && (
      <p className="pub-entradas-hint">
        Anticipadas hasta el {formatCorte(evento.corteAnticipadaAt)}.
      </p>
    )}
  </div>
);

function formatCorte(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())} hs`;
}

const OrderResult: React.FC<{
  order: FiestaOrder | null;
  orderError: string | null;
  onPrintOne: (key: string) => void;
  onPrintAll: () => void;
}> = ({ order, orderError, onPrintOne, onPrintAll }) => {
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
    const waOrderHref = `https://wa.me/?text=${encodeURIComponent(`Mis entradas ${order.evento.titulo}: ${orderUrl}`)}`;
    return (
      <div className="pub-entradas-success">
        <p className="pub-entradas-success-title">¡Pago acreditado! 🎉</p>
        <p className="pub-entradas-plan-line">{order.evento.titulo} · {order.cantidad} {order.cantidad === 1 ? 'entrada' : 'entradas'} · {formatPrice(order.total)}</p>
        <p className="pub-entradas-uno">1 entrada = 1 QR = 1 persona · cada QR vale 1 solo ingreso</p>
        <p className="pub-entradas-comprobante">Guardá este link, es tu comprobante: <a href={orderUrl}>{orderUrl}</a></p>
        <a className="pub-entradas-wa-btn pub-entradas-wa-btn--block" href={waOrderHref} target="_blank" rel="noreferrer">
          <WaIcon /> Compartir mis entradas por WhatsApp
        </a>
        {order.entries.map((e) => {
          const key = e.accessCode ?? e.codigo;
          const waTicketHref = `https://wa.me/?text=${encodeURIComponent(`Mi entrada ${order.evento.titulo} (${e.codigo}${e.titularNombre ? ` · ${e.titularNombre}` : ''}): ${orderUrl}`)}`;
          return (
            <div key={e.codigo} className="pub-entradas-ticket">
              <div className="pub-entradas-ticket-qr">
                <QRCode value={e.accessCode ?? e.codigo} size={180} />
              </div>
              <div className="pub-entradas-ticket-data">
                <strong className="pub-entradas-ticket-code">{e.codigo}</strong>
                <span>{e.titularNombre ?? ''}{e.titularDni ? ` · DNI ${e.titularDni}` : ''}</span>
                <span className="pub-entradas-ticket-event">{order.evento.titulo} · {formatFecha(order.evento.fecha)}</span>
                <span className="pub-entradas-ticket-warn">1 entrada = 1 QR = 1 persona · vale 1 solo ingreso</span>
              </div>
              <div className="pub-entradas-ticket-actions">
                <a className="pub-entradas-wa-btn" href={waTicketHref} target="_blank" rel="noreferrer">
                  <WaIcon /> WhatsApp
                </a>
                <button type="button" className="pub-entradas-copy" onClick={() => onPrintOne(key)}>
                  Imprimir / PDF
                </button>
              </div>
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

const WaIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 2a8 8 0 1 1-4.1 14.9l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 0 1 12 4zm-3.2 4.5c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.9 3 4.7 4 .6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.2-2-.9c-.3-.1-.5-.2-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.2-1.4-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6L9.3 6.9c-.2-.4-.4-.4-.5-.4z" />
  </svg>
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
    <p><strong>1 entrada = 1 QR = 1 persona · válido por 1 solo ingreso</strong></p>
    <p><small>Operación MP: {order.mpPaymentId ?? '—'}</small></p>
  </div>
);
