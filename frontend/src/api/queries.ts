import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from './client';
import type { Acreedor, AcreedorDeuda, AcreedoresResumen, CashClose, Category, Coach, ConversationMessagesResponse, ConversationsResponse, EligiblePlayer, EntradaBeneficio, EntradaBeneficioValidation, EntradaEvento, EntradaFixture, EntradaRival, EntradaTicketAssetInfo, EntradaTicketTemplate, EntradaTorneo, EntradasMpPosStatus, EntradasSalesSummary, FichadoPlayer, FinanzasMonthly, InternetPlan, JornadaResumen, ManualMovement, MpAuditoriaResponse, MpAuditoriaStatus, MpAuditoriaItem, MpOauthStatus, NotifBatchStatus, NotificationStatusMap, NotificacionesConfig, NotificacionesHistoryResponse, NotificacionesJob, NotificacionesQueueResponse, NotificarDeudaBatchRequest, NotificarDeudaBatchResponse, PaginatedCoaches, PaginatedPlayers, PaginatedTournaments, Player, PlayerCategory, PlayersDashboard, PosDevice, Product, Responsable, Sale, Setting, Socio, SocioCuotaItem, SocioMatriz, SocioTipo, SociosTesoreriaResumen, StatsSummary, StockCategory, TicketSale, Tournament, TournamentCoachCategory, MoneyAccount, MoneyCategory, FinanzasSummary, FinanzasMovementsResponse, FinanzasRubroDetail, User, VoucherDetail, VoucherListItem, VoucherStats, InternetHealth, StaffVoucher, Asset, AssetCategory, AssetStatus, AssetEvent, PaginatedAssets, PaginatedWebhookRetries, UnreadCountResponse, WhatsAppMessage, WhatsAppPhoneInfo, WhatsAppTemplateInfo, MpStoresResponse } from './types';

const sevenMinutes = 7 * 60 * 1000;
const fiveMinutes = 5 * 60 * 1000;
const posStaleTime = 60 * 1000;

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await apiClient.get<Category[]>('/categories');
      return response.data;
    },
    staleTime: posStaleTime,
  });

export const useAdminCategories = () =>
  useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const response = await apiClient.get<Category[]>('/categories/all');
      return response.data;
    },
  });

export const useProductsByCategory = (categoryId?: string) =>
  useQuery({
    queryKey: ['products', categoryId],
    queryFn: async () => {
      const response = await apiClient.get<Product[]>('/categories/' + categoryId + '/products');
      return response.data;
    },
    enabled: Boolean(categoryId),
    staleTime: posStaleTime,
  });

export const useAdminProducts = () =>
  useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const response = await apiClient.get<Product[]>('/products/all');
      return response.data;
    },
  });

export const useRawMaterials = () =>
  useQuery({
    queryKey: ['raw-materials'],
    queryFn: async () => {
      const response = await apiClient.get<Product[]>('/products/raw-materials');
      return response.data;
    },
  });

export const usePublicSettings = () =>
  useQuery({
    queryKey: ['settings-public'],
    queryFn: async () => {
      const response = await apiClient.get<Setting>('/settings/public');
      return response.data;
    },
    staleTime: sevenMinutes,
  });

export const useSettings = () => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<Setting>('/settings');
        return response.data;
      } catch (err: unknown) {
        if ((err as { response?: { status?: number } })?.response?.status === 401) {
          const pub = await apiClient.get<Setting>('/settings/public');
          return pub.data;
        }
        throw err;
      }
    },
    staleTime: sevenMinutes,
    placeholderData: () => queryClient.getQueryData<Setting>(['settings']),
    retry: false,
  });
};

export const useMpOauthStatus = () =>
  useQuery({
    queryKey: ['mp-oauth-status'],
    queryFn: async () => {
      const response = await apiClient.get<MpOauthStatus>('/mp-oauth/status');
      return response.data;
    },
  });

export const useUsers = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get<User[]>('/users');
      return response.data;
    },
  });

export const useAdminSales = () =>
  useQuery({
    queryKey: ['admin-sales'],
    queryFn: async () => {
      const response = await apiClient.get<Sale[]>('/sales');
      return response.data;
    },
  });


