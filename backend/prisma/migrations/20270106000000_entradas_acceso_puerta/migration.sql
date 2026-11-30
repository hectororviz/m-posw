-- Fiesta fin de año: acceso puerta (QR hash único) + venta web (comprador + MP) + config evento
-- TicketUnit.accessCode: hash aleatorio corto de ingreso (QR). Nullable para backfill de unidades viejas.
ALTER TABLE "TicketUnit" ADD COLUMN "accessCode" TEXT;
ALTER TABLE "TicketUnit" ADD COLUMN "titularNombre" VARCHAR(120);
ALTER TABLE "TicketUnit" ADD COLUMN "titularDni" VARCHAR(20);
ALTER TABLE "TicketUnit" ADD COLUMN "usadoAt" TIMESTAMP(3);
ALTER TABLE "TicketUnit" ADD COLUMN "usadoPorUserId" UUID;

CREATE UNIQUE INDEX "TicketUnit_accessCode_key" ON "TicketUnit"("accessCode");
CREATE INDEX "TicketUnit_usadoAt_idx" ON "TicketUnit"("usadoAt");
CREATE INDEX "TicketUnit_titularDni_idx" ON "TicketUnit"("titularDni");

-- TicketSale: datos de comprador web + operación MP para búsqueda en lateral
ALTER TABLE "TicketSale" ADD COLUMN "mpPaymentId" TEXT;
ALTER TABLE "TicketSale" ADD COLUMN "mpMerchantOrderId" TEXT;
ALTER TABLE "TicketSale" ADD COLUMN "compradorNombre" VARCHAR(120);
ALTER TABLE "TicketSale" ADD COLUMN "compradorTelefono" VARCHAR(40);
ALTER TABLE "TicketSale" ADD COLUMN "compradorDni" VARCHAR(20);

CREATE INDEX "TicketSale_mpPaymentId_idx" ON "TicketSale"("mpPaymentId");
CREATE INDEX "TicketSale_compradorTelefono_idx" ON "TicketSale"("compradorTelefono");
CREATE INDEX "TicketSale_compradorDni_idx" ON "TicketSale"("compradorDni");

-- EntradaEvento: config fiesta / venta web
ALTER TABLE "EntradaEvento" ADD COLUMN "precioPuerta" DECIMAL(10,2);
ALTER TABLE "EntradaEvento" ADD COLUMN "corteAnticipadaAt" TIMESTAMP(3);
ALTER TABLE "EntradaEvento" ADD COLUMN "cupoMax" INTEGER;
ALTER TABLE "EntradaEvento" ADD COLUMN "descripcion" TEXT;
ALTER TABLE "EntradaEvento" ADD COLUMN "lugar" VARCHAR(120);
ALTER TABLE "EntradaEvento" ADD COLUMN "ventaWebActiva" BOOLEAN NOT NULL DEFAULT false;

-- Consumo único de acceso + log de validaciones
CREATE TABLE "EntradaAccesoConsumo" (
    "id" UUID NOT NULL,
    "ticketUnitId" UUID NOT NULL,
    "usadoPorUserId" UUID,
    "canal" TEXT NOT NULL DEFAULT 'PUERTA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntradaAccesoConsumo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EntradaAccesoConsumo_ticketUnitId_key" ON "EntradaAccesoConsumo"("ticketUnitId");
CREATE INDEX "EntradaAccesoConsumo_createdAt_idx" ON "EntradaAccesoConsumo"("createdAt");
ALTER TABLE "EntradaAccesoConsumo" ADD CONSTRAINT "EntradaAccesoConsumo_ticketUnitId_fkey" FOREIGN KEY ("ticketUnitId") REFERENCES "TicketUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EntradaAccesoValidacion" (
    "id" UUID NOT NULL,
    "ticketUnitId" UUID NOT NULL,
    "canal" TEXT NOT NULL DEFAULT 'PUERTA',
    "resultado" TEXT NOT NULL DEFAULT 'OK',
    "userId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntradaAccesoValidacion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EntradaAccesoValidacion_ticketUnitId_idx" ON "EntradaAccesoValidacion"("ticketUnitId");
CREATE INDEX "EntradaAccesoValidacion_createdAt_idx" ON "EntradaAccesoValidacion"("createdAt");
ALTER TABLE "EntradaAccesoValidacion" ADD CONSTRAINT "EntradaAccesoValidacion_ticketUnitId_fkey" FOREIGN KEY ("ticketUnitId") REFERENCES "TicketUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
