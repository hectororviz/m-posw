import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Camera, Eye, EyeOff, Globe, Pencil, Plus, Ticket, Trash2, Upload, X } from 'lucide-react';
import { apiClient, normalizeApiError } from '../api/client';
import {
  useAdminProducts,
  useCategories,
  useEntradaEventos,
  useEntradaFixtures,
  useEntradaRivales,
  useEntradaTicketTemplate,
  useEntradaTorneos,
  useEntradasSalesSummary,
  useEntradaBeneficios,
  useInternetPlans,
  useInvalidateEntradas,
  useTicketSales,
} from '../api/queries';
import type { EntradaBeneficio, EntradaBeneficioSector, EntradaEvento, EntradaFixture, EntradaSaleStatus, TicketSale } from '../api/types';
import { useToast } from '../components/ToastProvider';
import { ResumenJornada } from '../components/ResumenJornada';
import { ConfirmDialog } from '../components/ui/Modal';
import { SegmentedControl } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageLayout';
import { Tabs } from '../components/ui/Tabs';
import { useModuleAccess } from '../hooks/useModuleAccess';
import { formatDate, formatDateTime, formatMoney } from '../utils/format';

type TabId = 'ventas' | 'calendario' | 'abm' | 'beneficios' | 'diseno' | 'fiesta' | 'config';

const TABS: { id: TabId; label: string }[] = [
  { id: 'ventas', label: 'Ventas' },
  { id: 'calendario', label: 'Calendario' },
  { id: 'abm', label: 'ABM' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'diseno', label: 'Diseño' },
  { id: 'fiesta', label: 'Fiesta' },
  { id: 'config', label: 'Configuración' },
];

const todayISO = () => new Date().toISOString().slice(0, 10);

const fmtDateTime = (iso: string | null): string => (iso ? formatDateTime(iso).slice(0, 16) : '—');

const fmtFecha = (iso: string): string => formatDate(iso).slice(0, 5);

export const AdminEntradasPage: React.FC = () => {
  const access = useModuleAccess('ENTRADAS');
  const canWrite = access === 'FULL';
  // READ: solo Ventas y Calendario (con control total ahí).
  // ABM, Beneficios, Diseño, Fiesta y Configuración son FULL.
  const visibleTabs = TABS.filter((t) => canWrite || t.id === 'ventas' || t.id === 'calendario');
  const [tab, setTab] = useState<TabId>('ventas');
  const activeTab: TabId = visibleTabs.some((t) => t.id === tab) ? tab : 'ventas';

  return (
    <div className="treasury-page">
      <PageHeader title="Entradas" description="Venta de entradas y beneficios de bufet." />
      <Tabs
        tabs={visibleTabs.map((t) => ({ value: t.id, label: t.label }))}
        value={activeTab}
        onChange={(v) => setTab(v as TabId)}
      />
      <div className="treasury-content">
        {activeTab === 'ventas' && <VentasTab canWrite={canWrite} />}
        {activeTab === 'calendario' && <CalendarioTab canWrite />}
        {activeTab === 'abm' && <AbmTab canWrite={canWrite} />}
        {activeTab === 'beneficios' && <BeneficiosTab canWrite={canWrite} />}
        {activeTab === 'diseno' && <DisenoTab canWrite={canWrite} />}
        {activeTab === 'fiesta' && <FiestaTab canWrite={canWrite} />}
        {activeTab === 'config' && <ConfigTab canWrite={canWrite} />}
      </div>
    </div>
  );
};

