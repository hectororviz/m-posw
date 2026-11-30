import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'react-qr-code';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Copy,
  CreditCard,
  Download,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { buildImageUrl } from '../api/client';
import './PublicEntradas.css';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';
const BUY_TIMEOUT_MS = 45000;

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
    return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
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
  const [nombreError, setNombreError] = useState<string | null>(null);
  const [celuError, setCeluError] = useState<string | null>(null);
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

  const evento = status?.evento ?? null;
  const precioUnit = evento ? Number(evento.precio) : NaN;
  const precioPuerta = evento?.precioPuerta ? Number(evento.precioPuerta) : NaN;
  const ahorroUnit = Number.isFinite(precioUnit) && Number.isFinite(precioPuerta) && precioPuerta > precioUnit
    ? precioPuerta - precioUnit
    : 0;
  const maxCant = evento
    ? Math.min(10, evento.quedan ?? 10)
    : 10;

  const handleBuy = async () => {
    if (!evento || buying) return;
    const nErr = compradorNombre.trim().length < 2 ? 'Escribí tu nombre y apellido.' : null;
    const cErr = compradorTelefono.trim().length < 6 ? 'Escribí tu celu (mínimo 6 dígitos).' : null;
    setNombreError(nErr);
    setCeluError(cErr);
    setBuyError(null);
    if (nErr || cErr) return;
    setBuying(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), BUY_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/entradas/public/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          eventoId: evento.id,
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
      const slow = err instanceof DOMException && err.name === 'AbortError';
      setBuyError(slow ? 'La conexión tardó demasiado. Probá de nuevo.' : err instanceof Error ? err.message : 'No se pudo iniciar el pago');
      setBuying(false);
    } finally {
      window.clearTimeout(timer);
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
        <div className="pub-entradas-card pub-entradas-state" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>Cargando fiesta...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pub-entradas-page">
      <div className="pub-entradas-card pub-entradas-screen">
        <header className="pe-head">
          {brand.logo ? (
            <img src={brand.logo} alt={brand.name} className="pub-entradas-logo" />
          ) : (
            <div className="pub-entradas-logo-placeholder" aria-hidden="true">★</div>
          )}
          <div>
            <p className="pe-club">{brand.name}</p>
            {brand.club && <p className="pe-sub">{brand.club}</p>}
          </div>
          {evento?.debug && <span className="pe-pill">Prueba · sin cobro</span>}
        </header>

        {statusError && <StatusBlock icon={<AlertTriangle size={28} />} title="No pudimos cargar la fiesta" text={statusError} />}

        {!statusError && status && !status.available && (
          <StatusBlock
            icon={status.reason === 'CORTE_ALCANZADO' || status.reason === 'CUPO_COMPLETO' ? <Ticket size={28} /> : <AlertTriangle size={28} />}
            title={status.reason === 'CORTE_ALCANZADO' || status.reason === 'CUPO_COMPLETO' ? status.evento?.titulo ?? 'Venta online cerrada' : 'Venta online cerrada'}
            text={REASON_TEXT[status.reason]}
          >
            {status.reason === 'CORTE_ALCANZADO' && status.evento && (
              <p className="pe-micro">
                {formatFecha(status.evento.fecha)}{status.evento.lugar ? ` · ${status.evento.lugar}` : ''}
                {status.evento.precioPuerta ? ` · En puerta: ${formatPrice(status.evento.precioPuerta)}.` : ''}
              </p>
            )}
            <p className="pe-micro">Si perdés tus QRs, pedilos en puerta con tu nombre y DNI.</p>
          </StatusBlock>
        )}

        {!statusError && status?.available && evento && !orderId && (
          <>
            <section className="pe-event" aria-label={evento.titulo}>
              <div className="pe-event-top">
                <p className="pe-overline">Entrada anticipada</p>
                <h1 className="pe-title">{evento.titulo}</h1>
                <p className="pe-event-meta"><CalendarDays size={15} aria-hidden="true" /> {formatFecha(evento.fecha)}</p>
                {evento.lugar && <p className="pe-event-meta"><MapPin size={15} aria-hidden="true" /> {evento.lugar}</p>}
                {evento.descripcion && <p className="pe-event-desc">{evento.descripcion}</p>}
              </div>
              <div className="pe-event-body">
                <div className="pe-price-row">
                  <div>
                    <span className="pe-price-label">Por entrada</span>
                    <strong className="pe-price">{formatPrice(evento.precio)}</strong>
                  </div>
                  {ahorroUnit > 0 && (
                    <span className="pe-save">Ahorrás {formatPrice(ahorroUnit)}</span>
                  )}
                </div>
                <div className="pe-facts">
                  {evento.precioPuerta && <span>En puerta: {formatPrice(evento.precioPuerta)}</span>}
                  {evento.quedan !== null && <span>Quedan {evento.quedan}</span>}
                  {evento.corteAnticipadaAt && <span>Anticipadas hasta el {formatCorte(evento.corteAnticipadaAt)}</span>}
                </div>
              </div>
            </section>

            <section aria-label="Cantidad de entradas">
              <h2 className="pe-h2">Cantidad de entradas</h2>
              <div className="pe-stepper-row">
                <div className="pub-entradas-stepper" role="group" aria-label="Cantidad de entradas">
                  <button type="button" onClick={() => setCant(cantidad - 1)} disabled={cantidad <= 1} aria-label="Quitar una entrada"><Minus size={20} aria-hidden="true" /></button>
                  <strong aria-live="polite">{cantidad} {cantidad === 1 ? 'entrada' : 'entradas'}</strong>
                  <button type="button" onClick={() => setCant(cantidad + 1)} disabled={cantidad >= maxCant} aria-label="Agregar una entrada"><Plus size={20} aria-hidden="true" /></button>
                </div>
                <span className="pub-entradas-total">{formatPrice(precioUnit * cantidad)}</span>
              </div>
              <p className="pe-micro">Cada entrada es válida para el ingreso de una persona.</p>
            </section>

            <section aria-label="Datos del comprador">
              <h2 className="pe-h2">Datos del comprador</h2>
              <div className="pe-fields">
                <div className="pe-field">
                  <label htmlFor="pe-nombre">Nombre y apellido</label>
                  <input
                    id="pe-nombre"
                    value={compradorNombre}
                    onChange={(e) => { setCompradorNombre(e.target.value); if (nombreError) setNombreError(null); }}
                    maxLength={120}
                    autoComplete="name"
                    aria-invalid={Boolean(nombreError)}
                    aria-describedby={nombreError ? 'pe-nombre-err' : undefined}
                  />
                  {nombreError && <p className="pe-field-err" id="pe-nombre-err" role="alert">{nombreError}</p>}
                </div>
                <div className="pe-field">
                  <label htmlFor="pe-celu">Celular</label>
                  <input
                    id="pe-celu"
                    value={compradorTelefono}
                    onChange={(e) => { setCompradorTelefono(e.target.value); if (celuError) setCeluError(null); }}
                    maxLength={40}
                    inputMode="tel"
                    autoComplete="tel"
                    aria-invalid={Boolean(celuError)}
                    aria-describedby={celuError ? 'pe-celu-err' : undefined}
                  />
                  {celuError && <p className="pe-field-err" id="pe-celu-err" role="alert">{celuError}</p>}
                </div>
              </div>
            </section>

            <section className="pe-summary" aria-label="Resumen de compra">
              <div className="pe-sum-row"><span>{cantidad} {cantidad === 1 ? 'entrada' : 'entradas'} × {formatPrice(precioUnit)}</span><span>{formatPrice(precioUnit * cantidad)}</span></div>
              {ahorroUnit > 0 && (
                <div className="pe-sum-row pe-sum-save"><span>Ahorro total vs. puerta</span><span>−{formatPrice(ahorroUnit * cantidad)}</span></div>
              )}
              <div className="pe-sum-row pe-sum-total"><span>Total a pagar</span><span>{formatPrice(precioUnit * cantidad)}</span></div>
            </section>

            {buyError && <p className="error-text" role="alert">{buyError}</p>}
            <button type="button" className="pub-entradas-pay" disabled={buying} onClick={handleBuy}>
              {buying ? (<><Loader2 size={20} className="pe-spin" aria-hidden="true" /> Preparando tu pago…</>) : evento.debug ? `Confirmar · ${formatPrice(precioUnit * cantidad)}` : `Pagar ${formatPrice(precioUnit * cantidad)}`}
            </button>
            <p className="pe-secure"><Lock size={14} aria-hidden="true" /> Pago seguro con Mercado Pago</p>

            <details className="pe-details">
              <summary>Cómo funciona</summary>
              <ol className="pe-steps">
                <li><Users size={17} aria-hidden="true" /> Elegí la cantidad de entradas y completá tus datos.</li>
                <li><CreditCard size={17} aria-hidden="true" /> Realizá el pago mediante Mercado Pago.</li>
                <li><QrCode size={17} aria-hidden="true" /> Recibí tus entradas digitales y presentá los QR en el ingreso.</li>
              </ol>
            </details>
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
        {order && printEntries.map((e) => {
          const gi = order.entries.findIndex((x) => (x.accessCode ?? x.codigo) === (e.accessCode ?? e.codigo));
          return <PrintTicket key={e.codigo} entry={e} order={order} index={gi >= 0 ? gi : 0} total={order.entries.length} />;
        })}
      </div>
    </div>
  );
};

function formatCorte(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())} hs`;
}

const StatusBlock: React.FC<{ icon: React.ReactNode; title: string; text: string; tone?: 'danger'; children?: React.ReactNode }> = ({ icon, title, text, tone, children }) => (
  <div className="pe-status" role="status">
    <span className={`pe-status-icon${tone === 'danger' ? ' pe-status-icon--danger' : ''}`} aria-hidden="true">{icon}</span>
    <p className="pe-status-title">{title}</p>
    {text && <p className="pe-status-text">{text}</p>}
    {children}
  </div>
);

const OrderResult: React.FC<{
  order: FiestaOrder | null;
  orderError: string | null;
  onPrintOne: (key: string) => void;
  onPrintAll: () => void;
}> = ({ order, orderError, onPrintOne, onPrintAll }) => {
  const [view, setView] = useState<'single' | 'all'>('single');
  const [sel, setSel] = useState(0);
  useEffect(() => { setSel(0); setView('single'); }, [order?.orderId]);
  if (orderError) {
    return (
      <StatusBlock icon={<XCircle size={28} />} title="No pudimos encontrar tu compra" text={orderError}>
        <a className="pub-entradas-link" href="/entradas"><ArrowLeft size={15} aria-hidden="true" /> Volver a la fiesta</a>
      </StatusBlock>
    );
  }
  if (!order) {
    return (
      <div className="pe-status" role="status">
        <Loader2 size={28} className="pe-spin" aria-hidden="true" />
        <p className="pe-status-title">Consultando tu pago...</p>
      </div>
    );
  }
  if (order.status === 'APPROVED' && order.entries.length > 0) {
    const orderUrl = `${window.location.origin}/entradas/retorno?orderId=${order.orderId}`;
    const waOrderHref = `https://wa.me/?text=${encodeURIComponent(`Mis entradas ${order.evento.titulo}: ${orderUrl}`)}`;
    const single = order.entries.length === 1;
    const firstKey = order.entries[0] ? (order.entries[0].accessCode ?? order.entries[0].codigo) : '';
    const goSel = (i: number) => {
      const n = order.entries.length;
      setSel(((i % n) + n) % n);
    };
    const safeSel = Math.min(sel, order.entries.length - 1);
    const visible = view === 'all' || single ? order.entries.map((e, i) => ({ e, i })) : [{ e: order.entries[safeSel]!, i: safeSel }];
    return (
      <div>
        <div className="pe-done">
          <span className="pe-done-icon" aria-hidden="true"><ShieldCheck size={30} /></span>
          <div>
            <p className="pe-done-title">¡Compra confirmada!</p>
            <p className="pe-done-sub">Tu pago fue acreditado correctamente.</p>
            <p className="pe-meta">{order.cantidad} {order.cantidad === 1 ? 'entrada' : 'entradas'} · {formatPrice(order.total)}</p>
          </div>
        </div>

        <div className="pe-actions-main">
          <button
            type="button"
            className="pub-entradas-pay"
            onClick={() => (single && firstKey ? onPrintOne(firstKey) : onPrintAll())}
          >
            <Download size={19} aria-hidden="true" /> {single ? 'Descargar entrada en PDF' : 'Descargar todas las entradas en PDF'}
          </button>
          <div className="pe-actions-sec">
            <a className="pe-wa" href={waOrderHref} target="_blank" rel="noreferrer">
              <Smartphone size={17} aria-hidden="true" /> Enviar por WhatsApp
            </a>
            <CopyLink url={orderUrl} />
          </div>
        </div>

        {!single && (
          <section aria-label="Mis entradas">
            <h2 className="pe-h2">Mis entradas</h2>
            <div className="pe-viewtoggle" role="group" aria-label="Modo de visualización">
              <button type="button" aria-pressed={view === 'single'} className={view === 'single' ? 'on' : ''} onClick={() => setView('single')}>Individual</button>
              <button type="button" aria-pressed={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>Todas</button>
            </div>
            {view === 'single' && (
              <>
                <div className="pe-chips" role="group" aria-label="Elegir entrada">
                  {order.entries.map((e, i) => (
                    <button
                      key={e.codigo}
                      type="button"
                      aria-pressed={i === safeSel}
                      className={i === safeSel ? 'on' : ''}
                      onClick={() => goSel(i)}
                    >
                      {e.codigo}
                    </button>
                  ))}
                </div>
                <div className="pe-nav">
                  <button type="button" onClick={() => goSel(safeSel - 1)} disabled={safeSel <= 0} aria-label="Entrada anterior">← Anterior</button>
                  <span aria-live="polite">Entrada {safeSel + 1} de {order.entries.length}</span>
                  <button type="button" onClick={() => goSel(safeSel + 1)} disabled={safeSel >= order.entries.length - 1} aria-label="Entrada siguiente">Siguiente →</button>
                </div>
              </>
            )}
          </section>
        )}

        {visible.map(({ e, i }) => (
          <TicketCard
            key={e.codigo}
            entry={e}
            index={i}
            total={order.entries.length}
            evento={order.evento}
            onPrint={(key) => onPrintOne(key)}
          />
        ))}

        <details className="pe-details">
          <summary>¿Cómo recupero mis entradas?</summary>
          <p>Guardá el enlace de esta página o compartilo por WhatsApp: con ese enlace volvés a ver tus QR cuando quieras.</p>
        </details>
      </div>
    );
  }
  if (order.status === 'REJECTED' || order.status === 'EXPIRED' || order.status === 'CANCELLED') {
    return (
      <StatusBlock icon={<XCircle size={28} />} tone="danger" title="El pago no se completó" text="Tu banco o Mercado Pago rechazó el pago. No se generó ninguna entrada.">
        <a className="pub-entradas-link" href="/entradas"><ArrowLeft size={15} aria-hidden="true" /> Volver a intentarlo</a>
      </StatusBlock>
    );
  }
  return (
    <StatusBlock icon={<Loader2 size={28} className="pe-spin" />} title="Pago pendiente de acreditación" text="Estamos esperando la confirmación de Mercado Pago. Tus QR aparecen acá automáticamente. No cierres esta página.">
      <a className="pub-entradas-link" href="/entradas">Volver a la fiesta</a>
    </StatusBlock>
  );
};

