export type Role = 'ADMIN' | 'USER';

export type ProductType = 'SIMPLE' | 'RAW_MATERIAL' | 'COMPOSITE';

export type ModuleKey =
  | 'POS'
  | 'VENTAS'
  | 'SOCIOS'
  | 'TESORERIA'
  | 'ACREEDORES'
  | 'PRODUCTOS'
  | 'INTERNET'
  | 'PLAYERS'
  | 'REPORTES'
  | 'CONFIGURACION'
  | 'PATRIMONIO'
  | 'NOTIFICACIONES'
  | 'ENTRADAS';

export type ModuleAccess = 'HIDDEN' | 'READ' | 'FULL';

export interface ModulePermission {
  module: ModuleKey;
  access: ModuleAccess;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
  permissions: ModulePermission[];
  homeModule: string | null;
  homeSmartphoneModule: string | null;
}

export interface User {
  id: string;
  username: string;
  email?: string | null;
  role: Role;
  active?: boolean;
  homeModule?: string | null;
  homeSmartphoneModule?: string | null;
  externalPosId?: string | null;
  externalStoreId?: string | null;
  permissions?: ModulePermission[];
}

export interface Category {
  id: string;
  name: string;
  iconName: string;
  colorHex: string;
  imagePath?: string | null;
  imageUpdatedAt?: string | null;
  active: boolean;
  ticket: boolean;
}

export interface RecipeIngredient {
  id: string;
  compositeId: string;
  rawMaterialId: string;
  quantity: number;
  rawMaterial: {
    id: string;
    name: string;
    stock: number;
  };
}

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  type: ProductType;
  iconName?: string | null;
  colorHex?: string | null;
  imagePath?: string | null;
  imageUpdatedAt?: string | null;
  active: boolean;
  categoryId: string;
  category?: Category;
  recipeIngredients?: RecipeIngredient[];
}

export interface StockProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  categoryId: string;
  type: ProductType;
}

export interface StockCategory {
  id: string;
  name: string;
  colorHex: string;
  products: StockProduct[];
}

export interface SaleItemInput {
  productId: string;
  quantity: number;
}

export type PaymentMethod = 'CASH' | 'MP_QR' | 'TRANSFER' | 'FIADO';
export type SaleStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
export type PaymentStatus =
  | 'PENDING'
  | 'IN_PROCESS'
  | 'WAITING_PAYMENT'
  | 'NONE'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'CHARGEBACK';

export interface SaleItem {
  id: string;
  orderNumber: number;
  productId: string;
  quantity: number;
  subtotal: number;
  product: Product;
}

export interface SaleUser {
  id: string;
  username: string;
  email?: string | null;
}

export interface Sale {
  id: string;
  orderNumber: number;
  total: number;
  status: SaleStatus;
  paymentStatus?: PaymentStatus | null;
  paymentMethod?: PaymentMethod;
  cashReceived?: number | null;
  changeAmount?: number | null;
  mpPaymentId?: string | null;
  refundedAt?: string | null;
  createdAt: string;
  paidAt?: string | null;
  ticketPrintedAt?: string | null;
  items: SaleItem[];
  user?: SaleUser;
  vouchers?: SaleVoucher[];
}


export interface ManualMovement {
  id: string;
  createdAt: string;
  type: 'ENTRADA' | 'SALIDA';
  amount: number;
  reason: string;
  description?: string | null;
  userId: string;
}