// ── Ventas ───────────────────────────────────────────────────
const VentasTab: React.FC<{ canWrite: boolean }> = () => {
  const [sel, setSel] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data: fixtures } = useEntradaFixtures();
  const { data: eventos } = useEntradaEventos();
  const esEventoSel = sel.startsWith('E:');
  const fixtureId = sel.startsWith('P:') ? sel.slice(2) : undefined;
  const eventoId = esEventoSel ? sel.slice(2) : undefined;
  const { data: sales, isLoading } = useTicketSales(fixtureId, eventoId);
  const { data: summary } = useEntradasSalesSummary(fixtureId, eventoId);

  const rows = useMemo(
    () => (sales ?? []).filter((s) => !statusFilter || s.status === statusFilter),
    [sales, statusFilter],
  );

  const tituloDe = (s: TicketSale) =>
    s.evento ? s.evento.titulo : `${s.fixture?.torneo.nombre ?? '—'} vs ${s.fixture?.rival.nombre ?? '—'}`;

  return (
    <div className="admin-page">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        <select value={sel} onChange={(e) => setSel(e.target.value)} style={{ minWidth: 260 }}>
          <option value="">Partido/evento: todos (últimas 500)</option>
          {(fixtures ?? []).slice(-60).map((f) => (
            <option key={`P:${f.id}`} value={`P:${f.id}`}>
              {fmtFecha(f.fecha)} · {f.torneo.nombre} vs {f.rival.nombre}
            </option>
          ))}
          {(eventos ?? []).slice(-60).map((e) => (
            <option key={`E:${e.id}`} value={`E:${e.id}`}>
              {fmtFecha(e.fecha)} · ★ {e.titulo}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Estado: todos</option>
          {['APPROVED', 'PENDING', 'REJECTED', 'EXPIRED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {summary && sel && (
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          {!esEventoSel && summary.local !== undefined && summary.visitante !== undefined && (
            <>
              <div style={{ background: 'var(--color-surface-alt)', borderRadius: 8, padding: '0.6rem 1rem', minWidth: 150 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Entradas locales</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{`${summary.local} entrada${summary.local === 1 ? '' : 's'}`}</div>
              </div>
              <div style={{ background: 'var(--color-surface-alt)', borderRadius: 8, padding: '0.6rem 1rem', minWidth: 150 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Entradas visitantes</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{`${summary.visitante} entrada${summary.visitante === 1 ? '' : 's'}`}</div>
              </div>
            </>
          )}
          {[
            { label: 'Total entradas', value: `${summary.totalEntradas}` },
            {
              label: 'Recaudado',
              value: formatMoney(summary.recaudado || 0),
            },
          ].map((s) => (
            <div key={s.label} style={{ background: 'var(--color-surface-alt)', borderRadius: 8, padding: '0.6rem 1rem', minWidth: 150 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{s.label}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {sel && <ResumenJornada fixtureId={fixtureId} eventoId={eventoId} />}

      <div className="sales-table-wrapper" style={{ marginBottom: '1rem' }}>
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-date" style={{ flex: '0 0 130px' }}>Fecha</span>
            <span className="col-user" style={{ flex: 2 }}>Partido / Evento</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Sector</span>
            <span className="col-num" style={{ flex: '0 0 50px' }}>Cant</span>
            <span className="col-user" style={{ flex: 2 }}>Códigos</span>
            <span className="col-total" style={{ flex: '0 0 100px' }}>Total</span>
            <span className="col-method" style={{ flex: '0 0 100px' }}>Estado</span>
            <span className="col-user" style={{ flex: '0 0 130px' }}>POS</span>
          </div>
          {isLoading ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Cargando...</span></div>
          ) : rows.length === 0 ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Sin ventas para este filtro</span></div>
          ) : (
            rows.map((s) => (
              <div key={s.id} className="sales-table-row">
                <span className="col-date" style={{ flex: '0 0 130px' }}>{fmtDateTime(s.createdAt)}</span>
                <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>{tituloDe(s)}</span>
                <span className="col-method" style={{ flex: '0 0 90px' }}>{s.sector ?? 'GENERAL'}</span>
                <span className="col-num" style={{ flex: '0 0 50px', textAlign: 'center' }}>{s.cantidad}</span>
                <span className="col-user" style={{ flex: 2, fontFamily: 'monospace', fontSize: '0.8rem' }}>
                  {s.units.map((u) => u.codigo).join(', ')}
                  {s.units.some((u) => u.beneficioId) && <span title="Con beneficio de bufet"> ★</span>}
                </span>
                <span className="col-total" style={{ flex: '0 0 100px' }}>${s.total}</span>
                <span className="col-method" style={{ flex: '0 0 100px' }}><StatusBadge status={s.status} /></span>
                <span className="col-user" style={{ flex: '0 0 130px' }}>{s.device.nombre}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
        <span>Mostrando {rows.length} ventas</span>
      </div>
    </div>
  );
};

const StatusBadge: React.FC<{ status: EntradaSaleStatus }> = ({ status }) => {
  const colors: Record<string, string> = {
    APPROVED: 'var(--color-success)',
    PENDING: 'var(--color-warning)',
    REJECTED: 'var(--color-danger)',
    EXPIRED: 'var(--color-text-faint)',
    CANCELLED: 'var(--color-text-faint)',
  };
  return <span style={{ color: colors[status] ?? undefined, fontWeight: 600 }}>{status}</span>;
};

// ── Calendario ───────────────────────────────────────────────
type FixtureEstado = 'EN_CURSO' | 'PROGRAMADO' | 'JUGADO';

const fixtureEstado = (f: EntradaFixture, now: number): FixtureEstado => {
  const desde = new Date(f.ventanaDesde).getTime();
  const hasta = new Date(f.ventanaHasta).getTime();
  if (now >= desde && now <= hasta) return 'EN_CURSO';
  if (now < desde) return 'PROGRAMADO';
  return 'JUGADO';
};

const fmtHora = (iso: string): string => formatDateTime(iso).slice(11);

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const CalendarioTab: React.FC<{ canWrite: boolean }> = ({ canWrite }) => {
  const { pushToast } = useToast();
  const invalidate = useInvalidateEntradas();
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const from = `${month}-01`;
  const toDate = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0);
  const to = `${month}-${String(toDate.getDate()).padStart(2, '0')}`;
  const { data: fixtures, isLoading } = useEntradaFixtures(from, to);
  const { data: eventos, isLoading: isLoadingEventos } = useEntradaEventos(from, to);
  const { data: torneos } = useEntradaTorneos();
  const { data: rivales } = useEntradaRivales();
  const [showCreate, setShowCreate] = useState(false);
  const [kind, setKind] = useState<'PARTIDO' | 'ESPECIAL'>('PARTIDO');
  const [form, setForm] = useState({ fecha: todayISO(), torneoId: '', rivalId: '' });
  const [eform, setEform] = useState({ titulo: '', fecha: todayISO(), precio: '' });
  const [editing, setEditing] = useState<EntradaFixture | null>(null);
  const [editingEvento, setEditingEvento] = useState<EntradaEvento | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EntradaFixture | null>(null);
  const [deleteEventoTarget, setDeleteEventoTarget] = useState<EntradaEvento | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [ventana, setVentana] = useState({ desde: '', hasta: '' });
  const [eprecio, setEprecio] = useState('');
  const [etitulo, setEtitulo] = useState('');

  const err = (e: unknown) => pushToast(normalizeApiError(e), 'error');
  const now = Date.now();

  type CalItem =
    | { kind: 'PARTIDO'; key: string; fecha: string; titulo: string; subtitulo: string; ventanaDesde: string; ventanaHasta: string; activo: boolean; raw: EntradaFixture }
    | { kind: 'ESPECIAL'; key: string; fecha: string; titulo: string; subtitulo: string; ventanaDesde: string; ventanaHasta: string; activo: boolean; raw: EntradaEvento };

  const ordenados = useMemo(() => {
    const items: CalItem[] = [
      ...((fixtures ?? []).map((f): CalItem => ({
        kind: 'PARTIDO', key: `P:${f.id}`, fecha: f.fecha,
        titulo: `${f.torneo.nombre} vs ${f.rival.nombre}`, subtitulo: `$${f.torneo.precio}`,
        ventanaDesde: f.ventanaDesde, ventanaHasta: f.ventanaHasta, activo: f.activo, raw: f,
      }))),
      ...((eventos ?? []).map((e): CalItem => ({
        kind: 'ESPECIAL', key: `E:${e.id}`, fecha: e.fecha,
        titulo: `★ ${e.titulo}`, subtitulo: `$${e.precio}`,
        ventanaDesde: e.ventanaDesde, ventanaHasta: e.ventanaHasta, activo: e.activo, raw: e,
      }))),
    ];
    const rank = (i: CalItem) => (fixtureEstado({ ventanaDesde: i.ventanaDesde, ventanaHasta: i.ventanaHasta } as EntradaFixture, now) === 'EN_CURSO' ? 0 : fixtureEstado({ ventanaDesde: i.ventanaDesde, ventanaHasta: i.ventanaHasta } as EntradaFixture, now) === 'PROGRAMADO' ? 1 : 2);
    items.sort((a, b) => {
      const r = rank(a) - rank(b);
      if (r !== 0) return r;
      const fa = new Date(a.ventanaDesde).getTime();
      const fb = new Date(b.ventanaDesde).getTime();
      return rank(a) === 2 ? fb - fa : fa - fb;
    });
    return items;
  }, [fixtures, eventos, now]);

  const submitCreate = async () => {
    if (kind === 'ESPECIAL') {
      if (!eform.titulo.trim() || !eform.fecha || !eform.precio) {
        pushToast('Completá título, fecha y precio', 'error');
        return;
      }
      try {
        await apiClient.post('/entradas/eventos', {
          titulo: eform.titulo.trim().slice(0, 32),
          fecha: eform.fecha,
          precio: Number(eform.precio),
        });
        pushToast('Evento creado (ventana default 06:00 → 05:59+1)', 'success');
        setShowCreate(false);
        setEform({ titulo: '', fecha: todayISO(), precio: '' });
        invalidate();
      } catch (e) { err(e); }
      return;
    }
    if (!form.fecha || !form.torneoId || !form.rivalId) {
      pushToast('Completá fecha, torneo y rival', 'error');
      return;
    }
    try {
      await apiClient.post('/entradas/fixtures', form);
      pushToast('Partido agregado (ventana default 06:00 → 05:59+1)', 'success');
      setShowCreate(false);
      setForm({ fecha: todayISO(), torneoId: '', rivalId: '' });
      invalidate();
    } catch (e) { err(e); }
  };

  const openEdit = (f: EntradaFixture) => {
    setEditing(f);
    setVentana({ desde: toLocalInput(f.ventanaDesde), hasta: toLocalInput(f.ventanaHasta) });
  };

  const openEditEvento = (e: EntradaEvento) => {
    setEditingEvento(e);
    setVentana({ desde: toLocalInput(e.ventanaDesde), hasta: toLocalInput(e.ventanaHasta) });
    setEprecio(String(e.precio));
    setEtitulo(e.titulo);
  };

  const submitEdit = async () => {
    if (!editing) return;
    try {
      await apiClient.patch(`/entradas/fixtures/${editing.id}`, {
        ventanaDesde: ventana.desde ? new Date(ventana.desde).toISOString() : undefined,
        ventanaHasta: ventana.hasta ? new Date(ventana.hasta).toISOString() : undefined,
      });
      pushToast('Ventana actualizada', 'success');
      setEditing(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const submitEditEvento = async () => {
    if (!editingEvento) return;
    try {
      await apiClient.patch(`/entradas/eventos/${editingEvento.id}`, {
        titulo: etitulo.trim().slice(0, 32),
        precio: eprecio ? Number(eprecio) : undefined,
        ventanaDesde: ventana.desde ? new Date(ventana.desde).toISOString() : undefined,
        ventanaHasta: ventana.hasta ? new Date(ventana.hasta).toISOString() : undefined,
      });
      pushToast('Evento actualizado', 'success');
      setEditingEvento(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const toggleActive = async (f: EntradaFixture) => {
    try {
      await apiClient.patch(`/entradas/fixtures/${f.id}`, { activo: !f.activo });
      invalidate();
    } catch (e) { err(e); }
  };

  const toggleActiveEvento = async (e: EntradaEvento) => {
    try {
      await apiClient.patch(`/entradas/eventos/${e.id}`, { activo: !e.activo });
      if (e.activo && e.ventaWebActiva) pushToast('Evento desactivado y despublicado de la web', 'success');
      invalidate();
    } catch (e) { err(e); }
  };

  return (
    <div className="admin-page">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      <div className="sales-table-wrapper" style={{ marginBottom: '1rem' }}>
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-date" style={{ flex: '0 0 130px' }}>Fecha</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Tipo</span>
            <span className="col-user" style={{ flex: 2 }}>Partido / Evento</span>
            <span className="col-date" style={{ flex: '0 0 150px' }}>Horario</span>
            <span className="col-method" style={{ flex: '0 0 110px' }}>Estado</span>
            {canWrite && <span className="col-action" style={{ flex: '0 0 120px', textAlign: 'right' }}></span>}
          </div>
          {isLoading || isLoadingEventos ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Cargando...</span></div>
          ) : ordenados.length === 0 ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Sin partidos ni eventos este mes</span></div>
          ) : (
            ordenados.map((item) => {
              const estado = fixtureEstado({ ventanaDesde: item.ventanaDesde, ventanaHasta: item.ventanaHasta } as EntradaFixture, now);
              const jugado = estado === 'JUGADO';
              return (
                <div key={item.key} className="sales-table-row" style={jugado ? { opacity: 0.55 } : undefined}>
                  <span className="col-date" style={{ flex: '0 0 130px' }}>{fmtFecha(item.fecha)}</span>
                  <span className="col-method" style={{ flex: '0 0 90px' }}>{item.kind === 'ESPECIAL' ? '★ Fiesta' : 'Partido'}</span>
                  <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>
                    {item.titulo} <small style={{ color: 'var(--color-text-muted)' }}>({item.subtitulo})</small>
                    {item.kind === 'ESPECIAL' && (
                      <>
                        {' '}{item.activo
                          ? <span className="badge badge-success">Activa</span>
                          : <span className="badge badge-neutral">Inactiva</span>}
                        {' '}{(item.raw as EntradaEvento).ventaWebActiva
                          ? <span className="badge badge-info">Publicada</span>
                          : null}
                      </>
                    )}
                  </span>
                  <span className="col-date" style={{ flex: '0 0 150px' }}>{fmtHora(item.ventanaDesde)} → {fmtHora(item.ventanaHasta)}</span>
                  <span className="col-method" style={{ flex: '0 0 110px' }}><FixtureBadge estado={estado} /></span>
                  {canWrite && (
                    <span className="col-action" style={{ flex: '0 0 120px', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.25rem' }}>
                      <button className="btn-ghost" disabled={jugado} onClick={() => item.kind === 'PARTIDO' ? openEdit(item.raw as EntradaFixture) : openEditEvento(item.raw as EntradaEvento)} title="Editar" style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}><Pencil size={14} /></button>
                      <button className="btn-ghost" disabled={jugado} onClick={() => item.kind === 'PARTIDO' ? toggleActive(item.raw as EntradaFixture) : toggleActiveEvento(item.raw as EntradaEvento)} title={item.activo ? 'Desactivar' : 'Activar'} style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}>{item.activo ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                      <button className="btn-ghost" onClick={() => item.kind === 'PARTIDO' ? setDeleteTarget(item.raw as EntradaFixture) : setDeleteEventoTarget(item.raw as EntradaEvento)} title="Eliminar" style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem', color: 'var(--color-danger)' }}><Trash2 size={14} /></button>
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
        <span>Mostrando {ordenados.length} partidos/eventos</span>
      </div>

      {canWrite && (
        <button type="button" className="fab-button-v2" onClick={() => setShowCreate(true)} aria-label="Nuevo partido o evento" title="Nuevo partido o evento">
          <Plus size={24} />
        </button>
      )}
      {showCreate && canWrite && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>{kind === 'ESPECIAL' ? 'Nuevo evento' : 'Nuevo partido'}</h3>
              <button className="icon-button" onClick={() => setShowCreate(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <SegmentedControl
                  options={[
                    { value: 'PARTIDO', label: 'Torneo' },
                    { value: 'ESPECIAL', label: 'Especial' },
                  ]}
                  value={kind}
                  onChange={(v) => setKind(v as 'PARTIDO' | 'ESPECIAL')}
                />
              </div>
              {kind === 'ESPECIAL' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="settings-field"><label>Título (máx. 32 caracteres)</label>
                    <input value={eform.titulo} maxLength={32} onChange={(e) => setEform({ ...eform, titulo: e.target.value })} placeholder="Mini torneo U12" />
                    <small>{eform.titulo.length}/32</small>
                  </div>
                  <div className="settings-field"><label>Fecha</label>
                    <input type="date" value={eform.fecha} onChange={(e) => setEform({ ...eform, fecha: e.target.value })} />
                  </div>
                  <div className="settings-field"><label>Precio de la entrada</label>
                    <input value={eform.precio} onChange={(e) => setEform({ ...eform, precio: e.target.value })} placeholder="1500" inputMode="decimal" />
                  </div>
                  <button type="button" className="btn-primary btn-sm" onClick={submitCreate}>Guardar</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="settings-field"><label>Fecha</label>
                    <input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
                  </div>
                  <div className="settings-field"><label>Torneo</label>
                    <select value={form.torneoId} onChange={(e) => setForm({ ...form, torneoId: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {(torneos ?? []).filter((t) => t.activo).map((t) => <option key={t.id} value={t.id}>{t.nombre} (${t.precio})</option>)}
                    </select>
                  </div>
                  <div className="settings-field"><label>Rival</label>
                    <select value={form.rivalId} onChange={(e) => setForm({ ...form, rivalId: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {(rivales ?? []).filter((r) => r.activo).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                    </select>
                  </div>
                  <button type="button" className="btn-primary btn-sm" onClick={submitCreate}>Guardar</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Editar partido</h3>
              <button className="icon-button" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p>{editing.torneo.nombre} vs {editing.rival.nombre} ({fmtFecha(editing.fecha)})</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
                <div className="settings-field"><label>Desde</label>
                  <input type="datetime-local" value={ventana.desde} onChange={(e) => setVentana({ ...ventana, desde: e.target.value })} />
                </div>
                <div className="settings-field"><label>Hasta</label>
                  <input type="datetime-local" value={ventana.hasta} onChange={(e) => setVentana({ ...ventana, hasta: e.target.value })} />
                </div>
                <button type="button" className="btn-primary btn-sm" onClick={submitEdit}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {editingEvento && (
        <div className="modal-backdrop" onClick={() => setEditingEvento(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Editar evento</h3>
              <button className="icon-button" onClick={() => setEditingEvento(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="settings-field"><label>Título (máx. 32 caracteres)</label>
                  <input value={etitulo} maxLength={32} onChange={(e) => setEtitulo(e.target.value)} />
                  <small>{etitulo.length}/32</small>
                </div>
                <div className="settings-field"><label>Precio</label>
                  <input value={eprecio} onChange={(e) => setEprecio(e.target.value)} inputMode="decimal" />
                </div>
                <div className="settings-field"><label>Desde</label>
                  <input type="datetime-local" value={ventana.desde} onChange={(e) => setVentana({ ...ventana, desde: e.target.value })} />
                </div>
                <div className="settings-field"><label>Hasta</label>
                  <input type="datetime-local" value={ventana.hasta} onChange={(e) => setVentana({ ...ventana, hasta: e.target.value })} />
                </div>
                <button type="button" className="btn-primary btn-sm" onClick={submitEditEvento}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="Eliminar el partido"
          message={`Se eliminará ${deleteTarget.torneo.nombre} vs ${deleteTarget.rival.nombre} (${fmtFecha(deleteTarget.fecha)}). Solo es posible si aún no tiene ventas.`}
          confirmLabel="Eliminar"
          busy={deleting}
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await apiClient.delete(`/entradas/fixtures/${deleteTarget.id}`);
              pushToast('Partido eliminado', 'success');
              invalidate();
              setDeleteTarget(null);
            } catch (e) { err(e); } finally { setDeleting(false); }
          }}
        />
      )}
      {deleteEventoTarget && (
        <ConfirmDialog
          title="Eliminar el evento"
          message={`Se eliminará "${deleteEventoTarget.titulo}" (${fmtFecha(deleteEventoTarget.fecha)}). Solo es posible si aún no tiene ventas.`}
          confirmLabel="Eliminar"
          busy={deleting}
          onCancel={() => { if (!deleting) setDeleteEventoTarget(null); }}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await apiClient.delete(`/entradas/eventos/${deleteEventoTarget.id}`);
              pushToast('Evento eliminado', 'success');
              invalidate();
              setDeleteEventoTarget(null);
            } catch (e) { err(e); } finally { setDeleting(false); }
          }}
        />
      )}
    </div>
  );
};

const FixtureBadge: React.FC<{ estado: FixtureEstado }> = ({ estado }) => {
  const colors: Record<FixtureEstado, string> = {
    EN_CURSO: 'var(--color-success)',
    PROGRAMADO: 'var(--color-warning)',
    JUGADO: 'var(--color-text-faint)',
  };
  return <span style={{ color: colors[estado], fontWeight: 600 }}>{estado === 'EN_CURSO' ? 'EN CURSO' : estado}</span>;
};

// ── ABM ──────────────────────────────────────────────────────
const AbmTab: React.FC<{ canWrite: boolean }> = ({ canWrite }) => {
  const { pushToast } = useToast();
  const invalidate = useInvalidateEntradas();
  const { data: torneos } = useEntradaTorneos();
  const { data: rivales } = useEntradaRivales();
  const [torneoModal, setTorneoModal] = useState<null | { id?: string; nombre: string; precio: string }>(null);
  const [rivalModal, setRivalModal] = useState<null | { id?: string; nombre: string }>(null);
  const err = (e: unknown) => pushToast(normalizeApiError(e), 'error');

  const saveTorneo = async () => {
    if (!torneoModal || !torneoModal.nombre.trim() || !torneoModal.precio) {
      pushToast('Completá nombre y precio', 'error');
      return;
    }
    try {
      if (torneoModal.id) {
        await apiClient.patch(`/entradas/torneos/${torneoModal.id}`, { nombre: torneoModal.nombre.trim(), precio: Number(torneoModal.precio) });
        pushToast('Torneo actualizado', 'success');
      } else {
        await apiClient.post('/entradas/torneos', { nombre: torneoModal.nombre.trim(), precio: Number(torneoModal.precio) });
        pushToast('Torneo creado', 'success');
      }
      setTorneoModal(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const saveRival = async () => {
    if (!rivalModal || !rivalModal.nombre.trim()) {
      pushToast('Completá el nombre', 'error');
      return;
    }
    try {
      if (rivalModal.id) {
        await apiClient.patch(`/entradas/rivales/${rivalModal.id}`, { nombre: rivalModal.nombre.trim() });
        pushToast('Rival actualizado', 'success');
      } else {
        await apiClient.post('/entradas/rivales', { nombre: rivalModal.nombre.trim() });
        pushToast('Rival creado', 'success');
      }
      setRivalModal(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const toggleTorneo = async (id: string, activo: boolean) => {
    try { await apiClient.patch(`/entradas/torneos/${id}`, { activo: !activo }); invalidate(); } catch (e) { err(e); }
  };

  const toggleRival = async (id: string, activo: boolean) => {
    try { await apiClient.patch(`/entradas/rivales/${id}`, { activo: !activo }); invalidate(); } catch (e) { err(e); }
  };

  return (
    <div className="admin-page">
      <div className="sales-table-wrapper" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Torneos</h3>
          {canWrite && (
            <button type="button" className="btn-ghost" onClick={() => setTorneoModal({ nombre: '', precio: '' })} style={{ fontSize: '0.8rem' }}>
              <Plus size={14} /> Nuevo
            </button>
          )}
        </div>
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-user" style={{ flex: 2 }}>Nombre</span>
            <span className="col-total" style={{ flex: '0 0 120px' }}>Precio</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Activo</span>
            {canWrite && <span className="col-action" style={{ flex: '0 0 110px', textAlign: 'right' }}></span>}
          </div>
          {(torneos ?? []).length === 0 ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Sin torneos</span></div>
          ) : (
            (torneos ?? []).map((t) => (
              <div key={t.id} className="sales-table-row">
                <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>{t.nombre}</span>
                <span className="col-total" style={{ flex: '0 0 120px' }}>${t.precio}</span>
                <span className="col-method" style={{ flex: '0 0 90px' }}>{t.activo ? 'Sí' : 'No'}</span>
                {canWrite && (
                  <span className="col-action" style={{ flex: '0 0 110px', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.25rem' }}>
                    <button className="btn-ghost" onClick={() => setTorneoModal({ id: t.id, nombre: t.nombre, precio: String(t.precio) })} title="Editar" style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}><Pencil size={14} /></button>
                    <button className="btn-ghost" onClick={() => toggleTorneo(t.id, t.activo)} title={t.activo ? 'Desactivar' : 'Activar'} style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}>{t.activo ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="sales-table-wrapper" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Rivales</h3>
          {canWrite && (
            <button type="button" className="btn-ghost" onClick={() => setRivalModal({ nombre: '' })} style={{ fontSize: '0.8rem' }}>
              <Plus size={14} /> Nuevo
            </button>
          )}
        </div>
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-user" style={{ flex: 2 }}>Nombre</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Activo</span>
            {canWrite && <span className="col-action" style={{ flex: '0 0 110px', textAlign: 'right' }}></span>}
          </div>
          {(rivales ?? []).length === 0 ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Sin rivales</span></div>
          ) : (
            (rivales ?? []).map((r) => (
              <div key={r.id} className="sales-table-row">
                <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>{r.nombre}</span>
                <span className="col-method" style={{ flex: '0 0 90px' }}>{r.activo ? 'Sí' : 'No'}</span>
                {canWrite && (
                  <span className="col-action" style={{ flex: '0 0 110px', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.25rem' }}>
                    <button className="btn-ghost" onClick={() => setRivalModal({ id: r.id, nombre: r.nombre })} title="Editar" style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}><Pencil size={14} /></button>
                    <button className="btn-ghost" onClick={() => toggleRival(r.id, r.activo)} title={r.activo ? 'Desactivar' : 'Activar'} style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem' }}>{r.activo ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {torneoModal && canWrite && (
        <div className="modal-backdrop" onClick={() => setTorneoModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>{torneoModal.id ? 'Editar torneo' : 'Nuevo torneo'}</h3>
              <button className="icon-button" onClick={() => setTorneoModal(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="settings-field"><label>Nombre</label>
                  <input value={torneoModal.nombre} onChange={(e) => setTorneoModal({ ...torneoModal, nombre: e.target.value })} placeholder="Femenino" />
                </div>
                <div className="settings-field"><label>Precio de la entrada</label>
                  <input value={torneoModal.precio} onChange={(e) => setTorneoModal({ ...torneoModal, precio: e.target.value })} placeholder="1500" inputMode="decimal" />
                </div>
                <button type="button" className="btn-primary btn-sm" onClick={saveTorneo}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {rivalModal && canWrite && (
        <div className="modal-backdrop" onClick={() => setRivalModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>{rivalModal.id ? 'Editar rival' : 'Nuevo rival'}</h3>
              <button className="icon-button" onClick={() => setRivalModal(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="settings-field"><label>Nombre</label>
                  <input value={rivalModal.nombre} onChange={(e) => setRivalModal({ ...rivalModal, nombre: e.target.value })} placeholder="Mundialito" />
                </div>
                <button type="button" className="btn-primary btn-sm" onClick={saveRival}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── POS Mercado Pago dedicado ────────────────────────────────
// ── Diseño (editor + preview en vivo) ──────────────────────────
const PREVIEW_SAMPLE_PARTIDO: Record<string, string> = {
  club: 'Club Atlético Soler',
  torneo: 'Femenino',
  rival: 'Mundialito',
  fecha: '25/09 21:00',
  sector: 'LOCAL',
  codigo: 'L-013',
  codigos: 'L-013',
  precioUnit: '1500.00',
  cantidad: '1',
  total: '1500.00',
  descuento: '0',
  subtotal: '1500.00',
  ventaId: 'abc-123',
  fechaPago: '25/09 20:58',
  footer: 'Ticket no fiscal',
  benefitQr: 'ENT:K7Q2M9X4PA',
  beneficioNombre: 'Bebidas 20%',
  beneficioPorcentaje: '20%',
  escudo: '',
};

const PREVIEW_SAMPLE_EVENTO: Record<string, string> = {
  ...PREVIEW_SAMPLE_PARTIDO,
  evento: 'Mini torneo U12',
  codigo: 'E-007',
  codigos: 'E-007',
  sector: 'GENERAL',
};

const substituteVars = (value: string, sample: Record<string, string> = PREVIEW_SAMPLE_PARTIDO) =>
  value.replace(/\{\{(\w+)\}\}/g, (_, key: string) => sample[key] ?? `{{${key}}}`);

const PREVIEW_FONT_SIZE: Record<string, number> = { S: 11, M: 14, L: 18, XL: 26 };

const TicketPreview: React.FC<{ elements: Array<Record<string, unknown>>; escudoBase64: string | null; sample?: Record<string, string> }> = ({ elements, escudoBase64, sample }) => (
  <div style={{ background: '#fff', color: '#000', width: 300, padding: '12px 10px', fontFamily: 'monospace, monospace', borderRadius: 4, boxShadow: '0 1px 6px rgba(0,0,0,0.25)' }}>
    {elements.filter((el) => el.enabled !== false).map((el, i) => {
      const type = String(el.type ?? '');
      const align = (['left', 'center', 'right'] as const).includes(el.align as never) ? String(el.align) : 'center';
      if (type === 'line') return <hr key={i} style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />;
      if (type === 'spacer') return <div key={i} style={{ height: 10 }} />;
      if (type === 'logo') {
        return (
          <div key={i} style={{ textAlign: align as never, margin: '4px 0' }}>
            {escudoBase64 ? (
              <img src={`data:image/png;base64,${escudoBase64}`} alt="Escudo" style={{ width: 120, imageRendering: 'pixelated' }} />
            ) : (
              <div style={{ border: '1px dashed #888', color: '#888', fontSize: 11, padding: 10 }}>ESCUDO (sin imagen)</div>
            )}
          </div>
        );
      }
      if (type === 'qr') {
        const value = substituteVars(String(el.value ?? ''), sample);
        return (
          <div key={i} style={{ textAlign: align as never, margin: '6px 0' }}>
            <div style={{ display: 'inline-block', border: '2px solid #000', padding: 6, fontSize: 10, lineHeight: 1.4 }}>
              ▓▓░▓<br />░▓▓░<br />▓░▓▓
              <div style={{ marginTop: 4 }}>{value || 'QR'}</div>
            </div>
          </div>
        );
      }
      const size = PREVIEW_FONT_SIZE[String(el.size ?? 'M')] ?? 14;
      return (
        <div key={i} style={{ textAlign: align as never, fontSize: size, fontWeight: el.bold ? 'bold' : 'normal', margin: '2px 0', wordBreak: 'break-word' }}>
          {substituteVars(String(el.value ?? ''), sample)}
        </div>
      );
    })}
  </div>
);

// ── Beneficios de bufet ──────────────────────────────────────
type DestinoTipo = 'categoria' | 'producto' | 'internet';

const BeneficiosTab: React.FC<{ canWrite: boolean }> = () => {
  const { pushToast } = useToast();
  const invalidate = useInvalidateEntradas();
  const { data: beneficios, isLoading } = useEntradaBeneficios();
  const { data: categorias } = useCategories();
  const { data: productos } = useAdminProducts();
  const { data: planes } = useInternetPlans();
  const [modal, setModal] = useState<null | {
    id?: string;
    nombre: string;
    descripcion: string;
    sector: EntradaBeneficioSector;
    destinoTipo: DestinoTipo;
    categoriaProdId: string;
    productoId: string;
    internetPlanId: string;
    porcentaje: string;
    descuentoMaximo: string;
    usoUnico: boolean;
    activo: boolean;
  }>(null);
  const err = (e: unknown) => pushToast(normalizeApiError(e), 'error');

  const destinoNombre = (b: EntradaBeneficio) =>
    b.categoria?.name ?? b.producto?.name ?? b.internetPlan?.name ?? '—';

  const openCreate = () => setModal({
    nombre: '', descripcion: '', sector: 'AMBAS', destinoTipo: 'categoria',
    categoriaProdId: '', productoId: '', internetPlanId: '',
    porcentaje: '', descuentoMaximo: '', usoUnico: true, activo: true,
  });

  const openEdit = (b: EntradaBeneficio) => setModal({
    id: b.id,
    nombre: b.nombre,
    descripcion: b.descripcion ?? '',
    sector: b.sector,
    destinoTipo: b.productoId ? 'producto' : b.internetPlanId ? 'internet' : 'categoria',
    categoriaProdId: b.categoriaProdId ?? '',
    productoId: b.productoId ?? '',
    internetPlanId: b.internetPlanId ?? '',
    porcentaje: String(b.porcentaje),
    descuentoMaximo: b.descuentoMaximo != null ? String(b.descuentoMaximo) : '',
    usoUnico: b.usoUnico,
    activo: b.activo,
  });

  const save = async () => {
    if (!modal || !modal.nombre.trim() || !modal.porcentaje) {
      pushToast('Completá nombre y porcentaje', 'error');
      return;
    }
    const destinoId = modal.destinoTipo === 'categoria' ? modal.categoriaProdId : modal.destinoTipo === 'producto' ? modal.productoId : modal.internetPlanId;
    if (!destinoId) {
      pushToast('Seleccioná el destino del beneficio', 'error');
      return;
    }
    const payload: Record<string, unknown> = {
      nombre: modal.nombre.trim(),
      descripcion: modal.descripcion.trim() || undefined,
      sector: modal.sector,
      porcentaje: Number(modal.porcentaje),
      descuentoMaximo: modal.descuentoMaximo ? Number(modal.descuentoMaximo) : undefined,
      usoUnico: modal.usoUnico,
      activo: modal.activo,
      categoriaProdId: modal.destinoTipo === 'categoria' ? destinoId : undefined,
      productoId: modal.destinoTipo === 'producto' ? destinoId : undefined,
      internetPlanId: modal.destinoTipo === 'internet' ? destinoId : undefined,
    };
    try {
      if (modal.id) {
        await apiClient.patch(`/entradas/beneficios/${modal.id}`, payload);
        pushToast('Beneficio actualizado', 'success');
      } else {
        await apiClient.post('/entradas/beneficios', payload);
        pushToast('Beneficio creado', 'success');
      }
      setModal(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const toggle = async (b: EntradaBeneficio) => {
    try {
      await apiClient.patch(`/entradas/beneficios/${b.id}`, { activo: !b.activo });
      invalidate();
    } catch (e) { err(e); }
  };

  const [removeTarget, setRemoveTarget] = useState<EntradaBeneficio | null>(null);
  const [removing, setRemoving] = useState(false);
  const remove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await apiClient.delete(`/entradas/beneficios/${removeTarget.id}`);
      pushToast('Beneficio eliminado', 'success');
      invalidate();
      setRemoveTarget(null);
    } catch (e) { err(e); } finally { setRemoving(false); }
  };

  return (
    <div className="admin-page">
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0 0 0.75rem' }}>
        Descuento % estilo socios para canjear en bufet con el QR de la entrada. Alcance global por sector: se asigna
        automático al aprobar la venta (LOCAL, VISITANTE o AMBAS).
      </p>

      <div className="sales-table-wrapper" style={{ marginBottom: '1rem' }}>
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-user" style={{ flex: 2 }}>Beneficio</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Sector</span>
            <span className="col-user" style={{ flex: 2 }}>Destino</span>
            <span className="col-total" style={{ flex: '0 0 70px' }}>Dto</span>
            <span className="col-method" style={{ flex: '0 0 90px' }}>Uso</span>
            <span className="col-method" style={{ flex: '0 0 70px' }}>Estado</span>
            <span className="col-action" style={{ flex: '0 0 120px' }}></span>
          </div>
          {isLoading ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Cargando...</span></div>
          ) : (beneficios ?? []).length === 0 ? (
            <div className="sales-table-row"><span style={{ padding: '1rem', color: 'var(--color-text-muted)' }}>Sin beneficios: las entradas salen sin QR de bufet</span></div>
          ) : (
            (beneficios ?? []).map((b) => (
              <div key={b.id} className="sales-table-row">
                <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>{b.nombre}</span>
                <span className="col-method" style={{ flex: '0 0 90px' }}>{b.sector}</span>
                <span className="col-user" style={{ flex: 2 }}>{destinoNombre(b)}</span>
                <span className="col-total" style={{ flex: '0 0 70px', fontWeight: 600 }}>{Number(b.porcentaje)}%</span>
                <span className="col-method" style={{ flex: '0 0 90px' }}>{b.usoUnico ? 'Único' : 'Multiuso'}</span>
                <span className="col-method" style={{ flex: '0 0 70px' }}>
                  {b.activo ? <span className="badge badge-success">Activo</span> : <span className="badge badge-neutral">Inactivo</span>}
                </span>
                <span className="col-action" style={{ flex: '0 0 120px', display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => openEdit(b)} title="Editar"><Pencil size={16} /></button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => toggle(b)} title={b.activo ? 'Desactivar' : 'Activar'}>
                    {b.activo ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setRemoveTarget(b)} title="Eliminar" style={{ color: 'var(--color-danger-text)' }}><Trash2 size={16} /></button>
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <button type="button" className="fab-button-v2" onClick={openCreate} aria-label="Nuevo beneficio"><Plus size={24} /></button>

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal user-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{modal.id ? 'Editar beneficio' : 'Nuevo beneficio'}</h3>
              <button className="icon-button" onClick={() => setModal(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="settings-field">
                  <label>Nombre *</label>
                  <input value={modal.nombre} onChange={(e) => setModal({ ...modal, nombre: e.target.value })} placeholder="Bebidas 20% locales" />
                </div>
                <div className="settings-field">
                  <label>Descripción</label>
                  <input value={modal.descripcion} onChange={(e) => setModal({ ...modal, descripcion: e.target.value })} placeholder="Se canjea en bufet" />
                </div>
                <div className="settings-field">
                  <label>Sector *</label>
                  <select value={modal.sector} onChange={(e) => setModal({ ...modal, sector: e.target.value as EntradaBeneficioSector })}>
                    <option value="LOCAL">Solo locales</option>
                    <option value="VISITANTE">Solo visitantes</option>
                    <option value="AMBAS">Ambas</option>
                  </select>
                </div>
                <div className="settings-field">
                  <label>Destino</label>
                  <select value={modal.destinoTipo} onChange={(e) => setModal({ ...modal, destinoTipo: e.target.value as DestinoTipo })}>
                    <option value="categoria">Categoría</option>
                    <option value="producto">Producto</option>
                    <option value="internet">Plan de internet</option>
                  </select>
                </div>
                {modal.destinoTipo === 'categoria' ? (
                  <div className="settings-field">
                    <label>Categoría *</label>
                    <select value={modal.categoriaProdId} onChange={(e) => setModal({ ...modal, categoriaProdId: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {(categorias ?? []).filter((c) => c.active).map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                ) : modal.destinoTipo === 'producto' ? (
                  <div className="settings-field">
                    <label>Producto *</label>
                    <select value={modal.productoId} onChange={(e) => setModal({ ...modal, productoId: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {(productos ?? []).filter((p) => p.active).map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="settings-field">
                    <label>Plan de internet *</label>
                    <select value={modal.internetPlanId} onChange={(e) => setModal({ ...modal, internetPlanId: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {(planes ?? []).filter((p) => p.active).map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="settings-field">
                  <label>Porcentaje de descuento (%) *</label>
                  <input type="number" min="0" max="100" step="0.01" value={modal.porcentaje}
                    onChange={(e) => setModal({ ...modal, porcentaje: e.target.value })} placeholder="20" />
                </div>
                <div className="settings-field">
                  <label>Descuento máximo ($)</label>
                  <input type="number" min="0" step="0.01" value={modal.descuentoMaximo}
                    onChange={(e) => setModal({ ...modal, descuentoMaximo: e.target.value })} placeholder="Sin tope" />
                </div>
                <div className="settings-field">
                  <label className="toggle-switch">
                    <input type="checkbox" checked={modal.usoUnico} onChange={(e) => setModal({ ...modal, usoUnico: e.target.checked })} />
                    <span className="toggle-switch-track" />
                    Uso único (si no, multiuso)
                  </label>
                </div>
                <div className="settings-field">
                  <label className="toggle-switch">
                    <input type="checkbox" checked={modal.activo} onChange={(e) => setModal({ ...modal, activo: e.target.checked })} />
                    <span className="toggle-switch-track" />
                    Activo
                  </label>
                </div>
              </div>
              <div className="modal-footer" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
                <button type="button" className="btn-primary" onClick={save}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {removeTarget && (
        <ConfirmDialog
          title="Eliminar el beneficio"
          message={`Se eliminará "${removeTarget.nombre}". Con historial se desactiva.`}
          confirmLabel="Eliminar"
          busy={removing}
          onCancel={() => { if (!removing) setRemoveTarget(null); }}
          onConfirm={remove}
        />
      )}
    </div>
  );
};

const DisenoTab: React.FC<{ canWrite: boolean }> = ({ canWrite }) => {
  const { pushToast } = useToast();
  const invalidate = useInvalidateEntradas();
  const queryClient = useQueryClient();
  const [templateId, setTemplateId] = useState<'default' | 'evento'>('default');
  const { data: template } = useEntradaTicketTemplate(templateId);
  const [buffers, setBuffers] = useState<Record<string, Array<Record<string, unknown>> | undefined>>({});
  const [escudoWidth, setEscudoWidth] = useState('256');
  const [escudoFile, setEscudoFile] = useState<File | null>(null);
  const [escudoDims, setEscudoDims] = useState<{ w: number; h: number } | null>(null);
  const err = (e: unknown) => pushToast(normalizeApiError(e), 'error');

  const currentElements = buffers[templateId] ?? (template?.layout.elements as Array<Record<string, unknown>> | undefined) ?? [];
  const previewSample = templateId === 'evento' ? PREVIEW_SAMPLE_EVENTO : PREVIEW_SAMPLE_PARTIDO;

  const setElements = (els: Array<Record<string, unknown>> | null) =>
    setBuffers((b) => ({ ...b, [templateId]: els ?? undefined }));


  const { data: escudoFull } = useQuery({
    queryKey: ['entradas-escudo-full'],
    queryFn: async () => {
      const res = await apiClient.get<{ version: number; widthPx: number; pngBase64: string | null }>('/entradas/ticket-assets/escudo');
      return res.data;
    },
  });

  const saveTemplate = async () => {
    try {
      await apiClient.patch('/entradas/ticket-template', { id: templateId, widthCols: 32, elements: currentElements });
      pushToast(`Diseño ${templateId === 'evento' ? 'de eventos' : 'de partidos'} guardado`, 'success');
      setElements(null);
      invalidate();
    } catch (e) { err(e); }
  };

  const moveEl = (i: number, dir: -1 | 1) => {
    const next = [...currentElements];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setElements(next);
  };

  // V2s 58mm a 203dpi ≈ 8px por mm. El backend redimensiona por ancho
  // preservando proporción (128–576px).
  const escudoPrintSize = (() => {
    const w = Math.min(576, Math.max(128, Number(escudoWidth) || 256));
    if (!escudoDims) return null;
    const h = Math.round((w * escudoDims.h) / escudoDims.w);
    return { w, h, mmW: (w / 8).toFixed(0), mmH: (h / 8).toFixed(0) };
  })();

  const onPickEscudo = (file: File | undefined) => {
    setEscudoFile(file ?? null);
    setEscudoDims(null);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setEscudoDims({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const uploadEscudo = async () => {
    if (!escudoFile || !escudoPrintSize) return;
    try {
      const fd = new FormData();
      fd.append('file', escudoFile);
      fd.append('widthPx', String(escudoPrintSize.w));
      await apiClient.post('/entradas/ticket-assets/escudo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      pushToast(`Escudo actualizado (~${escudoPrintSize.mmW}×${escudoPrintSize.mmH}mm)`, 'success');
      setEscudoFile(null);
      setEscudoDims(null);
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['entradas-escudo-full'] });
      queryClient.invalidateQueries({ queryKey: ['entradas-escudo'] });
    } catch (e) { err(e); }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: '1.5rem', alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: '1.5rem' }}>
        <section>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0 }}><Ticket size={16} /> Diseño del ticket (32 columnas)</h3>
            <SegmentedControl
              options={[
                { value: 'default', label: 'Torneo' },
                { value: 'evento', label: 'Especial' },
              ]}
              value={templateId}
              onChange={(v) => setTemplateId(v as 'default' | 'evento')}
            />
          </div>
          <table className="sales-table">
            <thead><tr><th style={{ width: 90 }}>Bloque</th><th>Contenido</th><th style={{ width: 140 }}>Formato</th><th style={{ width: 44 }}>On</th>{canWrite && <th style={{ width: 110 }} />}</tr></thead>
            <tbody>
              {currentElements.map((el, i) => (
                <tr key={i} style={el.enabled === false ? { opacity: 0.5 } : undefined}>
                  <td><strong>{String(el.type ?? '?')}</strong></td>
                  <td>
                    {typeof el.value === 'string' ? (
                      <input value={el.value} disabled={!canWrite} style={{ width: '100%' }}
                        onChange={(e) => { const n = [...currentElements]; n[i] = { ...n[i], value: e.target.value }; setElements(n); }} />
                    ) : (
                      <span style={{ opacity: 0.6 }}>—</span>
                    )}
                  </td>
                  <td>
                    {el.type === 'text' ? (
                      <span style={{ display: 'inline-flex', gap: 4 }}>
                        <select value={String(el.size ?? 'M')} disabled={!canWrite} title="Tamaño"
                          onChange={(e) => { const n = [...currentElements]; n[i] = { ...n[i], size: e.target.value }; setElements(n); }}>
                          {['S', 'M', 'L', 'XL'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <select value={String(el.align ?? 'center')} disabled={!canWrite} title="Alineación"
                          onChange={(e) => { const n = [...currentElements]; n[i] = { ...n[i], align: e.target.value }; setElements(n); }}>
                          <option value="left">Izq</option>
                          <option value="center">Cen</option>
                          <option value="right">Der</option>
                        </select>
                        <button
                          type="button" className="btn-secondary btn-sm" disabled={!canWrite} title="Negrita"
                          style={el.bold ? { fontWeight: 800 } : undefined}
                          onClick={() => { const n = [...currentElements]; n[i] = { ...n[i], bold: !(n[i].bold === true) }; setElements(n); }}
                        >B</button>
                      </span>
                    ) : (
                      <span style={{ opacity: 0.6 }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input type="checkbox" checked={el.enabled !== false} disabled={!canWrite}
                      onChange={(e) => { const n = [...currentElements]; n[i] = { ...n[i], enabled: e.target.checked }; setElements(n); }} />
                  </td>
                  {canWrite && (
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button type="button" className="btn-secondary btn-sm" onClick={() => moveEl(i, -1)}><ArrowUp size={12} /></button>{' '}
                      <button type="button" className="btn-secondary btn-sm" onClick={() => moveEl(i, 1)}><ArrowDown size={12} /></button>{' '}
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setElements(currentElements.filter((_, j) => j !== i))}><X size={12} /></button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {canWrite && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="btn-primary btn-sm" onClick={saveTemplate}>Guardar diseño (v{(template?.version ?? 1) + (buffers[templateId] ? 1 : 0)})</button>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setElements(null)}>Descartar</button>
              <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', marginLeft: 'auto' }}>
                <select id="new-block-type" defaultValue="text" style={{ maxWidth: 130 }}>
                  <option value="text">Texto</option>
                  <option value="line">Línea</option>
                  <option value="spacer">Espacio</option>
                  <option value="qr">QR</option>
                  <option value="qr-beneficio">QR beneficio</option>
                  <option value="logo">Escudo</option>
                </select>
                <button
                  type="button" className="btn-secondary btn-sm"
                  disabled={currentElements.length >= 40}
                  onClick={() => {
                    const sel = document.getElementById('new-block-type') as HTMLSelectElement | null;
                    const type = sel?.value ?? 'text';
                    if (type === 'qr-beneficio') {
                      setElements([
                        ...currentElements,
                        { type: 'qr', value: '{{benefitQr}}', align: 'center', enabled: true },
                        { type: 'text', value: '{{beneficioNombre}} {{beneficioPorcentaje}}', size: 'M', align: 'center', bold: true, enabled: true },
                      ]);
                      return;
                    }
                    const base: Record<string, unknown> = { type, enabled: true };
                    if (type === 'text') Object.assign(base, { value: 'Nuevo texto', size: 'M', align: 'center' });
                    if (type === 'qr') Object.assign(base, { value: '{{codigo}}', align: 'center' });
                    if (type === 'logo') Object.assign(base, { value: '{{escudo}}', align: 'center' });
                    setElements([...currentElements, base]);
                  }}
                ><Plus size={14} /> Bloque</button>
              </span>
            </div>
          )}
          <p><small>{currentElements.length}/40 bloques · Variables: {'{{club}} {{torneo}} {{rival}} {{evento}} {{fecha}} {{sector}} {{codigo}} {{codigos}} {{precioUnit}} {{cantidad}} {{total}} {{descuento}} {{subtotal}} {{ventaId}} {{fechaPago}} {{footer}} {{escudo}} {{benefitQr}} {{beneficioNombre}} {{beneficioPorcentaje}}'}</small></p>
        </section>

        <section>
          <h3><Upload size={16} /> Escudo del club (monocromático)</h3>
          <p><small>Versión actual: v{escudoFull?.version ?? 1} · {escudoFull?.pngBase64 ? `imagen cargada (${escudoFull.widthPx}px)` : 'sin imagen'} · El POS la descarga una sola vez.</small></p>
          {canWrite && (
            <div className="settings-field" style={{ display: 'flex', gap: '0.5rem', alignItems: 'end', flexWrap: 'wrap' }}>
              <div><label>Ancho (px, 128–576)</label>
                <input type="number" min={128} max={576} value={escudoWidth} onChange={(e) => setEscudoWidth(e.target.value)} style={{ width: 90 }} />
                <div><small>384px = ancho completo 58mm · 8px ≈ 1mm</small></div>
              </div>
              <div><label>PNG o JPG (se convierte a 1-bit)</label>
                <input type="file" accept="image/png,image/jpeg" onChange={(e) => onPickEscudo(e.target.files?.[0])} />
                {escudoDims && escudoPrintSize && (
                  <div><small>Original {escudoDims.w}×{escudoDims.h} → impreso ~{escudoPrintSize.w}×{escudoPrintSize.h}px ≈ {escudoPrintSize.mmW}×{escudoPrintSize.mmH}mm</small></div>
                )}
              </div>
              <div><label>&nbsp;</label>
                <button type="button" className="btn-primary btn-sm" onClick={uploadEscudo} disabled={!escudoFile}><Upload size={14} /> Subir</button>
              </div>
            </div>
          )}
        </section>
      </div>

      <div style={{ position: 'sticky', top: 12 }}>
        <h3>Vista previa ({templateId === 'evento' ? 'especial' : 'torneo'})</h3>
        <p><small>Datos de ejemplo · aprox. 32 columnas{buffers[templateId] ? ' · con cambios sin guardar' : ''}</small></p>
        <TicketPreview elements={currentElements} escudoBase64={escudoFull?.pngBase64 ?? null} sample={previewSample} />
      </div>
    </div>
  );
};

// ── Fiesta fin de año (backoffice venta web + puerta) ──────
const toLocalInputFiesta = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const FiestaTab: React.FC<{ canWrite: boolean }> = ({ canWrite }) => {
  const { pushToast } = useToast();
  const invalidate = useInvalidateEntradas();
  const { data: eventos } = useEntradaEventos();
  const [selId, setSelId] = useState('');
  const sel = (eventos ?? []).find((e) => e.id === selId) ?? (eventos ?? [])[0];
  const { data: summary } = useEntradasSalesSummary(undefined, sel?.id);
  const [form, setForm] = useState({ precioPuerta: '', corte: '', cupoMax: '', descripcion: '', lugar: '', ventaWebActiva: false, ventaWebDebug: false });
  const [loadedFor, setLoadedFor] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [cform, setCform] = useState({ titulo: '', fecha: todayISO(), lugar: '', precio: '', precioPuerta: '', corte: '', cupoMax: '300', descripcion: '', ventaWebActiva: true, ventaWebDebug: true });
  const [pendingPublish, setPendingPublish] = useState<EntradaEvento | null>(null);
  const [pendingFullSave, setPendingFullSave] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const err = (e: unknown) => pushToast(normalizeApiError(e), 'error');

  if (sel && loadedFor !== sel.id) {
    setLoadedFor(sel.id);
    setForm({
      precioPuerta: sel.precioPuerta ?? '',
      corte: toLocalInputFiesta(sel.corteAnticipadaAt),
      cupoMax: sel.cupoMax != null ? String(sel.cupoMax) : '',
      descripcion: sel.descripcion ?? '',
      lugar: sel.lugar ?? '',
      ventaWebActiva: !!sel.ventaWebActiva,
      ventaWebDebug: !!(sel as { ventaWebDebug?: boolean }).ventaWebDebug,
    });
  }

  // La landing publica toma la primera con venta web activa: avisar si hay otra
  const otraActiva = (eventos ?? []).find((e) => e.ventaWebActiva && e.id !== sel?.id) ?? null;

  const toggleActiveFiesta = async (e: EntradaEvento) => {
    try {
      await apiClient.patch(`/entradas/eventos/${e.id}`, { activo: !e.activo });
      if (e.activo && e.ventaWebActiva) pushToast('Fiesta desactivada y despublicada de la web', 'success');
      invalidate();
    } catch (e2) { err(e2); }
  };

  const doPublish = async (e: EntradaEvento, value: boolean) => {
    setPublishing(true);
    try {
      await apiClient.patch(`/entradas/eventos/${e.id}`, { ventaWebActiva: value });
      pushToast(value ? `★ ${e.titulo} publicada en /entradas` : 'Fiesta despublicada', 'success');
      setPendingPublish(null);
      invalidate();
    } catch (e2) { err(e2); } finally { setPublishing(false); }
  };

  const askPublish = (e: EntradaEvento) => {
    if (!e.activo) {
      pushToast('Activá la fiesta antes de publicarla', 'error');
      return;
    }
    if (e.ventaWebActiva) {
      void doPublish(e, false);
      return;
    }
    const otra = (eventos ?? []).find((o) => o.ventaWebActiva && o.id !== e.id);
    if (otra) {
      setPendingPublish(e);
      return;
    }
    void doPublish(e, true);
  };

  const save = async () => {
    if (!sel) return;
    // Publicar desde el detalle con otra publicada → confirmar (igual que el toggle)
    if (form.ventaWebActiva && !sel.ventaWebActiva && otraActiva) {
      setPendingFullSave(true);
      return;
    }
    await performSave();
  };

  const performSave = async () => {
    if (!sel) return;
    setSaving(true);
    setPendingFullSave(false);
    try {
      await apiClient.patch(`/entradas/eventos/${sel.id}`, {
        precioPuerta: form.precioPuerta !== '' ? Number(form.precioPuerta) : undefined,
        corteAnticipadaAt: form.corte || undefined,
        cupoMax: form.cupoMax !== '' ? Number(form.cupoMax) : undefined,
        descripcion: form.descripcion || undefined,
        lugar: form.lugar || undefined,
        ventaWebActiva: form.ventaWebActiva,
        ventaWebDebug: form.ventaWebDebug,
      });
      pushToast('Fiesta actualizada', 'success');
      if (form.ventaWebActiva && otraActiva) pushToast(`Se despublicó "★ ${otraActiva.titulo}" (una sola publicada por vez)`, 'success');
      invalidate();
    } catch (e) { err(e); } finally { setSaving(false); }
  };

  const create = async () => {
    if (!cform.titulo.trim() || !cform.fecha || !cform.precio) {
      pushToast('Completá título, fecha y precio anticipada', 'error');
      return;
    }
    const otra = cform.ventaWebActiva ? (eventos ?? []).find((o) => o.ventaWebActiva) ?? null : null;
    setCreating(true);
    try {
      const res = await apiClient.post('/entradas/eventos', {
        titulo: cform.titulo.trim().slice(0, 32),
        fecha: cform.fecha,
        precio: Number(cform.precio),
        precioPuerta: cform.precioPuerta !== '' ? Number(cform.precioPuerta) : undefined,
        corteAnticipadaAt: cform.corte || undefined,
        cupoMax: cform.cupoMax !== '' ? Number(cform.cupoMax) : undefined,
        descripcion: cform.descripcion || undefined,
        lugar: cform.lugar || undefined,
        ventaWebActiva: cform.ventaWebActiva,
        ventaWebDebug: cform.ventaWebDebug,
      });
      pushToast(`Fiesta "${cform.titulo.trim().slice(0, 32)}" creada`, 'success');
      if (otra) pushToast(`Se despublicó "★ ${otra.titulo}" (una sola publicada por vez)`, 'success');
      setSelId(res.data.id);
      setLoadedFor('');
      setShowCreate(false);
      setCform({ titulo: '', fecha: todayISO(), lugar: '', precio: '', precioPuerta: '', corte: '', cupoMax: '300', descripcion: '', ventaWebActiva: true, ventaWebDebug: true });
      invalidate();
    } catch (e) { err(e); } finally { setCreating(false); }
  };

  if (!sel) return (
    <div className="admin-page" style={{ display: 'grid', gap: '1rem', maxWidth: 640 }}>
      <p style={{ color: 'var(--color-text-muted)' }}>Todavía no hay fiestas. Creá la primera:</p>
      {canWrite && <div><button type="button" className="btn-primary btn-sm" onClick={() => setShowCreate(true)}><Plus size={14} /> Nueva fiesta</button></div>}
      {showCreate && canWrite && <FiestaCreateModal cform={cform} setCform={setCform} creating={creating} onClose={() => setShowCreate(false)} onCreate={create} />}
    </div>
  );
  const vendidos = summary?.totalEntradas ?? 0;

  return (
    <div className="admin-page" style={{ display: 'grid', gap: '1rem', maxWidth: 720 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>Fiestas</h3>
        {canWrite && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => setShowCreate(true)} title="Nueva fiesta" style={{ whiteSpace: 'nowrap' }}>
            <Plus size={14} /> Nueva
          </button>
        )}
      </div>

      <div className="sales-table-wrapper">
        <div className="sales-table">
          <div className="sales-table-head">
            <span className="col-user" style={{ flex: 2 }}>Título</span>
            <span className="col-date" style={{ flex: '0 0 80px' }}>Fecha</span>
            <span className="col-total" style={{ flex: '0 0 80px' }}>Anticip.</span>
            <span className="col-total" style={{ flex: '0 0 80px' }}>Puerta</span>
            <span className="col-method" style={{ flex: '0 0 56px', textAlign: 'center' }} title="Activo: visible y vendible">Activo</span>
            <span className="col-method" style={{ flex: '0 0 56px', textAlign: 'center' }} title="Publicado: se vende en /entradas">Web</span>
            <span className="col-action" style={{ flex: '0 0 96px', textAlign: 'right' }} />
          </div>
          {(eventos ?? []).map((e) => (
            <div
              key={e.id}
              className="sales-table-row"
              onClick={() => setSelId(e.id)}
              style={{
                cursor: 'pointer',
                background: e.id === sel.id ? 'var(--color-surface-alt)' : undefined,
                opacity: e.activo ? undefined : 0.6,
              }}
              title="Ver detalle"
            >
              <span className="col-user" style={{ flex: 2, fontWeight: 500 }}>★ {e.titulo}</span>
              <span className="col-date" style={{ flex: '0 0 80px' }}>{fmtFecha(e.fecha)}</span>
              <span className="col-total" style={{ flex: '0 0 80px' }}>${e.precio}</span>
              <span className="col-total" style={{ flex: '0 0 80px' }}>{e.precioPuerta ? `$${e.precioPuerta}` : '—'}</span>
              <span className="col-method" style={{ flex: '0 0 56px', textAlign: 'center' }}>
                <button
                  className="btn-ghost" disabled={!canWrite}
                  onClick={(ev) => { ev.stopPropagation(); void toggleActiveFiesta(e); }}
                  title={e.activo ? 'Desactivar' : 'Activar'}
                  style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem', color: e.activo ? 'var(--color-success-text, #15803d)' : undefined }}
                >
                  {e.activo ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </span>
              <span className="col-method" style={{ flex: '0 0 56px', textAlign: 'center' }}>
                <button
                  className="btn-ghost" disabled={!canWrite || !e.activo}
                  onClick={(ev) => { ev.stopPropagation(); askPublish(e); }}
                  title={!e.activo ? 'Activá la fiesta para publicar' : e.ventaWebActiva ? 'Despublicar de /entradas' : 'Publicar en /entradas (despublica la anterior)'}
                  style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem', color: e.ventaWebActiva ? 'var(--accent-color, #0ea5e9)' : undefined }}
                >
                  <Globe size={14} />
                </button>
              </span>
              <span className="col-action" style={{ flex: '0 0 96px', textAlign: 'right' }}>
                <button
                  className="btn-ghost btn-sm" disabled={!canWrite}
                  onClick={(ev) => { ev.stopPropagation(); window.open(`/entradas/puerta?eventoId=${e.id}`, '_blank', 'noopener'); }}
                  title="Controlar ingresos en puerta"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <Camera size={14} /> Controlar
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ background: 'var(--color-surface-alt)', borderRadius: 8, padding: '0.75rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong style={{ flex: 1 }}>{sel.titulo} · anticipada ${sel.precio} · vendidos: {vendidos}{sel.cupoMax ? ` / ${sel.cupoMax}` : ''}</strong>
          <button
            type="button" className="btn-ghost btn-sm"
            onClick={() => window.open(`/entradas/puerta?eventoId=${sel.id}`, '_blank', 'noopener')}
            title="Controlar ingresos en puerta"
            style={{ whiteSpace: 'nowrap' }}
          >
            <Camera size={14} /> Controlar
          </button>
        </div>
        <div style={{ marginTop: '0.25rem' }}>
          {' '}{sel.activo
            ? <span className="badge badge-success">Activa</span>
            : <span className="badge badge-neutral">Inactiva</span>}
          {' '}{sel.ventaWebActiva ? <span className="badge badge-info">Publicada en /entradas</span> : null}
        </div>
        <br /><small>Puerta: <code>/entradas/puerta</code> (permiso ENTRADAS READ + home puerta)</small>
      </div>
      <div className="settings-field"><label>Precio anticipada ($)</label><input value={String(sel.precio)} disabled title="Se edita en Calendario" /></div>
      <div className="settings-field"><label>Precio en puerta ($)</label>
        <input value={form.precioPuerta} onChange={(e) => setForm({ ...form, precioPuerta: e.target.value })} placeholder="Ej. 8000" inputMode="decimal" disabled={!canWrite} />
      </div>
      <div className="settings-field"><label>Corte anticipada (hasta cuándo vale web)</label>
        <input type="datetime-local" value={form.corte} onChange={(e) => setForm({ ...form, corte: e.target.value })} disabled={!canWrite} />
      </div>
      <div className="settings-field"><label>Cupo máximo (vacío = sin límite)</label>
        <input value={form.cupoMax} onChange={(e) => setForm({ ...form, cupoMax: e.target.value })} placeholder="300" inputMode="numeric" disabled={!canWrite} />
      </div>
      <div className="settings-field"><label>Lugar</label>
        <input value={form.lugar} onChange={(e) => setForm({ ...form, lugar: e.target.value })} placeholder="Salón principal" disabled={!canWrite} />
      </div>
      <div className="settings-field"><label>Descripción / info para la landing</label>
        <textarea value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} rows={3} maxLength={500} disabled={!canWrite} />
      </div>
      <div className="settings-field">
        <label className="toggle-switch">
          <input type="checkbox" checked={form.ventaWebActiva} onChange={(e) => setForm({ ...form, ventaWebActiva: e.target.checked })} disabled={!canWrite || !sel.activo} />
          <span className="toggle-switch-track" />
          Venta web activa {!sel.activo ? '(requiere fiesta activa)' : ''}
        </label>
        {form.ventaWebActiva && otraActiva && (
          <small style={{ color: 'var(--color-warning-text, #b45309)' }}>
            Ojo: ★ {otraActiva.titulo} también tiene venta web activa. La landing publica la primera que encuentre.
          </small>
        )}
      </div>
      <div className="settings-field">
        <label className="toggle-switch">
          <input type="checkbox" checked={form.ventaWebDebug} onChange={(e) => setForm({ ...form, ventaWebDebug: e.target.checked })} disabled={!canWrite} />
          <span className="toggle-switch-track" />
          Modo prueba (sin Mercado Pago: aprueba directo)
        </label>
      </div>
      {canWrite && <button type="button" className="btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'Guardando...' : 'Guardar fiesta'}</button>}
      {showCreate && canWrite && <FiestaCreateModal cform={cform} setCform={setCform} creating={creating} onClose={() => setShowCreate(false)} onCreate={create} />}
      {pendingPublish && (
        <ConfirmDialog
          title="Publicar fiesta"
          message={`Se publicará "★ ${pendingPublish.titulo}" en /entradas y se despublicará "${((eventos ?? []).find((o) => o.ventaWebActiva && o.id !== pendingPublish.id)?.titulo ?? '')}". Solo una fiesta publicada por vez.`}
          confirmLabel="Publicar"
          busy={publishing}
          onCancel={() => { if (!publishing) setPendingPublish(null); }}
          onConfirm={() => doPublish(pendingPublish, true)}
        />
      )}
      {pendingFullSave && sel && (
        <ConfirmDialog
          title="Publicar fiesta"
          message={`Se guardará "★ ${sel.titulo}", se publicará en /entradas y se despublicará "${otraActiva?.titulo ?? ''}". Solo una fiesta publicada por vez.`}
          confirmLabel="Guardar y publicar"
          busy={saving}
          onCancel={() => { if (!saving) setPendingFullSave(false); }}
          onConfirm={() => performSave()}
        />
      )}
    </div>
  );
};

type FiestaCreateForm = {
  titulo: string; fecha: string; lugar: string; precio: string; precioPuerta: string;
  corte: string; cupoMax: string; descripcion: string; ventaWebActiva: boolean; ventaWebDebug: boolean;
};

const FiestaCreateModal: React.FC<{
  cform: FiestaCreateForm;
  setCform: (f: FiestaCreateForm) => void;
  creating: boolean;
  onClose: () => void;
  onCreate: () => void;
}> = ({ cform, setCform, creating, onClose, onCreate }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
      <div className="modal-header">
        <h3>Nueva fiesta</h3>
        <button className="icon-button" onClick={onClose}><X size={16} /></button>
      </div>
      <div className="modal-body">
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: 0 }}>
          Se crea el evento especial y queda configurado para venta web y puerta en un solo paso. Aparece en Calendario como ★.
        </p>
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          <div className="settings-field"><label>Título (máx. 32) *</label>
            <input value={cform.titulo} maxLength={32} onChange={(e) => setCform({ ...cform, titulo: e.target.value })} placeholder="Fiesta Fin de Año" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="settings-field"><label>Fecha *</label>
              <input type="date" value={cform.fecha} onChange={(e) => setCform({ ...cform, fecha: e.target.value })} />
            </div>
            <div className="settings-field"><label>Lugar</label>
              <input value={cform.lugar} maxLength={120} onChange={(e) => setCform({ ...cform, lugar: e.target.value })} placeholder="Salón principal" />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="settings-field"><label>Precio anticipada ($) *</label>
              <input value={cform.precio} onChange={(e) => setCform({ ...cform, precio: e.target.value })} placeholder="5000" inputMode="decimal" />
            </div>
            <div className="settings-field"><label>Precio en puerta ($)</label>
              <input value={cform.precioPuerta} onChange={(e) => setCform({ ...cform, precioPuerta: e.target.value })} placeholder="8000" inputMode="decimal" />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="settings-field"><label>Corte anticipada</label>
              <input type="datetime-local" value={cform.corte} onChange={(e) => setCform({ ...cform, corte: e.target.value })} />
            </div>
            <div className="settings-field"><label>Cupo (vacío = sin límite)</label>
              <input value={cform.cupoMax} onChange={(e) => setCform({ ...cform, cupoMax: e.target.value })} placeholder="300" inputMode="numeric" />
            </div>
          </div>
          <div className="settings-field"><label>Descripción / info para la landing</label>
            <textarea value={cform.descripcion} onChange={(e) => setCform({ ...cform, descripcion: e.target.value })} rows={2} maxLength={500} />
          </div>
          <div className="settings-field">
            <label className="toggle-switch">
              <input type="checkbox" checked={cform.ventaWebActiva} onChange={(e) => setCform({ ...cform, ventaWebActiva: e.target.checked })} />
              <span className="toggle-switch-track" />
              Venta web activa
            </label>
          </div>
          <div className="settings-field">
            <label className="toggle-switch">
              <input type="checkbox" checked={cform.ventaWebDebug} onChange={(e) => setCform({ ...cform, ventaWebDebug: e.target.checked })} />
              <span className="toggle-switch-track" />
              Modo prueba (sin Mercado Pago)
            </label>
          </div>
          <button type="button" className="btn-primary btn-sm" onClick={onCreate} disabled={creating}>{creating ? 'Creando...' : 'Crear fiesta'}</button>
        </div>
      </div>
    </div>
  </div>
);

// ── Configuración ────────────────────────────────────────────
// Dispositivos y MP por terminal viven en /admin/dispositivos (Sistema).
const ConfigTab: React.FC<{ canWrite: boolean }> = ({ canWrite: _canWrite }) => {
  void _canWrite;
  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      <section>
        <p><small>La gestión de terminales y su Mercado Pago se hace en Sistema → Dispositivos.</small></p>
      </section>
    </div>
  );
};
