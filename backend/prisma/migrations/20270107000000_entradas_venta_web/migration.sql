-- Venta web fiesta: titulares por entrada (nombre+dni) en la venta, se copian a units al aprobar
ALTER TABLE "TicketSale" ADD COLUMN "titulares" JSONB;
