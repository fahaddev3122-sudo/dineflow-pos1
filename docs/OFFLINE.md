# Offline mode and hardware

## Before going offline
On each till: sign in, pick the branch and open the **POS** once while online. That saves the app, menu, prices and the device code. Use **Install app** in the browser menu to add it to the home screen.

## Works offline
New sales, discounts, tax, cash and recorded card/bank/digital payments, receipts, hold/resume (this device only), sending dine-in orders and collecting payment later, scanning.

## Needs internet
First sign-in and device setup, dashboard and reports, menu, inventory, staff, customers (adding), expenses and cash register, voiding orders, table transfer, Super Admin, and the kitchen screen. An offline till cannot send tickets to the kitchen screen; print the bill or tell the kitchen.

## How sync works
Each sale gets a UUID and is written to IndexedDB **before** anything is sent. The server function is idempotent on that UUID, so resending cannot create a second order or payment. Network errors retry with increasing delay, in order. Sales the server refuses are kept as **needs review** with the reason, and can be retried or exported. Sync runs while the app is open (it does not run in a closed browser).

## Several devices: conflict rules
| Situation | Result |
|---|---|
| Two tills sell while offline | Both sales are kept. Receipt numbers include the device code, so they never clash |
| Stock runs out meanwhile | Stock goes negative and a `negative_stock` warning is logged |
| Price changed or product deleted after the sale | Sale kept at the price actually charged, conflict logged |
| Same unpaid order paid on two tills | First one wins. The second is refused and kept for review: check the cash |
| Subscription expired while offline | Sales made before expiry are accepted for 7 days after it |
| Device deactivated or staff permission removed | Sale is refused and kept on the device for review |

**Do not clear browser data or uninstall while Sync status shows unsynced sales.** They exist only on that device. Browser storage is not encrypted, so protect shared devices.

## Hardware
- **Printers:** browser printing to any installed 58 mm or 80 mm printer (choose the width in Settings). The browser shows its print dialog; for one-tap printing use Chrome kiosk printing (`--kiosk-printing`). There is no direct Bluetooth or network ESC/POS driver.
- **Barcode scanners:** USB or Bluetooth scanners that act as a keyboard and send Enter.
- **Cash drawer:** normally opened by the printer driver ("open drawer before printing"). An optional button uses Web Serial (desktop Chrome/Edge, serial printers only).
- **Devices:** responsive layout for desktop, tablet, touch screen and phone.
