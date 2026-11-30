-- Modo prueba venta web: no genera preferencia MP, aprueba directo para probar el flujo
ALTER TABLE "EntradaEvento" ADD COLUMN "ventaWebDebug" BOOLEAN NOT NULL DEFAULT false;