export const useManualMovements = () =>
  useQuery({
    queryKey: ['manual-movements'],
    queryFn: async () => {
      const response = await apiClient.get<ManualMovement[]>('/sales/manual-movements');
      return response.data;
    },
  });

export const useStock = () =>
  useQuery({
    queryKey: ['stock'],
    queryFn: async () => {
      const response = await apiClient.get<StockCategory[]>('/stock');
      return response.data;
    },
  });

export const useCashCloses = () =>
  useQuery({
    queryKey: ['cash-closes'],
    queryFn: async () => {
      const response = await apiClient.get<CashClose[]>('/cash-close/list');
      return response.data;
    },
  });

// Finanzas simples (caja por cuentas + categorías)

export const useMoneyAccounts = () =>
  useQuery({
    queryKey: ['finanzas-accounts'],
    queryFn: async () => {
      const response = await apiClient.get<MoneyAccount[]>('/finanzas/accounts');
      return response.data;
    },
    staleTime: fiveMinutes,
  });

export const useMoneyCategories = () =>
  useQuery({
    queryKey: ['finanzas-categories'],
    queryFn: async () => {
      const response = await apiClient.get<MoneyCategory[]>('/finanzas/categories');
      return response.data;
    },
    staleTime: fiveMinutes,
  });

export const useFinanzasSummary = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ['finanzas-summary', params],
    queryFn: async () => {
      const response = await apiClient.get<FinanzasSummary>('/finanzas/summary', { params });
      return response.data;
    },
  });

export const useFinanzasMovements = (params?: {
  from?: string;
  to?: string;
  accountId?: string;
  categoryId?: string;
  search?: string;
  source?: string;
  responsableId?: string;
  groupVentas?: string;
  page?: number;
  limit?: number;
}, enabled = true) =>
  useQuery({
    queryKey: ['finanzas-movements', params],
    queryFn: async () => {
      const response = await apiClient.get<FinanzasMovementsResponse>('/finanzas/movements', {
        params,
      });
      return response.data;
    },
    enabled,
  });

export const useResponsables = () =>
  useQuery({
    queryKey: ['finanzas-responsables'],
    queryFn: async () => {
      const response = await apiClient.get<Responsable[]>('/finanzas/responsables');
      return response.data;
    },
    staleTime: fiveMinutes,
  });

export const useFinanzasMonthly = (year?: number) =>
  useQuery({
    queryKey: ['finanzas-monthly', year],
    queryFn: async () => {
      const response = await apiClient.get<FinanzasMonthly[]>('/finanzas/monthly', {
        params: year ? { year } : {},
      });
      return response.data;
    },
  });

// Auditoría MP (sync 1× por sesión + manual; stale largo para no re-sincronizar al navegar)
export const useMpAuditoria = (params?: {
  from?: string;
  to?: string;
  estado?: string;
  tipo?: string;
  search?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['mp-auditoria', params],
    queryFn: async () => {
      const response = await apiClient.get<MpAuditoriaResponse>('/mp-auditoria', { params });
      return response.data;
    },
    staleTime: 30 * 60 * 1000,
  });

