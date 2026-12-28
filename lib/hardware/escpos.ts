// Optional cash-drawer kick over Web Serial (desktop Chrome/Edge only, USB-serial printers).
// Most USB printers instead open the drawer through their driver setting "kick drawer before printing".
type SerialPortLike = { open(o: { baudRate: number }): Promise<void>; writable: WritableStream<Uint8Array>; close(): Promise<void> };
export const DRAWER_KICK = new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]);
export const serialSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator;
export async function openCashDrawer(baudRate = 9600) {
  const serial = (navigator as unknown as { serial: { getPorts(): Promise<SerialPortLike[]>; requestPort(): Promise<SerialPortLike> } }).serial;
  const port = (await serial.getPorts())[0] ?? (await serial.requestPort());
  await port.open({ baudRate });
  const w = port.writable.getWriter();
  try { await w.write(DRAWER_KICK); } finally { w.releaseLock(); await port.close(); }
}
