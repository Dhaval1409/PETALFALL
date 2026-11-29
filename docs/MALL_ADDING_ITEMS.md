# Adding New Items to Sakura Grand Mall (₹)

All item prices, discounts, GST, bills, and change in **Sakura Grand Mall** use **exact whole Indian Rupees (`₹`)** — never decimals or paise.

## Method 1: Add Permanently to the Default Server Catalog
Open `server/mall/mallCatalog.ts` and append a new `MallItem` entry to `DEFAULT_MALL_CATALOG`:

```ts
{
  id: 'groc_mango_juice',          // unique alphanumeric ID
  nameEn: 'Alphonso Mango Juice',  // English name shown on shelf & bill
  nameHi: 'आम का जूस (1L)',        // Hindi label
  department: 'grocery',           // 'grocery' | 'pharmacy' | 'stationery' | 'clothing' | 'toys' | 'electronics' | 'foodcourt'
  floor: 0,                        // 0 (Ground), 1 (First), 2 (Second)
  price: 95,                       // MUST be a whole integer in ₹ (1..100000)
  gstPercent: 5,                   // Whole integer GST % (0, 5, 12, or 18)
  unitLabel: '1 Litre Pack',
  emoji: '🥭',
  colorHex: '#f59e0b',
  stock: 80,
  shelfIndex: 6,
}
```

Restart the server (`npm run dev`). The item automatically spawns a 3D shelf, readable `₹` price tag, trolley listing, and becomes eligible for Cashier Job orders.

## Method 2: Add Live at Runtime via Admin API (`POST /api/mall/items`)
Signed-in Admins can dynamically add or update items without restarting the server:

```http
POST /api/mall/items
Authorization: Bearer <FIREBASE_ADMIN_ID_TOKEN>
Content-Type: application/json

{
  "id": "elec_speaker",
  "nameEn": "Mini Bluetooth Speaker",
  "nameHi": "ब्लूटूथ स्पीकर",
  "department": "electronics",
  "price": 1299,
  "gstPercent": 18,
  "unitLabel": "10W Portable",
  "emoji": "🔊",
  "colorHex": "#4f46e5",
  "stock": 40
}
```

The server validates the whole-rupee integer price, persists the new item to `data/mall-data.json`, and serves it immediately from `GET /api/mall/catalog`.