export const useMpAuditoriaDetail = (id?: string) =>
  useQuery({
    queryKey: ['mp-auditoria', id],
    queryFn: async () => {
      const response = await apiClient.get<MpAuditoriaItem & { candidatos?: { id: string; orderNumber: number; total: number; paymentMethod: string; paidAt: string }[] }>(`/mp-auditoria/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useMpAuditoriaStatus = () =>
  useQuery({
    queryKey: ['mp-auditoria-status'],
    queryFn: async () => {
      const response = await apiClient.get<MpAuditoriaStatus>('/mp-auditoria/status');
      return response.data;
    },
    staleTime: 60 * 1000,
  });

export const useFinanzasRubroDetail = (
  categoryId?: string,
  params?: { from?: string; to?: string; accountId?: string; search?: string; page?: number; limit?: number },
) =>
  useQuery({
    queryKey: ['finanzas-rubro', categoryId, params],
    queryFn: async () => {
      const response = await apiClient.get<FinanzasRubroDetail>(
        `/finanzas/categories/${categoryId}/detail`,
        { params },
      );
      return response.data;
    },
    enabled: Boolean(categoryId),
  });

export const useAcreedores = () =>
  useQuery({
    queryKey: ['acreedores'],
    queryFn: async () => {
      const response = await apiClient.get<Acreedor[]>('/acreedores');
      return response.data;
    },
  });

export const useAcreedor = (id?: number) =>
  useQuery({
    queryKey: ['acreedor', id],
    queryFn: async () => {
      const response = await apiClient.get<Acreedor>(`/acreedores/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useAcreedorDeuda = (id?: number) =>
  useQuery({
    queryKey: ['acreedor-deuda', id],
    queryFn: async () => {
      const response = await apiClient.get<AcreedorDeuda>(`/acreedores/${id}/deuda`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useAcreedoresResumen = () =>
  useQuery({
    queryKey: ['acreedores-resumen'],
    queryFn: async () => {
      const response = await apiClient.get<AcreedoresResumen>('/acreedores/resumen');
      return response.data;
    },
  });

export const useStatsSummary = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['stats-summary', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const response = await apiClient.get<StatsSummary>(`/stats/summary?${params.toString()}`);
      return response.data;
    },
  });

// ─── Socios ─────────────────────────────────────────────

export const useSociosTipos = () =>
  useQuery({
    queryKey: ['socios-tipos'],
    queryFn: async () => {
      const response = await apiClient.get<SocioTipo[]>('/socios/tipos');
      return response.data;
    },
  });

export const useSocios = (filters?: { estado?: string; socioTipoId?: string; deuda?: string }) =>
  useQuery({
    queryKey: ['socios', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.estado) params.set('estado', filters.estado);
      if (filters?.socioTipoId) params.set('socioTipoId', filters.socioTipoId);
      if (filters?.deuda) params.set('deuda', filters.deuda);
      const response = await apiClient.get<Socio[]>(`/socios?${params.toString()}`);
      return response.data;
    },
  });

export const useSocio = (id?: number) =>
  useQuery({
    queryKey: ['socio', id],
    queryFn: async () => {
      const response = await apiClient.get<Socio>(`/socios/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useSocioCuotas = (id?: number) =>
  useQuery({
    queryKey: ['socio-cuotas', id],
    queryFn: async () => {
      const response = await apiClient.get<SocioCuotaItem[]>(`/socios/${id}/cuotas`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useSociosMatriz = (anio: number) =>
  useQuery({
    queryKey: ['socios-matriz', anio],
    queryFn: async () => {
      const response = await apiClient.get<SocioMatriz>(`/socios/reporte/matriz?anio=${anio}`);
      return response.data;
    },
    enabled: Boolean(anio),
  });

export const useSociosTesoreriaResumen = () =>
  useQuery({
    queryKey: ['socios-tesoreria-resumen'],
    queryFn: async () => {
      const response = await apiClient.get<SociosTesoreriaResumen>('/socios/tesoreria/resumen');
      return response.data;
    },
  });

// ─── Internet Vouchers ──────────────────────────────────

export const useInternetPlans = () =>
  useQuery({
    queryKey: ['internet-plans'],
    queryFn: async () => {
      const response = await apiClient.get<InternetPlan[]>('/internet/plans');
      return response.data;
    },
  });

export const useInternetVouchers = (saleId?: string, enriched = true) =>
  useQuery({
    queryKey: ['internet-vouchers', saleId, enriched],
    queryFn: async () => {
      const response = await apiClient.get<VoucherListItem[]>('/internet/vouchers/list', {
        params: { ...(saleId ? { saleId } : {}), ...(enriched ? { enriched: 'true' } : {}) },
      });
      return response.data;
    },
    staleTime: 30000,
  });

export const useInternetStats = () =>
  useQuery({
    queryKey: ['internet-stats'],
    queryFn: async () => {
      const response = await apiClient.get<VoucherStats>('/internet/vouchers/stats');
      return response.data;
    },
  });

export const useInternetVoucherDetail = (pin: string | null) =>
  useQuery({
    queryKey: ['internet-voucher-detail', pin],
    queryFn: async () => {
      const response = await apiClient.get<VoucherDetail>(`/internet/vouchers/${pin}`);
      return response.data;
    },
    enabled: !!pin,
    staleTime: 30000,
  });

export const useInternetHealth = () =>
  useQuery({
    queryKey: ['internet-health'],
    queryFn: async () => {
      const response = await apiClient.get<InternetHealth>('/internet/vouchers/health');
      return response.data;
    },
    staleTime: 30000,
  });

export const useStaffVouchers = (enabled = true) =>
  useQuery({
    queryKey: ['staff-vouchers'],
    queryFn: async () => {
      const response = await apiClient.get<StaffVoucher[]>('/internet/staff-vouchers');
      return response.data;
    },
    enabled,
    staleTime: 30000,
  });

// ─── Players / Jugadores ─────────────────────────────────

export const usePlayers = (params?: {
  search?: string;
  sex?: string;
  birthYear?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['players', params],
    queryFn: async () => {
      const response = await apiClient.get<PaginatedPlayers>('/players', { params });
      return response.data;
    },
  });

export const usePlayer = (id?: number) =>
  useQuery({
    queryKey: ['player', id],
    queryFn: async () => {
      const response = await apiClient.get<Player>(`/players/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const usePlayerCategories = () =>
  useQuery({
    queryKey: ['player-categories'],
    queryFn: async () => {
      const response = await apiClient.get<PlayerCategory[]>('/player-categories');
      return response.data;
    },
  });

export const usePlayerCategory = (id?: number) =>
  useQuery({
    queryKey: ['player-category', id],
    queryFn: async () => {
      const response = await apiClient.get<PlayerCategory>(`/player-categories/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useTournaments = (params?: {
  year?: number;
  allowedSex?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['tournaments', params],
    queryFn: async () => {
      const response = await apiClient.get<PaginatedTournaments>('/tournaments', { params });
      return response.data;
    },
  });

export const useTournament = (id?: number) =>
  useQuery({
    queryKey: ['tournament', id],
    queryFn: async () => {
      const response = await apiClient.get<Tournament>(`/tournaments/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useTournamentPlayers = (tournamentId?: number, params?: {
  search?: string;
  categoryId?: number;
}) =>
  useQuery({
    queryKey: ['tournament-players', tournamentId, params],
    queryFn: async () => {
      const response = await apiClient.get<FichadoPlayer[]>(
        `/tournaments/${tournamentId}/players`,
        { params },
      );
      return response.data;
    },
    enabled: Boolean(tournamentId),
  });

export const useEligiblePlayers = (tournamentId?: number) =>
  useQuery({
    queryKey: ['eligible-players', tournamentId],
    queryFn: async () => {
      const response = await apiClient.post<EligiblePlayer[]>(
        `/tournaments/${tournamentId}/players/eligible`,
      );
      return response.data;
    },
    enabled: Boolean(tournamentId),
  });

export const usePlayersDashboard = () =>
  useQuery({
    queryKey: ['players-dashboard'],
    queryFn: async () => {
      const response = await apiClient.get<PlayersDashboard>('/players-stats/dashboard');
      return response.data;
    },
  });

// ─── Coaches / DT's ──────────────────────────────────────

export const useCoaches = (params?: {
  search?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['coaches', params],
    queryFn: async () => {
      const response = await apiClient.get<PaginatedCoaches>('/coaches', { params });
      return response.data;
    },
  });

export const useCoach = (id?: number) =>
  useQuery({
    queryKey: ['coach', id],
    queryFn: async () => {
      const response = await apiClient.get<Coach>(`/coaches/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useTournamentCoaches = (tournamentId?: number) =>
  useQuery({
    queryKey: ['tournament-coaches', tournamentId],
    queryFn: async () => {
      const response = await apiClient.get<TournamentCoachCategory[]>(
        `/tournaments/${tournamentId}/coaches`,
      );
      return response.data;
    },
    enabled: Boolean(tournamentId),
  });

// ─── Patrimonio / Bienes ─────────────────────────────────

export const useAssets = (params?: {
  categoryId?: number;
  statusId?: number;
  location?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['assets', params],
    queryFn: async () => {
      const response = await apiClient.get<PaginatedAssets>('/assets', { params });
      return response.data;
    },
  });

export const useAsset = (id?: number) =>
  useQuery({
    queryKey: ['asset', id],
    queryFn: async () => {
      const response = await apiClient.get<Asset>(`/assets/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useAssetEvents = (id?: number) =>
  useQuery({
    queryKey: ['asset-events', id],
    queryFn: async () => {
      const response = await apiClient.get<AssetEvent[]>(`/assets/${id}/events`);
      return response.data;
    },
    enabled: Boolean(id),
  });

export const useAssetCategories = () =>
  useQuery({
    queryKey: ['asset-categories'],
    queryFn: async () => {
      const response = await apiClient.get<AssetCategory[]>('/asset-categories');
      return response.data;
    },
  });

export const useAssetStatuses = () =>
  useQuery({
    queryKey: ['asset-statuses'],
    queryFn: async () => {
      const response = await apiClient.get<AssetStatus[]>('/asset-statuses');
      return response.data;
    },
  });

export const useCreateAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      categoryId: number;
      location?: string;
      acquisitionDate?: string;
      acquisitionValue?: string;
      notes?: string;
    }) => {
      const response = await apiClient.post<Asset>('/assets', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
};

export const useUpdateAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: {
      id: number;
      name?: string;
      description?: string;
      categoryId?: number;
      location?: string;
      acquisitionDate?: string;
      acquisitionValue?: string;
      notes?: string;
    }) => {
      const response = await apiClient.patch<Asset>(`/assets/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
};

export const useChangeAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, statusId, description }: {
      id: number;
      statusId: number;
      description?: string;
    }) => {
      const response = await apiClient.patch<Asset>(`/assets/${id}/status`, { statusId, description });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
};

export const useDeleteAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiClient.delete<Asset>(`/assets/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
};

export const useCreateAssetCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string }) => {
      const response = await apiClient.post<AssetCategory>('/asset-categories', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-categories'] });
    },
  });
};

export const useUpdateAssetCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const response = await apiClient.patch<AssetCategory>(`/asset-categories/${id}`, { name });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-categories'] });
    },
  });
};

export const useToggleAssetCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiClient.patch<AssetCategory>(`/asset-categories/${id}/toggle`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-categories'] });
    },
  });
};

export const useCreateAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string }) => {
      const response = await apiClient.post<AssetStatus>('/asset-statuses', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-statuses'] });
    },
  });
};

export const useUpdateAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const response = await apiClient.patch<AssetStatus>(`/asset-statuses/${id}`, { name });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-statuses'] });
    },
  });
};