async function qrPngBlob(svg: SVGSVGElement, px = 800): Promise<Blob> {
  const xml = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('qr')); img.src = url; });
    // Margen blanco generoso (~12%): al menos 4 módulos de zona de silencio
    const quiet = Math.round(px * 0.12);
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('qr');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, px, px);
    ctx.drawImage(img, quiet, quiet, px - quiet * 2, px - quiet * 2);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), 'image/png'));
    if (!blob) throw new Error('qr');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const TicketCard: React.FC<{
  entry: FiestaEntry;
  index: number;
  total: number;
  evento: FiestaOrder['evento'];
  onPrint: (key: string) => void;
}> = ({ entry, index, total, evento, onPrint }) => {
  const key = entry.accessCode ?? entry.codigo;
  const cardRef = useRef<HTMLElement | null>(null);
  const [shareState, setShareState] = useState<'idle' | 'working' | 'shared' | 'downloaded'>('idle');
  const shareTimer = useRef<number | null>(null);
  useEffect(() => () => { if (shareTimer.current) window.clearTimeout(shareTimer.current); }, []);
  const flashShare = (s: 'shared' | 'downloaded') => {
    setShareState(s);
    if (shareTimer.current) window.clearTimeout(shareTimer.current);
    shareTimer.current = window.setTimeout(() => setShareState('idle'), 2500);
  };
  const shareEntry = async () => {
    if (shareState === 'working') return;
    const svg = cardRef.current?.querySelector('.pe-ticket-qr svg');
    if (!svg) return;
    setShareState('working');
    try {
      const blob = await qrPngBlob(svg as SVGSVGElement);
      const file = new File([blob], `entrada-${entry.codigo}.png`, { type: 'image/png' });
      // Solo se comparte la imagen de ESTA entrada: sin enlace ni datos de las demás
      if (typeof navigator.share === 'function' && (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title: `Mi entrada ${entry.codigo} · ${evento.titulo}`, text: `${evento.titulo} · ${entry.codigo}` });
        flashShare('shared');
      } else {
        const a = document.createElement('a');
        const href = URL.createObjectURL(blob);
        a.href = href;
        a.download = `entrada-${entry.codigo}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 5000);
        flashShare('downloaded');
      }
    } catch {
      // Cancelación del diálogo de compartir: volver a reposo sin ruido
      setShareState('idle');
    }
  };
  return (
    <article ref={cardRef} className="pe-ticket" aria-label={`Entrada ${index + 1} de ${total}: ${entry.codigo}`}>
      <div className="pe-ticket-head">
        <Ticket size={17} aria-hidden="true" />
        <div>
          <p className="pe-ticket-event">{evento.titulo}</p>
          <p className="pe-ticket-sub">Entrada {index + 1} de {total} · Entrada anticipada</p>
          <p className="pe-ticket-sub">{formatFecha(evento.fecha)}{evento.lugar ? ` · ${evento.lugar}` : ''}</p>
        </div>
      </div>
      <div className="pe-ticket-body">
        <div className="pe-ticket-qr">
          <QRCode value={entry.accessCode ?? entry.codigo} size={200} />
        </div>
        <strong className="pe-ticket-code">{entry.codigo}</strong>
        {(entry.titularNombre || entry.titularDni) && (
          <p className="pe-ticket-name">{entry.titularNombre ?? ''}{entry.titularDni ? ` · DNI ${entry.titularDni}` : ''}</p>
        )}
        <ul className="pe-ticket-rules">
          <li>Válida para un único ingreso.</li>
          <li>Presentá este código QR en el acceso al evento.</li>
          <li>No compartas tu código QR, salvo con quien use esta entrada.</li>
        </ul>
        <div className="pe-ticket-actions">
          <button type="button" className="pe-ticket-pdf" onClick={() => onPrint(key)}>
            <Download size={15} aria-hidden="true" /> PDF de esta entrada
          </button>
          <button
            type="button"
            className="pe-ticket-share"
            onClick={shareEntry}
            disabled={shareState === 'working'}
            aria-live="polite"
          >
            <Smartphone size={15} aria-hidden="true" /> {shareState === 'working' ? 'Preparando…' : shareState === 'shared' ? '¡Compartida!' : shareState === 'downloaded' ? 'Imagen descargada' : 'Compartir entrada'}
          </button>
        </div>
      </div>
    </article>
  );
};

const CopyLink: React.FC<{ url: string }> = ({ url }) => {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* noop */ }
      ta.remove();
    }
    setOk(true);
    window.setTimeout(() => setOk(false), 2500);
  };
  return (
    <button type="button" className="pe-copy" onClick={copy} aria-live="polite">
      <Copy size={17} aria-hidden="true" /> {ok ? 'Enlace copiado correctamente' : 'Copiar enlace de mis entradas'}
    </button>
  );
};

const PrintTicket: React.FC<{ entry: FiestaEntry; order: FiestaOrder; index: number; total: number }> = ({ entry, order, index, total }) => (
  <div className="pub-entradas-print-ticket">
    <h2>{order.evento.titulo}</h2>
    <p>{formatFecha(order.evento.fecha)}{order.evento.lugar ? ` · ${order.evento.lugar}` : ''}</p>
    <p>Entrada {index + 1} de {total} · {entry.codigo}</p>
    <div className="pub-entradas-print-qr">
      <QRCode value={entry.accessCode ?? entry.codigo} size={220} />
    </div>
    <p className="pub-entradas-print-code">{entry.codigo}</p>
    <p>{entry.titularNombre ?? ''}{entry.titularDni ? ` · DNI ${entry.titularDni}` : ''}</p>
    <p><strong>Válida para un único ingreso · Presentar en el acceso</strong></p>
    <p><small>Operación MP: {order.mpPaymentId ?? '—'}</small></p>
  </div>
);