export interface Setting {
  storeName?: string | null;
  clubName?: string | null;
  enableTicketPrinting?: boolean | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  okAnimationUrl?: string | null;
  errorAnimationUrl?: string | null;
  accentColor?: string | null;
  carnetBgUrl?: string | null;
  enableCashPayment?: boolean | null;
  enableQrPayment?: boolean | null;
  enableTransferPayment?: boolean | null;
  enableFiadoPayment?: boolean | null;
  enableSociosModule?: boolean | null;
  enableTreasuryModule?: boolean | null;
  enableAcreedoresModule?: boolean | null;
  interesAcreedoresHabilitado?: boolean | null;
  tasaInteresMensualAcreedores?: number | null;
  interesFechaAmnistia?: string | null;
  enableInternetModule?: boolean | null;
  enablePlayersModule?: boolean | null;
  enablePatrimonioModule?: boolean | null;
  enableNotificationsModule?: boolean | null;
  enableEntradasModule?: boolean | null;
  whatsappUseApi?: boolean | null;
  whatsappWebMessage?: string | null;
  whatsappPhoneNumberId?: string | null;
  whatsappBusinessAccountId?: string | null;
  whatsappTemplateName?: string | null;
  hasAccessToken?: boolean | null;
  hasAppSecret?: boolean | null;
  hasWebhookVerifyToken?: boolean | null;
  clubAlias?: string | null;
  whatsappVariableOrder?: Record<string, number> | null;
  movementInReasons?: string[];
  movementOutReasons?: string[];
  mpLinked?: boolean | null;
  mpTokenExpiresAt?: string | null;
  mpPosId?: string | null;
  mpQrData?: string | null;
}

export interface MpOauthStatus {
  linked: boolean;
  expiresAt: string | null;
  mpPosId: string | null;
  mpQrData: string | null;
}

export interface ApiErrorResponse {
  message?: string | string[];
}

// Transfer payment types
export interface PollTransferRequest {
  monto_esperado: number;
}

export interface PollTransferResponse {
  hay_pago: boolean;
  monto?: number;
  pagador?: string;
  tipo?: string;
  fecha?: string;
  payment_id?: string;
}

export interface ConfirmTransferRequest {
  payment_id: string;
  monto_recibido: number;
  monto_esperado: number;
  items: { productId: string; quantity: number }[];
}

export interface ConfirmTransferResponse {
  success: boolean;
  saleId?: string;
  orderNumber?: number;
  message?: string;
}

export type TransferStatus = 'WAITING' | 'EXACT' | 'MORE' | 'LESS' | 'TIMEOUT' | 'CONFIRMED' | 'ERROR';

export interface CashClose {
  id: string;
  from: string;
  to: string;
  closedAt: string;
  note?: string | null;
  closedByUserId: string;
  closedBy?: {
    id: string;
    username: string;
    role: string;
  };
  salesCashTotal: number;
  salesQrTotal: number;
  salesTransferTotal: number;
  salesTotal: number;
  salesCount: number;
  movementsOutTotal: number;
  movementsInTotal: number;
  movementsNet: number;
  netCashDelta: number;
  movementsCount: number;
}


export interface MoneyAccount {
  id: string;
  name: string;
  kind: 'EFECTIVO' | 'MERCADOPAGO' | 'BANCO' | 'OTRO';
  initialBalance: number;
  active: boolean;
  position: number;
}

export interface MoneyCategory {
  id: string;
  name: string;
  kind: 'INGRESO' | 'EGRESO' | 'AMBOS';
  grupo?: 'OPERATIVO' | 'FINANCIERO';
  active: boolean;
  position: number;
}

export interface Responsable {
  id: string;
  nombre: string;
  active: boolean;
}

export interface FinanzasSummary {
  accounts: { id: string; name: string; kind: string; balance: number }[];
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
  netResult: number;
  operativoIncome?: number;
  operativoExpense?: number;
  operativoNet?: number;
  byCategory: { id: string; name: string; income: number; expense: number; net: number }[];
  dailySales: { date: string; method: string; accountId: string | null; total: number; count: number }[];
}

export interface FinanzasMonthly {
  month: string;
  income: number;
  expense: number;
  net: number;
}