export const useToggleAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await apiClient.patch<AssetStatus>(`/asset-statuses/${id}/toggle`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-statuses'] });
    },
  });
};

export const useDeleteAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/asset-statuses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-statuses'] });
    },
  });
};

// ─── Notificaciones (WhatsApp Cloud API) ─────────────────

export const useNotificacionesConfig = () =>
  useQuery({
    queryKey: ['notificaciones-config'],
    queryFn: async () => {
      const response = await apiClient.get<NotificacionesConfig>('/notificaciones/config');
      return response.data;
    },
    staleTime: 15000,
  });

export const useTestNotificacionesConnection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<{ ok: boolean; message: string; phoneNumberId?: string }>('/notificaciones/test');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-config'] });
    },
  });
};

export const useNotificacionesHistory = (page = 1, limit = 50, filters?: { status?: string; acreedorId?: number }) =>
  useQuery({
    queryKey: ['notificaciones-history', page, limit, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.acreedorId) params.set('acreedorId', String(filters.acreedorId));
      params.set('page', String(page));
      params.set('limit', String(limit));
      const response = await apiClient.get<NotificacionesHistoryResponse>(`/notificaciones/history?${params}`);
      return response.data;
    },
  });

export const useNotificacionesQueue = (status?: string, page = 1, limit = 50) =>
  useQuery({
    queryKey: ['notificaciones-queue', status, page, limit],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      params.set('page', String(page));
      params.set('limit', String(limit));
      const response = await apiClient.get<NotificacionesQueueResponse>(`/notificaciones/queue?${params}`);
      return response.data;
    },
    refetchInterval: 8000,
  });

