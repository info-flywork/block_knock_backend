# Block Knock API

Adres: https://blockknock.fly-work.com · PM2 portu: 3100

## Modüller

- **catalog** — Oyunun sabit içeriği: dünyalar, bölüm yerleşimleri, mağaza öğeleri (top / gülle görünümleri), coin paketleri. Tohum migration'da (uygulamanın kendi içeriği — mock'tan birebir). Diğer modüller katalog okumalarını bu servisten (önbellekli) alır.
- **player** — Oyuncu kaydı (cihaz kullanıcısı başına bir), cüzdan (sunucuda yetkili coin + para defteri), sahip olunan / kuşanılan öğeler, açılan dünyalar, görülen blok türleri, eğitim bayrağı. Coin değiştiren her işlem bu servisin kilitli yardımcılarından geçer.
- **progress** — Bölüm ilerlemesi (kullanıcı başına yıldız / en iyi yüzde), deneme sonuçlarının hile korumalı işlenmesi (kırpma + ham değer saklama + sunucuda ödül hesabı), dünya açma ve dünya hediyesi.
- **coin_shop** — Coin paketi satın alma ve geri yükleme. Paketler RevenueCat tüketilebilir ürünleri; coin yalnızca doğrulanmış mağaza işlemi için verilir (şablonun billing.grantConsumable / syncFromRevenueCat — purchases.store_transaction_id UNIQUE). Tablo yok (şablonun purchases tablosu).

## Gerekli ek değişkenler

- `JWT_SECRET` — **ortak ayarlarda yok** (özellik 503 döner) (auth (şablon, cihaz girişi))
- `REVENUECAT_SECRET_KEY` — **ortak ayarlarda yok** (özellik 503 döner) (coin_shop)
- `REVENUECAT_WEBHOOK_AUTH` — **ortak ayarlarda yok** (özellik 503 döner) (billing (şablon webhook))

## İstemcide (backend yok)

- Ayarlar (ses, müzik, titreşim, nişangâh konumu, dil) → SharedPreferences (SettingsRepository); sunucuya gitmez
- Sekme / hediye rozetleri (homeBadges, markStoreSeen, markGiftSeen) → yerel UI bilgisi
- Oyun fiziği ve deneme sonucu hesabı (GameEngine, calculateResult) istemcide; sunucu yalnızca doğrular / kırpar / kaydeder
- Bildirim: push yok (spec push=local, cihaz girişi); yerel hatırlatıcı da tasarımda yok
- Oyuncu kaydı cihazda birincil (EntityStore 'me'); GET /player yalnızca ilk açılışta — sunucu yanıtı yerel ilerlemeyi ezmez

## Uçlar

| Yöntem | Yol | Giriş | Açıklama |
|---|---|---|---|
| GET | `/health` | — | Uygulama ve veritabanı ayakta mı (izleme / PM2 kontrolü) |
| POST | `/auth/sync` | — | Firebase girişinden sonra çağrılır: kullanıcıyı oluşturur / günceller (silme bekleme süresindeyse geri getirir) |
| GET | `/account` | 🔒 | Giriş yapmış kullanıcı |
| PATCH | `/account` | 🔒 | Kullanıcı bilgilerini güncelle |
| DELETE | `/account` | 🔒 | Hesabı sil (geri alınamaz; bekleme süresi ayarlıysa o süre içinde tekrar girişle iptal edilir) |
| POST | `/auth/device` | — | Cihaz kimliğiyle anonim giriş (yoksa hesap açılır; aynı cihaz aynı hesap) |
| POST | `/auth/refresh` | — | Refresh token ile yeni erişim token’ı (rotasyon: eski refresh iptal edilir) |
| GET | `/me/entitlements` | 🔒 | Aktif abonelikler (premium durumu sunucudan) |
| POST | `/billing/sync` | 🔒 | Satın almadan hemen sonra çağrılır: durum RevenueCat'ten doğrulanıp yazılır (istemcinin söylediğine güvenilmez) |
| POST | `/billing/revenuecat/webhook` | — | RevenueCat webhook (Authorization: REVENUECAT_WEBHOOK_AUTH) |
| POST | `/media` | 🔒 | Görsel yükle (multipart: file, kind?) — 1080 px + 320 px WebP, CDN adresleri, blurhash |
| DELETE | `/media/{id}` | 🔒 | Yüklediğim görseli sil (CDN dahil) |
| GET | `/jobs/{id}` | 🔒 | Uzun işin durumu: aşama, ilerleme, tahmini süre, sonuç |
| GET | `/worlds` | — | Dünyalar (düz liste; level_count dahil, number ASC) |
| GET | `/store/items` | — | Mağaza öğeleri (top / gülle görünümleri) |
| GET | `/store/coin-packs` | 🔒 | Coin paketleri (fiyat etiketi kullanıcının diline göre) |
| POST | `/store/coin-packs/{id}/purchase` | 🔒 | Paket yoksa / pasifse 404 pack_not_found; body.product_id paketin product_id'si değilse 42 |
| POST | `/purchases/restore` | 🔒 | RevenueCat açıksa deps.billing.syncFromRevenueCat(user.id) → restored_count = granted (dah |
| GET | `/player` | 🔒 | Oyuncu kaydı (yoksa oluşturur) |
| POST | `/player/tutorial/complete` | 🔒 | ensurePlayer; tutorial_completed = 1 (zaten 1 ise değişiklik yok). Gövde boş nesne / yok k |
| POST | `/player/seen-blocks` | 🔒 | ensurePlayer; INSERT IGNORE player_seen_blocks (user_id, block_type) — aynı tür tekrar gel |
| POST | `/store/items/{id}/purchase` | 🔒 | Tek transaction: lockPlayer (SELECT … FOR UPDATE, yoksa ensurePlayer). Öğe katalogda yoksa |
| POST | `/store/items/{id}/equip` | 🔒 | Öğe yoksa 404 item_not_found. Sahip olunmuyorsa (player_items'ta yok) 409 item_not_owned.  |
| GET | `/levels` | 🔒 | data DÜZ LİSTE (sendRaw, List). Bütün dünyaların bütün bölümleri tek cevapta (40 bölüm, ~1 |
| GET | `/splash` | 🔒 | Splash ekran ucu (E1): açılışın üç okumasını tek cevapta döndürür → { player, worlds, leve |
| POST | `/levels/{id}/complete` | 🔒 | Tek transaction. (1) Bölüm katalogda yoksa 404 level_not_found. (2) lockPlayer FOR UPDATE. |
| POST | `/worlds/{id}/reward/claim` | 🔒 | Tek transaction, lockPlayer. Dünya yoksa 404 world_not_found. reward_item_id NULL → 409 no |

Ayrıntılı şema: `openapi.json` · kurulum: `README.md`
