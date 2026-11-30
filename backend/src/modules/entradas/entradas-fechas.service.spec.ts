import { defaultWindowFor, parseFechaHoraLocal } from './entradas-admin.service';

describe('parseFechaHoraLocal (datetime-local como hora argentina)', () => {
  it('interpreta datetime-local sin zona como America/Argentina (-03:00)', () => {
    const d = parseFechaHoraLocal('2027-01-04T00:01');
    expect(d.toISOString()).toBe('2027-01-04T03:01:00.000Z');
  });

  it('deja pasar ISO con zona y Date tal cual', () => {
    expect(parseFechaHoraLocal('2027-01-04T00:01:00.000Z').toISOString()).toBe('2027-01-04T00:01:00.000Z');
    const dt = new Date('2027-01-04T03:01:00.000Z');
    expect(parseFechaHoraLocal(dt).getTime()).toBe(dt.getTime());
  });

  it('defaultWindowFor con fecha pura no se corre de día (UTC-3)', () => {
    const { fecha, ventanaDesde } = defaultWindowFor('2027-01-09');
    // mediodía local del 9 → fecha 09 y ventana 09 06:00
    expect(fecha.getDate()).toBe(9);
    expect(ventanaDesde.getDate()).toBe(9);
    expect(ventanaDesde.getHours()).toBe(6);
  });
});