export const useNotificacionesRetry = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jobIds: number[]) => {
      const response = await apiClient.post('/notificaciones/queue/retry', { jobIds });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useNotificacionesPause = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/notificaciones/queue/pause');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useNotificacionesResume = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/notificaciones/queue/resume');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useNotificacionesCancelAll = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/notificaciones/queue/cancel-all');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useNotificarDeuda = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (acreedorId: number) => {
      const response = await apiClient.post(`/acreedores/${acreedorId}/notificar-deuda`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useNotificarDeudaBatch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: NotificarDeudaBatchRequest) => {
      const response = await apiClient.post<NotificarDeudaBatchResponse>('/acreedores/notificar-deuda-batch', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acreedores'] });
      queryClient.invalidateQueries({ queryKey: ['notificaciones-queue'] });
    },
  });
};

export const useBatchStatus = (batchId?: string) =>
  useQuery({
    queryKey: ['batch-status', batchId],
    queryFn: async () => {
      const response = await apiClient.get<NotifBatchStatus>(`/acreedores/batch/${batchId}/status`);
      return response.data;
    },
    enabled: Boolean(batchId),
    refetchInterval: 5000,
  });

export const useAcreedorNotificaciones = (acreedorId?: number) =>
  useQuery({
    queryKey: ['acreedor-notificaciones', acreedorId],
    queryFn: async () => {
      const response = await apiClient.get<NotificacionesJob[]>(`/acreedores/${acreedorId}/notificaciones`);
      return response.data;
    },
    enabled: Boolean(acreedorId),
  });