export interface FinanzasMovement {
  id: string;
  date: string;
  kind: 'INGRESO' | 'EGRESO';
  concepto?: string;
  description: string;
  observaciones?: string | null;
  responsableId?: string | null;
  responsableNombre?: string | null;
  transferGroupId?: string | null;
  categoryId: string;
  categoryName: string;
  categoryGrupo?: string;
  accountId: string;
  accountName: string;
  amountIn: number;
  amountOut: number;
  source: 'MANUAL' | 'COBRO_FIADO' | 'CUOTA_SOCIO' | 'AJUSTE' | 'VENTA' | 'VENTA_GRUPO' | 'VENTA_DIARIA' | 'TRASPASO' | 'MP_SYNC';
  sourceId?: string | null;
  salesCount: number;
  voided: boolean;
}

export type MpAuditEstado = 'PENDIENTE' | 'SUGERIDO' | 'CONCILIADO' | 'IGNORADO';
export type MpMovementTipo = 'COBRO_QR' | 'TRANSFERENCIA' | 'RETIRO' | 'GASTO' | 'FEE' | 'REFUND' | 'CHARGEBACK' | 'OTRO';

export interface MpAuditoriaItem {
  id: string;
  mpPaymentId: string;
  tipo: MpMovementTipo;
  estado: MpAuditEstado;
  montoBruto: number;
  fee: number;
  montoNeto: number;
  pagador?: string | null;
  email?: string | null;
  externalRef?: string | null;
  fechaMp: string;
  nota?: string | null;
  conciliadoAt?: string | null;
  vinculos: { saleId?: string | null; moneyMovementId?: string | null; montoAsignado: number; gasto?: { descripcion: string; categoria: string } | null }[];
}

export interface MpAuditoriaResponse {
  data: MpAuditoriaItem[];
  total: number;
  page: number;
  limit: number;
  resumen: { estado: MpAuditEstado; count: number; total: number }[];
}

export interface MpAuditoriaStatus {
  job?: { id: string; status: string; detail?: string | null; updatedAt: string } | null;
  since?: string | null;
  cursor?: string | null;
  pendientes: number;
  balance?: number | null;
  balanceAt?: string | null;
  disponible?: number | null;
  disponibleAt?: string | null;
  lastOutflowSyncAt?: string | null;
  running: boolean;
}

export interface FinanzasMovementsResponse {
  data: FinanzasMovement[];
  total: number;
  page: number;
  limit: number;
}

export interface FinanzasRubroDetail {
  category: { id: string; name: string; kind: string };
  totals: { income: number; expense: number; net: number; count: number };
  movements: FinanzasMovementsResponse;
}


export type EstadoDeuda = 'OK' | 'ADVERTENCIA' | 'LIMITE';

export interface Acreedor {
  id: number;
  nombre: string;
  telefono?: string | null;
  notas?: string | null;
  activo: boolean;
  createdAt: string;
  alertaDeuda?: boolean;
  diasSinPagar?: number | null;
  saldo?: number;
  saldoFavor?: number;
  capitalPendiente?: number;
  totalIntereses?: number;
  limiteDeuda?: number | null;
  advertenciaDeuda?: number | null;
  estadoDeuda?: EstadoDeuda;
}

export interface FiadoVentaItem {
  id: number;
  monto: number;
  createdAt: string;
  ventaId: string;
  saldoRestante?: number;
}

export interface PagoAcreedorItem {
  id: number;
  monto: number;
  medioPago: string;
  fecha: string;
  notas?: string | null;
  createdAt?: string;
}

export interface AjusteAcreedorItem {
  id: number;
  monto: number;
  fecha: string;
  descripcion: string | null;
  saldoRestante?: number;
  esAjuste: true;
  esInteres?: boolean;
  periodo?: string | null;
  createdAt?: string;
}

export interface AcreedorDeuda {
  fiadoVentas: FiadoVentaItem[];
  ajustes: AjusteAcreedorItem[];
  pagos: PagoAcreedorItem[];
  totalFiado: number;
  totalPagado: number;
  saldoPendiente: number;
  saldoFavor: number;
  capitalPendiente?: number;
  totalIntereses?: number;
  deudaMasAntigua: string | null;
  diasSinPagar: number | null;
  alertaDeuda: boolean;
  limiteDeuda?: number | null;
  advertenciaDeuda?: number | null;
  estadoDeuda?: EstadoDeuda;
}

