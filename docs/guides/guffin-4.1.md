# Guffin'i 4.1'e taşıma rehberi

Bu belge 19 Aralık 2026'da Base Framework'e girenleri ve Guffin'in bunlara nasıl geçeceğini anlatır. Guffin'deki dosya yolları `omerdlw/Guffin` main'in `8cbf44e` halinden alındı.

Kısa özet: Guffin bugün içe aktardığı 102 adın hepsi 4.1'de hâlâ var, yani paketi yükseltmek tek başına derlemeyi kırmaz. Tek görünür fark, yüklenmemiş `loading` modülü için geliştirme modunda çıkan uyarıdır. Geri kalan her şey isteğe bağlı sadeleştirmedir ve adım adım yapılabilir.

## 1. Bugün framework'e girenler

| Commit    | Konu                 | Giriş noktası                                                                                                                                                                               |
| :-------- | :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `2345fd8` | Bağımlılıklar        | `motion` 15 artık peer olarak kabul edilir                                                                                                                                                  |
| `a75a1f7` | Guffin'den hasat     | `/utils` `createStore`, `/hooks` `createHold` `useLoad`, `/notification` `useTask` `usePages`, `/dock` `lazySurface` `preloadOnIntent` `useSurfacePreload`, `/result` `ok()` ve `isFailure` |
| `a75a1f7` | Eksik modül uyarısı  | Yüklenmemiş bir modüle kayıt yapan hook geliştirmede bir kez uyarır                                                                                                                         |
| `45bdf7e` | Ambient              | `ambient` artık `background` modülünü pakete katmaz (84 KB'den 30 KB'ye)                                                                                                                    |
| `8291e17` | Geliştirme akışı     | `npm run sync -- <uygulama> [--watch]`, main'e her push'ta çalışan Release iş akışı (sürüm npm'de yoksa yayınlar)                                                                           |
| `785de06` | Başlangıç uygulaması | `templates/app` (`npx giget@latest gh:omerdlw/Base-Framework/templates/app my-app`)                                                                                                         |
| `ff77778` | Dock tembel yükleme  | Medya kontrolleri, scrubber ve breadcrumb'lar ilk açıldıklarında yüklenir                                                                                                                   |
| `7a937de` | Yorumlar             | Kaynaktaki tüm yorumlar kaldırıldı, mimari kurallar yorum yazılmamasını söyler                                                                                                              |
| `c451ec7` | Sahne sistemi        | `/scene`: `sceneModule`, `useScene`, `reveal`, `conceal`, `configureScene`                                                                                                                  |
| `e9d73b8` | Aksiyon sistemi      | `/action`: `actionModule`, `useActions`, Cmd+K paleti, `configureActions`                                                                                                                   |
| `2b91be6` | Veri katmanı         | `/data`: `dataModule`, `defineQuery`, `useQuery`, `useMutation`, `usePrefetch`, `useInvalidate`                                                                                             |
| `3b67f91` | Sunucu kiti          | `/server`: `createServer().use(...).action()/route()`, adımlar, `fail`, `fetchResult`                                                                                                       |
| `3c6b2c7` | Kalıcı tercihler     | `/persist`, `/preferences`, `/kernel` `useUserConfig`                                                                                                                                       |
| (son)     | Eski değerlerin göçü | Zarfsız eski değerler `migrate`'e sürüm `0` olarak gelir                                                                                                                                    |

Ayrıntılar her modülün kendi belgesinde: [scene](../modules/scene.md), [action](../modules/action.md), [data](../modules/data.md), [server](../modules/server.md), [preferences](../modules/preferences.md), [result](../modules/result.md), [notification](../modules/notification.md), [dock](../modules/dock.md).

Sürüm `4.1.0` henüz npm'de yok. Yayından önce Guffin'de denemek için framework klasöründe:

```bash
npm run sync -- ../Guffin --watch
```

Bu komut paketi derleyip Guffin'in `node_modules/@omerdlw/base-framework` klasörüne kopyalar ve `src/` değiştikçe yeniden yapar.

## 2. Kırılma noktaları

Paketi yükseltince doğrudan etkileyen tek şey ilk maddedir. Diğerleri yalnızca ilgili parçayı framework'e taşıdığında önem kazanır.

1. **Loading uyarısı.** `src/app/_route/boundary.tsx` içindeki `RouteLoading`, `useLoadingRegistration` çağırıyor ama `src/app/providers.tsx` `loadingModule`'ü yüklemiyor. 4.1 bunu geliştirmede `loading is not installed` diye bildirir. İki çözüm var: `loadingModule`'ü modül listesine eklemek ya da `RouteLoading`'den kaydı çıkarmak. Kayıt bugün hiçbir şey yapmadığı için çıkarmak davranışı değiştirmez.
2. **Store API'si farklı.** Guffin'in `src/lib/store.ts` deposu ile framework'ün `createStore`'u aynı fikir ama farklı yüzey:

   | Guffin `lib/store`        | Framework `/utils` `createStore`                           |
   | :------------------------ | :--------------------------------------------------------- |
   | `store.get()`             | `store.getSnapshot()`                                      |
   | `store.set(next)`         | `store.publish(next)` (tam değer) veya `setState(partial)` |
   | `subscribe((value) => …)` | `subscribe(() => …)`, değer gelmez, `getSnapshot()` oku    |
   | `store.server`            | `store.getServerSnapshot?.()`                              |
   | `watch(store)`            | `watch(store)`, aynı                                       |

   Framework geliştirme modunda anlık görüntüleri dondurur (`freezeSnapshots`, varsayılan açık). Bir yerde depodaki nesne yerinde değiştiriliyorsa hata verir; ya kopya üret ya da `freezeSnapshots: false` ver.

3. **Sonuç biçimi.** Framework `Result` şu: `{ success: true, data }` ve `{ success: false, error, code? }`. Guffin'in `ActionResult`'ı alanları doğrudan yayar: `{ success: true, ...fields }`. Sunucu kitine geçerken her çağıran `result.foo` yerine `result.data.foo` okumalı. `ActionResult` 71 yerde, `result.success` 33 dosyada geçiyor; bu yüzden sunucu kiti en sona bırakılmalı.
4. **Tercih biçimi.** `/persist` değerleri `{"d": değer, "v": sürüm}` zarfıyla yazar. Guffin bugün çıplak değer yazıyor (`"TR"`, `"movies"`). Kullanıcının kayıtlı seçimini kaybetmemek için tanımda `migrate` verilir; zarfsız eski değer `migrate(eski, 0)` olarak gelir. Örnek 4. adımda.
5. **Kök layout'ta çerez okumak.** Tercihleri sunucuda okumak için `layout.tsx` içinde `cookies()` çağırırsan bütün rotalar dinamik olur. Guffin zaten `(home)/page.tsx`'te çerez okuyor; çerezi yalnızca o sayfada okumaya devam etmek statik sayfaları korur.

## 3. Önerilen sıra

Her adım kendi başına derlenir ve ayrı commit olabilir.

1. Framework'ü yayınla, Guffin'de `"@omerdlw/base-framework": "^4.1.0"` yap. Yayından önce denemek için `npm run sync`.
2. Loading uyarısını çöz (2.1).
3. Hasat edilen parçaları framework'ten al (4.1).
4. Kalıcı değerleri tercihlere taşı (4.2).
5. Komutları aksiyon sistemine taşı (4.3).
6. İstersen sayfa verisini veri katmanına taşı (4.4).
7. Sunucu kitine geç (4.5). En büyük değişiklik bu.
8. Sahne sistemi isteğe bağlı ve sonraya kalabilir (4.6).

## 4. Guffin'de ne neyle değişir

### 4.1 Hasat edilen parçalar

Bunlar Guffin'den framework'e alındı, API'leri aynı:

| Guffin                                                                            | Framework                                                    | Etkilenen                                        |
| :-------------------------------------------------------------------------------- | :----------------------------------------------------------- | :----------------------------------------------- |
| `src/lib/hooks.ts` `useLoad`                                                      | `@omerdlw/base-framework/hooks` `useLoad`                    | 29 dosya `lib/hooks`'tan alıyor                  |
| `src/lib/hooks.ts` `useTask`, `usePages`                                          | `@omerdlw/base-framework/notification` `useTask`, `usePages` | aynı dosyalar                                    |
| `src/lib/use-store.ts` `useStore`, `createHold`                                   | `@omerdlw/base-framework/hooks` `useStore`, `createHold`     | 16 dosya `lib/store` veya `lib/use-store` alıyor |
| `src/lib/store.ts` `createStore`                                                  | `@omerdlw/base-framework/utils` `createStore` (2.2'ye bak)   | 10 dosya `createStore` kullanıyor                |
| `src/design/dock/define.ts` `lazySurface`, `preloadOnIntent`, `useSurfacePreload` | `@omerdlw/base-framework/dock` aynı adlar                    | 37 dosya `define.ts`'ten alıyor                  |
| `src/lib/result.ts` `ok`                                                          | `@omerdlw/base-framework/result` `ok`, `isFailure`           | sunucu kitine geçerken                           |

`define.ts` içindeki `defineSurface` ve `useAheadOfOpen` Guffin'de kalır; dosya yalnızca bu ikisini dışa vermeye iner. `lib/hooks.ts` ve `lib/use-store.ts` bütünüyle silinebilir. `lib/store.ts`'i silmek 2.2'deki ad değişikliklerini gerektirir; bunu ayrı bir adım yapmak daha güvenli.

### 4.2 Kalıcı tercihler

Adaylar:

- `src/screen/movie/region.ts`: `localStorage` `guffin:watch-region`, çıplak ülke kodu.
- `src/discover/home/dock.tsx` ve `model.ts`: `home-mode` çerezi, `(home)/page.tsx` sunucuda okuyor.
- `src/lib/backdrop-store.ts`: `localStorage`'da backdrop kayıtları.
- `src/social/account/model.ts`: `sessionStorage`.

Bölge örneği, eski değeri koruyarak:

```ts
import { definePreferences } from "@omerdlw/base-framework/persist";

const REGION_CODE = /^[A-Z]{2}$/;

export const watchRegionPreference = definePreferences<string | null>({
  key: "guffin:watch-region",
  defaults: null,
  storage: "local",
  version: 1,
  migrate: (stored, version) =>
    version === 0 && typeof stored === "string" && REGION_CODE.test(stored)
      ? stored
      : null,
});
```

```tsx
const [region, setRegion] = usePreferences(watchRegionPreference);
```

Cihaz dilinden gelen bölge ve `US` yedeği `useWatchRegion` içinde kalır; tercih yalnızca kullanıcının seçtiğini tutar.

Ana sayfa modu için `storage: "cookie"` ve sunucuda `readPreferences(homeModePreference, (await cookies()).get("home-mode")?.value)`. `migrate` aynı şekilde `"movies"` gibi çıplak değeri sürüm `0` olarak alır.

### 4.3 Aksiyon sistemi

`actionModule`'ü modül listesine ekle, sonra:

- `src/discover/search/command.tsx` (`SearchDockCommand`) ve `src/design/dock/control.tsx` (`useDockCommands`) dock komutlarını `useActions` ile tanımlar. Aynı aksiyon dock'ta, sağ tık menüsünde, kısayolda ve Cmd+K paletinde görünür.
- Sağ tık menüsü olan üç dosya aynı aksiyonları kullanabilir. Menü aksiyonları istemiyorsan `ContextMenuConfig.actions = false`.
- Takip, engelleme ve hesap sağlayıcısındaki komutlar da aday.

`src/design/provider.tsx` içindeki `Keyboard` odak görünürlüğünü izliyor, kısayol değil; aksiyon sistemiyle ilgisi yok.

### 4.4 Veri katmanı (isteğe bağlı)

`useLoad` veya `usePages` kullanan 15 dosya `defineQuery` + `useQuery`'ye geçebilir. Kazanç: önbellek, arka planda yenileme, olayla geçersiz kılma ve bağlantıya yaklaşınca ön yükleme (`configureData({ prefetch })`). Mevcut `useLoad` çalışmaya devam ettiği için acelesi yok.

### 4.5 Sunucu kiti

| Guffin                                                                                     | Framework `/server`                                                                         |
| :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| `src/server/action.ts` `action`, `readAction`, `writeAction` (14 dosya, yaklaşık 50 çağrı) | `createServer().use(...).action(schema, handler)`                                           |
| `src/server/route.ts` `route` (18 dosya), `caller: anyone/cron/user/viewer`                | `.route(...)` ve `allow`, `requireSecret`, `requireAuth`, `optionalAuth` adımları           |
| `src/server/security.ts` Redis hız sınırı                                                  | `rateLimit({ store })`; Redis için kendi `store`'unu yaz, framework `memoryRateStore` verir |
| `sameOrigin`, cron gizli anahtarı                                                          | `sameOrigin`, `requireSecret`                                                               |
| zod şemaları                                                                               | doğrudan kabul edilir (Standard Schema)                                                     |

Kırılma 2.3'te: dönüş `{ success, data }` olur. En kolay yol kiti kurup `src/server/action.ts` ile `route.ts`'in içini ona dayandırmak, dışarıya bakan imzaları ve `ActionResult` biçimini bir süre korumak, çağıranları sonra sırayla çevirmek.

### 4.6 Sahne sistemi (isteğe bağlı)

`src/motion/choreography` (choreo, hand-off, pace, stage; 26 dosya alıyor) sahne sisteminin yaptığını Guffin içinde yapıyor. Sahne sistemi motora bağlı değil: animasyonun kendisi projede kalır, framework yalnızca ne zaman girip çıkacağını ve paylaşılan öğe geçişini yönetir. Guffin'in koreografisi çalıştığı için bunu ancak bir sayfa yeniden yazılırken ele almak mantıklı.

## 5. Kontrol listesi

- [ ] 4.1.0 yayınlandı ve Guffin'de sürüm yükseltildi
- [ ] Geliştirmede `loading is not installed` uyarısı yok
- [ ] `lib/hooks.ts` ve `lib/use-store.ts` silindi, içe aktarmalar framework'e döndü
- [ ] `define.ts` yalnızca `defineSurface` ve `useAheadOfOpen` veriyor
- [ ] Bölge ve ana sayfa modu tercihlere taşındı, eski kayıtlar korunuyor
- [ ] Dock komutları aksiyon sisteminde
- [ ] Sunucu kitine geçiş planlandı
- [ ] `npm run build`, testler ve lint geçiyor