export const useNotificationStatus = (acreedorIds: number[]) =>
  useQuery({
    queryKey: ['notification-status', acreedorIds],
    queryFn: async () => {
      const ids = acreedorIds.join(',');
      const response = await apiClient.get<NotificationStatusMap>(`/acreedores/notification-status?ids=${ids}`);
      return response.data;
    },
    enabled: acreedorIds.length > 0,
  });

export const useConversations = (page = 1, limit = 50) =>
  useQuery({
    queryKey: ['notificaciones-conversations', page, limit],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      const response = await apiClient.get<ConversationsResponse>(`/notificaciones/conversations?${params}`);
      return response.data;
    },
    refetchInterval: 10000,
  });

export const useConversationMessages = (conversationId?: number, page = 1, limit = 100) =>
  useQuery({
    queryKey: ['conversation-messages', conversationId, page, limit],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      const response = await apiClient.get<ConversationMessagesResponse>(`/notificaciones/conversations/${conversationId}/messages?${params}`);
      return response.data;
    },
    enabled: Boolean(conversationId),
  });

export const useSendConversationMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ conversationId, text }: { conversationId: number; text: string }) => {
      const response = await apiClient.post(`/notificaciones/conversations/${conversationId}/send`, { text });
      return response.data;
    },
    onMutate: async ({ conversationId, text }) => {
      await queryClient.cancelQueries({ queryKey: ['conversation-messages', conversationId] });
      const previous = queryClient.getQueryData<ConversationMessagesResponse>(['conversation-messages', conversationId]);
      queryClient.setQueryData<ConversationMessagesResponse>(['conversation-messages', conversationId], (old) => {
        if (!old) return old;
        const optimisticMsg: WhatsAppMessage = {
          id: -(Date.now()),
          conversationId,
          direction: 'OUTBOUND',
          content: text,
          externalMessageId: null,
          status: 'sending',
          createdAt: new Date().toISOString(),
        };
        return { ...old, messages: [...old.messages, optimisticMsg], total: old.total + 1 };
      });
      return { previous };
    },
    onError: (_err, { conversationId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['conversation-messages', conversationId], context.previous);
      }
    },
    onSettled: (_data, _err, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation-messages', conversationId] });
    },
  });
};

export const useDeleteConversationMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ conversationId, messageId }: { conversationId: number; messageId: number }) => {
      await apiClient.delete(`/notificaciones/conversations/${conversationId}/messages/${messageId}`);
    },
    onSuccess: (_data, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ['conversation-messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['notificaciones-conversations'] });
    },
  });
};