export interface AcreedoresResumen {
  deudaTotal: number;
  creditoTotal: number;
  acreedoresConDeuda: number;
  acreedoresConCredito: number;
}

export interface SocioTipo {
  id: number;
  nombre: string;
  montoMensual: number;
  comentario?: string | null;
  activo: boolean;
  createdAt: string;
}

export interface Socio {
  id: number;
  nroSocio: number;
  dni: string;
  apellido: string;
  nombre: string;
  fechaNacimiento?: string | null;
  telefono?: string | null;
  direccion?: string | null;
  socioTipoId: number;
  socioTipo?: SocioTipo;
  fechaAlta: string;
  estado: 'ACTIVO' | 'INACTIVO' | 'SUSPENDIDO';
  deudaTotal?: number;
  createdAt?: string;
}

export interface SocioCuotaItem {
  id: number;
  socioId: number;
  mes: number;
  anio: number;
  montoOriginal: number;
  montoPagado: number;
  estado: 'PENDIENTE' | 'PARCIAL' | 'PAGADO';
  pagos: SocioPagoItem[];
  createdAt: string;
}

export interface SocioPagoItem {
  id: number;
  socioCuotaId: number;
  monto: number;
  fecha: string;
  observacion?: string | null;
}

export interface SocioMatrizFilas {
  socioId: number;
  nroSocio: number;
  apellido: string;
  nombre: string;
  tipo: string;
  estadoSocio: string;
  meses: Record<number, {
    estado: string;
    pendiente?: number;
    cuotaId?: number;
  }>;
  deudaAnual: number;
}

export interface SocioMatriz {
  anio: number;
  filas: SocioMatrizFilas[];
  totalesPorMes: Record<number, number>;
}

export interface SociosTesoreriaResumen {
  deudaTotal: number;
  sociosActivos: number;
  sociosConDeuda: number;
}

export interface StatsSummary {
  totalSales: number;
  salesCount: number;
  avgTicket: number;
  totalProducts: number;
  topProduct: string;
  byProduct: { name: string; quantity: number }[];
  byPaymentMethod: { method: string; total: number }[];
  byDay: { date: string; total: number }[];
}