export const useDeleteConversation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (conversationId: number) => {
      await apiClient.delete(`/notificaciones/conversations/${conversationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation-messages'] });
    },
  });
};

export const usePhoneInfo = () =>
  useQuery({
    queryKey: ['whatsapp-phone-info'],
    queryFn: async () => {
      const response = await apiClient.get<WhatsAppPhoneInfo>('/notificaciones/phone-info');
      return response.data;
    },
    enabled: false,
    retry: false,
  });

export const useWhatsAppTemplates = () =>
  useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: async () => {
      const response = await apiClient.get<WhatsAppTemplateInfo[]>('/notificaciones/templates');
      return response.data;
    },
    enabled: false,
    retry: false,
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: ['whatsapp-unread-count'],
    queryFn: async () => {
      const response = await apiClient.get<UnreadCountResponse>('/notificaciones/conversations/unread-count');
      return response.data;
    },
    refetchInterval: 10000,
  });

export const useMarkAllConversationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/notificaciones/conversations/read-all');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notificaciones-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['whatsapp-unread-count'] });
    },
  });
};

export const useEntradaTorneos = () =>
  useQuery({
    queryKey: ['entradas-torneos'],
    queryFn: async () => {
      const response = await apiClient.get<EntradaTorneo[]>('/entradas/torneos');
      return response.data;
    },
  });

export const useEntradaRivales = () =>
  useQuery({
    queryKey: ['entradas-rivales'],
    queryFn: async () => {
      const response = await apiClient.get<EntradaRival[]>('/entradas/rivales');
      return response.data;
    },
  });

export const useEntradaFixtures = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['entradas-fixtures', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const qs = params.toString();
      const response = await apiClient.get<EntradaFixture[]>(`/entradas/fixtures${qs ? `?${qs}` : ''}`);
      return response.data;
    },
  });

export const useEntradaEventos = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['entradas-eventos', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const qs = params.toString();
      const response = await apiClient.get<EntradaEvento[]>(`/entradas/eventos${qs ? `?${qs}` : ''}`);
      return response.data;
    },
  });

export const usePosDevices = () =>
  useQuery({
    queryKey: ['dispositivos'],
    queryFn: async () => {
      const response = await apiClient.get<PosDevice[]>('/dispositivos');
      return response.data;
    },
  });

export const useInvalidateDispositivos = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['dispositivos'] });
    queryClient.invalidateQueries({ queryKey: ['dispositivos-mp-stores'] });
  };
};

export const useDispositivosMpStores = (enabled = true) =>
  useQuery({
    queryKey: ['dispositivos-mp-stores'],
    queryFn: async () => {
      const response = await apiClient.get<MpStoresResponse>('/dispositivos/mp-stores');
      return response.data;
    },
    enabled,
  });

export const useTicketSales = (fixtureId?: string, eventoId?: string) =>
  useQuery({
    queryKey: ['entradas-sales', fixtureId, eventoId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (fixtureId) params.set('fixtureId', fixtureId);
      if (eventoId) params.set('eventoId', eventoId);
      const qs = params.toString();
      const response = await apiClient.get<TicketSale[]>(`/entradas/sales${qs ? `?${qs}` : ''}`);
      return response.data;
    },
  });

export const useEntradasSalesSummary = (fixtureId?: string, eventoId?: string) =>
  useQuery({
    queryKey: ['entradas-sales-summary', fixtureId, eventoId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (fixtureId) params.set('fixtureId', fixtureId);
      if (eventoId) params.set('eventoId', eventoId);
      const response = await apiClient.get<EntradasSalesSummary>(`/entradas/sales/summary?${params.toString()}`);
      return response.data;
    },
    enabled: Boolean(fixtureId || eventoId),
  });

export const useEntradasJornadaResumen = (fixtureId?: string, eventoId?: string) =>
  useQuery({
    queryKey: ['entradas-jornada', fixtureId, eventoId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (fixtureId) params.set('fixtureId', fixtureId);
      if (eventoId) params.set('eventoId', eventoId);
      const response = await apiClient.get<JornadaResumen>(`/entradas/sales/jornada?${params.toString()}`);
      return response.data;
    },
    enabled: Boolean(fixtureId || eventoId),
  });

export const downloadEntradasJornadaPdf = async (fixtureId?: string, eventoId?: string): Promise<void> => {
  const params = new URLSearchParams();
  if (fixtureId) params.set('fixtureId', fixtureId);
  if (eventoId) params.set('eventoId', eventoId);
  const response = await apiClient.get(`/entradas/sales/jornada.pdf?${params.toString()}`, { responseType: 'blob' });
  const disposition: string = response.headers?.['content-disposition'] ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? 'jornada.pdf';
  const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const useEntradaTicketTemplate = (templateId: string = 'default') =>
  useQuery({
    queryKey: ['entradas-ticket-template', templateId],
    queryFn: async () => {
      const response = await apiClient.get<EntradaTicketTemplate>(`/entradas/ticket-template?id=${templateId}`);
      return response.data;
    },
  });

export const useEntradaEscudoInfo = () =>
  useQuery({
    queryKey: ['entradas-escudo'],
    queryFn: async () => {
      const response = await apiClient.get<EntradaTicketAssetInfo>('/entradas/ticket-assets/escudo-info');
      return response.data;
    },
  });

export const useInvalidateEntradas = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['entradas-torneos'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-rivales'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-fixtures'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-eventos'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-devices'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-sales'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-sales-summary'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-jornada'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-ticket-template'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-escudo'] });
    queryClient.invalidateQueries({ queryKey: ['entradas-beneficios'] });
  };
};

export const useEntradasMpPos = () =>
  useQuery({
    queryKey: ['entradas-mp-pos'],
    queryFn: async () => {
      const response = await apiClient.get<EntradasMpPosStatus>('/entradas/mp-pos');
      return response.data;
    },
  });

export const useEntradaBeneficios = () =>
  useQuery({
    queryKey: ['entradas-beneficios'],
    queryFn: async () => {
      const response = await apiClient.get<EntradaBeneficio[]>('/entradas/beneficios');
      return response.data;
    },
  });

export const validarEntradaBeneficio = async (code: string) => {
  const response = await apiClient.get<EntradaBeneficioValidation>(
    `/entradas/beneficios/validar/${encodeURIComponent(code.trim())}`,
  );
  return response.data;
};

export const consumirEntradaBeneficio = async (code: string) => {
  const response = await apiClient.post(`/entradas/beneficios/validar/${encodeURIComponent(code.trim())}/consumir`, {});
  return response.data;
};

export interface EntradaAccesoVenta {
  id: string;
  status: string;
  cantidad: number;
  compradorNombre: string | null;
  compradorTelefono: string | null;
  compradorDni: string | null;
  mpPaymentId: string | null;
  paidAt: string | null;
}

export interface EntradaAccesoConsumo {
  at: string | null;
  canal: string;
  por: string | null;
}

export interface EntradaAccesoResult {
  code: string;
  codigo: string;
  titularNombre: string | null;
  titularDni: string | null;
  fixture: { id: string; torneo: string; rival: string; fecha: string } | null;
  evento: { id: string; titulo: string; fecha: string } | null;
  venta: EntradaAccesoVenta;
  consumido: boolean;
  consumo: EntradaAccesoConsumo | null;
  consumidoAt: string | null;
  disponible: boolean;
  motivoNoDisponible: string | null;
}

export interface EntradaAccesoBuscarItem {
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

export const validarEntradaAcceso = async (code: string) => {
  const response = await apiClient.get<EntradaAccesoResult>(
    `/entradas/acceso/validar/${encodeURIComponent(code.trim())}`,
  );
  return response.data;
};

export const consumirEntradaAcceso = async (code: string) => {
  const response = await apiClient.post(`/entradas/acceso/validar/${encodeURIComponent(code.trim())}/consumir`, {});
  return response.data;
};

export const buscarEntradaAcceso = async (q: string) => {
  const response = await apiClient.get<EntradaAccesoBuscarItem[]>(`/entradas/acceso/buscar?q=${encodeURIComponent(q)}`);
  return response.data;
};

export const useWebhookRetries = (status?: string, enabled = true) =>
  useQuery({
    queryKey: ['webhook-retries', status ?? 'all'],
    queryFn: async () => {
      const response = await apiClient.get<PaginatedWebhookRetries>('/webhooks/retries', {
        params: { ...(status ? { status } : {}), limit: 50 },
      });
      return response.data;
    },
    refetchInterval: 60 * 1000,
    enabled,
  });

export const useRetryWebhook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post(`/webhooks/retries/${id}/retry`, {});
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhook-retries'] });
    },
  });
};