export interface InternetPlan {
  id: string;
  name: string;
  duration: number;
  idleTimeout: number;
  downloadBandwidth: string;
  uploadBandwidth: string;
  price: number;
  active: boolean;
  position: number;
  productId?: string | null;
  product?: Product | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaleVoucher {
  id: string;
  saleId: string;
  planId: string;
  pin: string;
  active: boolean;
  plan?: InternetPlan | null;
  createdAt: string;
}

export type ComputedVoucherStatus = 'anulado' | 'sin_uso' | 'activo' | 'vencido';

export interface VoucherListItem {
  id: string;
  pin: string;
  saleOrderNumber: number;
  planName: string;
  planDuration: number;
  active: boolean;
  createdAt: string;
  saleCreatedAt: string;
  salePaidAt: string | null;
  firstUseAt: string | null;
  expiresAt: string | null;
  remainingSeconds: number | null;
  radiusActive: boolean | null;
  macAddress: string | null;
  computedStatus: ComputedVoucherStatus | null;
}

export interface VoucherDetail {
  pin: string;
  plan_id: string;
  plan_name: string;
  active: boolean;
  mac_address: string | null;
  created_at: string;
  first_use_at: string | null;
  expires_at: string | null;
  remaining_seconds: number | null;
  sale_id: string | null;
}

export interface VoucherStats {
  active_vouchers: number;
  generated_today: number;
  total_vouchers: number;
  revenue_today: number;
}

export interface InternetHealth {
  online: boolean;
  latencyMs: number | null;
}

export interface StaffVoucher {
  id: string;
  pin: string;
  label: string;
  notes: string | null;
  duration: number;
  active: boolean;
  createdAt: string;
  createdBy: string;
  deactivatedAt: string | null;
  deactivatedBy: string | null;
  firstUseAt: string | null;
  expiresAt: string | null;
  remainingSeconds: number | null;
  radiusActive: boolean | null;
  macAddress: string | null;
  computedStatus: ComputedVoucherStatus | null;
}

// ─── Players / Jugadores ─────────────────────────────────

export type Sex = 'M' | 'F';
export type AllowedSex = 'M' | 'F' | 'X';
export type PlayerCategoryType = 'AGE' | 'BIRTH_YEAR';

export interface Player {
  id: number;
  firstName: string;
  lastName: string;
  dni?: string | null;
  birthDate: string;
  sex: Sex;
  tournamentCount?: number;
  createdAt?: string;
  updatedAt?: string;
  tournaments?: PlayerTournamentBrief[];
}

export interface PlayerTournamentBrief {
  id: number;
  name: string;
  year: number;
  playerCategoryId?: number;
  fichadoAt?: string;
}

export interface PaginatedPlayers {
  data: Player[];
  total: number;
  page: number;
  limit: number;
}

export interface PlayerCategory {
  id: number;
  name: string;
  restrictionType: PlayerCategoryType;
  ageMin?: number | null;
  ageMax?: number | null;
  ageCutoffMonth?: number | null;
  ageCutoffDay?: number | null;
  birthYear?: number | null;
  active?: boolean;
  tournaments?: { id: number; name: string }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Tournament {
  id: number;
  name: string;
  year: number;
  allowedSex: AllowedSex;
  birthYearMin?: number | null;
  birthYearMax?: number | null;
  minPlayers?: number | null;
  maxPlayers?: number | null;
  categories?: PlayerCategory[];
  playerCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedTournaments {
  data: Tournament[];
  total: number;
  page: number;
  limit: number;
}

export interface EligiblePlayer {
  id: number;
  firstName: string;
  lastName: string;
  dni: string;
  birthDate: string;
  sex: Sex;
  assignedCategoryId: number | null;
  alreadyFichado: boolean;
  fichadoEnOtroTorneoMismoAnio: boolean;
  otroTorneoNombre: string | null;
}

export interface FichadoPlayer {
  id: number;
  firstName: string;
  lastName: string;
  dni: string;
  birthDate: string;
  sex: Sex;
  playerCategoryId: number;
  fichadoAt: string;
}

export interface PlayersDashboard {
  totalPlayers: number;
  totalTournaments: number;
  totalCategories: number;
  totalCoaches: number;
  playersInTournaments: number;
  totalWithoutTournament: number;
  playersByCategory: {
    tournamentId: number;
    tournamentName: string;
    tournamentMinPlayers: number | null;
    tournamentMaxPlayers: number | null;
    categoryName: string;
    count: number;
  }[];
  upcomingBirthdays: {
    id: number;
    firstName: string;
    lastName: string;
    birthDate: string;
    age: number;
    daysUntil: number;
    categoryName: string | null;
    type: 'player' | 'coach';
  }[];
}

// ─── Coaches / DT's ──────────────────────────────────────

export interface Coach {
  id: number;
  firstName: string;
  lastName: string;
  dni?: string | null;
  birthDate?: string | null;
  phone?: string | null;
  email?: string | null;
  tournamentCount?: number;
  tournaments?: CoachTournamentBrief[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CoachTournamentBrief {
  id: number;
  name: string;
  year: number;
  categoryId: number;
  categoryName: string;
  fichadoAt?: string;
}

export interface PaginatedCoaches {
  data: Coach[];
  total: number;
  page: number;
  limit: number;
}

export interface TournamentCoachCategory {
  categoryId: number;
  categoryName: string;
  coach: {
    id: number;
    firstName: string;
    lastName: string;
    dni?: string | null;
    fichadoAt: string;
  } | null;
}

// ─── Patrimonio / Bienes ─────────────────────────────────

export type AssetEventType = 'ALTA' | 'MODIFICACION' | 'CAMBIO_ESTADO' | 'BAJA';

export interface AssetCategory {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { assets: number };
}

export interface AssetStatus {
  id: number;
  name: string;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { assets: number };
}

export interface Asset {
  id: number;
  name: string;
  description?: string | null;
  categoryId: number;
  category?: AssetCategory;
  statusId: number;
  status?: AssetStatus;
  location?: string | null;
  acquisitionDate?: string | null;
  acquisitionValue?: number | null;
  notes?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssetEvent {
  id: number;
  assetId: number;
  eventType: AssetEventType;
  statusId?: number | null;
  status?: AssetStatus | null;
  description?: string | null;
  eventDate: string;
  userId: string;
  createdAt: string;
}

export interface PaginatedAssets {
  data: Asset[];
  total: number;
  page: number;
  limit: number;
}

// ─── Notificaciones (WhatsApp Cloud API) ─────────────────

export interface NotificacionesConfig {
  enabled: boolean;
  provider: string;
  isConfigured: boolean;
  whatsappUseApi?: boolean;
  whatsappWebMessage?: string | null;
  phoneNumberId: string | null;
  businessAccountId: string | null;
  template: string;
  templateName?: string | null;
  hasPhoneNumberId: boolean;
  hasAccessToken: boolean;
  hasBusinessAccountId: boolean;
  hasWebhookVerifyToken: boolean;
}

export interface NotificacionesJob {
  id: number;
  recipientName: string;
  phoneNumber: string;
  channel: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  templateName: string | null;
  templateParams: Record<string, string> | null;
  error: string | null;
  externalMessageId: string | null;
  acreedorId: number | null;
  acreedor?: { id: number; nombre: string } | null;
  batchId: string | null;
  createdAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface NotificacionesHistoryResponse {
  jobs: NotificacionesJob[];
  total: number;
  page: number;
  limit: number;
}

export interface NotificacionesQueueResponse {
  jobs: NotificacionesJob[];
  total: number;
  page: number;
  limit: number;
  counts: Record<string, number>;
  isRunning: boolean;
  isPaused: boolean;
  activeBatchId: string | null;
}

export interface NotifBatchStatus {
  batchId: string;
  total: number;
  sent: number;
  failed: number;
  queued: number;
  cancelled: number;
  isRunning: boolean;
  jobs: Array<{
    id: number;
    creditorId: number | null;
    status: string;
    attempts: number;
    error: string | null;
    createdAt: string | null;
    startedAt: string | null;
    completedAt: string | null;
  }>;
}

export interface NotificarDeudaBatchRequest {
  acreedorIds: number[];
}

export interface NotificarDeudaBatchDetail {
  acreedorId: number;
  nombre: string;
  telefono: string | null;
  enviable: boolean;
  omitido: boolean;
  motivo: string;
  jobId: number | null;
  status: string;
}

export interface NotificarDeudaBatchResponse {
  batchId: string;
  total: number;
  enviables: number;
  sinTelefono: number;
  sinDeuda: number;
  omitidos: number;
  tiempoEstimado: string;
  details: NotificarDeudaBatchDetail[];
}

export interface NotifJobUpdatedEvent {
  batchId: string;
  acreedorId: number;
  status: string;
  completedAt?: string | null;
  error?: string | null;
}

export interface WhatsAppConversation {
  id: number;
  phoneNumber: string;
  acreedor?: { id: number; nombre: string } | null;
  lastMessageAt: string | null;
  lastIncomingAt: string | null;
  lastReadAt: string | null;
  windowOpen: boolean;
  unreadCount: number;
  lastMessage: WhatsAppMessage | null;
  createdAt: string;
}

export interface WhatsAppMessage {
  id: number;
  conversationId: number;
  direction: string;
  content: string;
  externalMessageId: string | null;
  status: string | null;
  mediaType?: string | null;
  mediaId?: string | null;
  mediaMimeType?: string | null;
  caption?: string | null;
  createdAt: string;
}

export interface ConversationsResponse {
  conversations: WhatsAppConversation[];
  total: number;
  page: number;
  limit: number;
}

export interface ConversationMessagesResponse {
  conversationId: number;
  acreedorId: number | null;
  acreedor: { id: number; nombre: string } | null;
  phoneNumber: string;
  windowOpen: boolean;
  messages: WhatsAppMessage[];
  total: number;
  page: number;
  limit: number;
}

export interface UnreadCountResponse {
  total: number;
}

export interface WhatsAppPhoneInfo {
  displayName: string;
  verifiedName: string;
  phoneNumber: string;
  qualityRating: string;
}

export interface WhatsAppTemplateInfo {
  name: string;
  language: string;
  status: string;
  category: string;
  headerText?: string;
  bodyText?: string;
}

export interface NotificationStatusMap {
  [acreedorId: number]: {
    status: string;
    completedAt: string | null;
    createdAt: string | null;
    error: string | null;
    attempts: number;
  } | null;
}

export type EntradaSector = 'LOCAL' | 'VISITANTE';
export type EntradaSectorVenta = EntradaSector | 'GENERAL';
export type EntradaTipo = 'PARTIDO' | 'EVENTO';
export type EntradaPayMethod = 'CASH' | 'MP_QR';
export type EntradaSaleStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';

export interface EntradaTorneo {
  id: string;
  nombre: string;
  precio: string;
  activo: boolean;
}

export interface EntradaRival {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface EntradaFixture {
  id: string;
  fecha: string;
  torneoId: string;
  torneo: EntradaTorneo;
  rivalId: string;
  rival: EntradaRival;
  ventanaDesde: string;
  ventanaHasta: string;
  activo: boolean;
}

export interface EntradaEvento {
  id: string;
  titulo: string;
  fecha: string;
  precio: string;
  precioPuerta?: string | null;
  corteAnticipadaAt?: string | null;
  cupoMax?: number | null;
  descripcion?: string | null;
  lugar?: string | null;
  ventaWebActiva?: boolean;
  ventaWebDebug?: boolean;
  ventanaDesde: string;
  ventanaHasta: string;
  activo: boolean;
}

export type PosDeviceTipo = 'ENTRADAS' | 'POS';

export interface PosDevice {
  id: string;
  nombre: string;
  tipo: PosDeviceTipo;
  activo: boolean;
  revokedAt: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  mpStoreId: string | null;
  mpPosId: string | null;
  mpStoreName: string | null;
  mpPosName: string | null;
}

export interface PosDeviceCreated extends PosDevice {
  token: string;
  pairing: { baseUrl: string; token: string };
}

export interface MpStoreUsage {
  storeId: string | null;
  posId: string | null;
  usedBy: string;
}

export interface MpStoresResponse {
  stores: MpDetectedStore[];
  used: MpStoreUsage[];
}

export interface TicketUnit {
  id: string;
  codigo: string;
  nro: number;
  accessCode?: string | null;
  titularNombre?: string | null;
  titularDni?: string | null;
  usadoAt?: string | null;
  sector: EntradaSectorVenta | null;
  beneficioId?: string | null;
  benefitCode?: string | null;
  beneficioPorcentaje?: string | null;
  beneficio?: { id: string; nombre: string; usoUnico: boolean } | null;
}

export type EntradaBeneficioSector = 'LOCAL' | 'VISITANTE' | 'AMBAS';

export interface EntradaBeneficio {
  id: string;
  nombre: string;
  descripcion: string | null;
  sector: EntradaBeneficioSector;
  categoriaProdId: string | null;
  productoId: string | null;
  internetPlanId: string | null;
  porcentaje: string | number;
  descuentoMaximo: string | number | null;
  usoUnico: boolean;
  activo: boolean;
  categoria?: { id: string; name: string } | null;
  producto?: { id: string; name: string } | null;
  internetPlan?: { id: string; name: string } | null;
  createdAt: string;
}

export interface TicketSaleBeneficio {
  codigo: string;
  benefitCode: string | null;
  qr: string | null;
  beneficioId: string | null;
  beneficioNombre: string | null;
  porcentaje: string | null;
  usoUnico: boolean | null;
}

export interface EntradaBeneficioValidation {
  code: string;
  codigo: string;
  sector: EntradaSectorVenta | null;
  fixture: { id: string; torneo: string; rival: string; fecha: string } | null;
  evento: { id: string; titulo: string; fecha: string } | null;
  venta: { id: string; status: EntradaSaleStatus };
  beneficio: {
    id: string;
    nombre: string;
    descripcion: string | null;
    porcentaje: string;
    descuentoMaximo: string | null;
    usoUnico: boolean;
    destino: {
      categoria: { id: string; name: string } | null;
      producto: { id: string; name: string } | null;
      internetPlan: { id: string; name: string } | null;
    };
  };
  consumido: boolean;
  consumidoAt: string | null;
  disponible: boolean;
  motivoNoDisponible: string | null;
}

export interface TicketSale {
  id: string;
  fixtureId: string | null;
  fixture: EntradaFixture | null;
  eventoId: string | null;
  evento: EntradaEvento | null;
  sector: EntradaSectorVenta | null;
  cantidad: number;
  precioUnit: string;
  descuento: string;
  total: string;
  paymentMethod: EntradaPayMethod;
  status: EntradaSaleStatus;
  device: { id: string; nombre: string };
  units: TicketUnit[];
  beneficios?: TicketSaleBeneficio[];
  paidAt: string | null;
  createdAt: string;
}

export interface EntradasSalesSummary {
  local?: number;
  visitante?: number;
  totalEntradas: number;
  recaudado: string;
}

export interface JornadaMetodo {
  metodo: string;
  cant: number;
  monto: number;
  pct: number;
}

export interface JornadaSector {
  sector: string;
  cant: number;
  monto: number;
  pct: number;
}

export interface JornadaProducto {
  nombre: string;
  cant: number;
  monto: number;
}

export interface JornadaHora {
  hora: string;
  entradas: number;
  bufet: number;
}

export interface JornadaResumen {
  jornada: {
    tipo: 'PARTIDO' | 'EVENTO';
    titulo: string;
    fecha: string;
    ventanaDesde: string;
    ventanaHasta: string;
  };
  entradas: {
    totalCant: number;
    totalMonto: number;
    porSector: JornadaSector[];
    porMetodo: JornadaMetodo[];
  };
  bufet: {
    totalCant: number;
    totalMonto: number;
    ticketPromedio: number;
    porMetodo: JornadaMetodo[];
    topProductos: JornadaProducto[];
  };
  horasPico: JornadaHora[];
  beneficios: { otorgados: number; canjeados: number };
  noAprobadas: Array<{ status: string; cant: number }>;
  totalGeneral: number;
}

export interface EntradaTicketTemplate {
  id: string;
  version: number;
  widthCols: number;
  layout: { version?: number; widthCols?: number; elements: Array<Record<string, unknown>> };
  updatedAt: string;
}

export interface EntradaTicketAssetInfo {
  version: number;
  widthPx: number;
  hasImage: boolean;
  updatedAt: string;
}

export interface EntradasMpPosStatus {
  linked: boolean;
  storeName: string | null;
  posName: string | null;
  hasQr: boolean;
}

export interface MpDetectedPos {
  id: string;
  name: string;
  qrUrl: string;
}

export interface MpDetectedStore {
  id: string;
  name: string;
  address: string;
  pos: MpDetectedPos[];
}

export interface WebhookRetry {
  id: string;
  provider: string;
  topic: string;
  resourceId: string;
  requestId?: string | null;
  attempts: number;
  nextRetryAt: string;
  lastError?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedWebhookRetries {
  data: WebhookRetry[];
  total: number;
  page: number;
  limit: number;
}
