# Sunucu: Docker container'ları nasıl çalışıyor?

Site, admin paneli, veritabanı ve yüklenen dosyalar tek bir sunucuda (`han`) çalışır. Her parça ayrı bir Docker container'ıdır ve hepsini `docker compose` birlikte yönetir. Tanım dosyası: [`deploy/compose.yml`](../deploy/compose.yml). Sunucuda `/opt/oguzkaganhan` klasöründe durur.

İnternetten gelen istekleri bu proje karşılamaz. Sunucuda 80 ve 443 portlarını dinleyen tek program, sunucudaki bütün sitelerin ortak kullandığı **Caddy**'dir (`/srv/edge`). HTTPS sertifikalarını o alır; `oguzkaganhan.com`'u `web`'e, `admin.oguzkaganhan.com`'u `admin`'e iletir, `/media/...` dosyalarını diskten sunar, `www`'yu ana alan adına yönlendirir. Ortak Caddy hiçbir projeye ait olmadığı için dosyaları hiçbir repoda değil, sadece sunucuda durur; nasıl çalıştığı `/srv/edge/README.md`'de yazar. Bu repo yalnızca kendi site tanımını tutar: [`deploy/oguzkaganhan.caddy`](../deploy/oguzkaganhan.caddy), sunucuda `/srv/edge/sites/` altına kopyalanır.

## Önce üç kavram

- **İmaj (image):** Bir programın çalışmaya hazır, değişmeyen paketi. Web ve admin imajları GitHub Actions'ta derlenip GitHub Container Registry'ye (ghcr.io) yüklenir; sunucu sadece indirir.
- **Container:** Bir imajın çalışan kopyası. Silinip yeniden oluşturulabilir; içinde tutulan veri onunla birlikte gider.
- **Volume:** Container'lardan bağımsız, kalıcı disk alanı. Veritabanı ve yüklenen dosyalar burada durur, container yenilense de kaybolmaz.

## Container'lar

| Container | Ne yapar | Dışarıya açık mı? |
|---|---|---|
| `web` | Herkese açık site (Next.js). Veritabanına `site_reader` rolüyle bağlanır. | Hayır, sadece ortak Caddy üzerinden. |
| `admin` | Yönetim paneli (Next.js). Veritabanına `app_admin` rolüyle bağlanır, yüklenen dosyaları `media` volume'una yazar, GitHub senkronizasyonunu çalıştırır. | Hayır, sadece ortak Caddy üzerinden. |
| `migrate` | Her dağıtımda bir kez çalışıp kapanır. Veritabanı şemasını günceller ve iki rolün şifresini ayarlar. `web` ve `admin` bu iş bitmeden başlamaz. | Hayır. |
| `db` | Postgres 17. | Hayır. İnternete hiçbir yoldan bağlı değil. |

## İstek akışı

```
tarayıcı ──HTTPS──▶ ortak caddy ──▶ web   ──▶ db  (site_reader: sadece görünür satırlar)
                               ├──▶ admin ──▶ db  (app_admin: okuma + yazma)
                               └──▶ /media  (diskteki dosyalar, salt okunur)
```

## Ağlar

- **`edge`:** Ortak Caddy ile web ve admin bu ağda, Caddy onlara `oguzkaganhan-web` ve `oguzkaganhan-admin` adlarıyla ulaşır. `internal: true`, yani bu ağdan internete çıkılmaz.
- **`egress`:** Web ve admin'in internete çıkışı (admin GitHub API'sine, web görsel optimizasyonu için medya adresine bağlanır).
- **`backend`:** db, migrate, web ve admin bu ağda. `internal: true` olduğu için bu ağın dışarıya çıkışı yok. Veritabanı sadece bu ağdan erişilebilir.

## Güvenlik katmanları

- **Postgres'te iki ayrı rol var:**
  - `site_reader`: Sadece okuyabilir. Satır seviyesinde güvenlik (RLS) sayesinde yalnızca `is_visible` olan satırları görür, giriş tablolarını (`auth` şeması) hiç göremez. Site ele geçirilse bile gizli içerik okunamaz, hiçbir şey değiştirilemez.
  - `app_admin`: İçeriği okur ve yazar ama tablo silemez ya da yapıyı değiştiremez. Şemayı sadece `migrate` (postgres kullanıcısı) değiştirir.
- **Giriş kapalı devre:** Sadece sahibin GitHub hesabı (ID 123778747) migration ile oluşturulur. Yeni hesap açma kapalı. Başka bir GitHub hesabıyla gelen kişiye ne hesap ne oturum verilir.
- **Yüklenen dosyalar:** Türü dosyanın içeriğinden belirlenir (PNG, JPEG, WebP, AVIF, PDF), adı rastgele üretilir, 10 MB sınırı var.
- **Container'lar root değil:** Web ve admin, yetkisiz bir kullanıcıyla (uid 1001) çalışır.
- **Gizli değerler:** Hepsi sunucuda `/opt/oguzkaganhan/.env` dosyasında durur ve sadece root okuyabilir. Git'te hiçbiri yok.
- **Dağıtım anahtarı:** GitHub Actions'ın SSH anahtarı sunucuda sadece `deploy.sh`'yi çalıştırabilir (forced command). Kabuk açamaz, port yönlendiremez.

## Volume'lar ve verinin yeri

| Volume | İçinde ne var |
|---|---|
| `oguzkaganhan_pgdata` | Postgres'in tüm verisi |
| `oguzkaganhan_media` | Yüklenen görseller ve CV'ler (ortak Caddy salt okunur bağlar) |

HTTPS sertifikaları bu projede değil, ortak Caddy'nin `edge_caddy_data` volume'unda durur.

`docker compose down` container'ları siler ama volume'lara dokunmaz. `docker compose down -v` volume'ları da siler, yani **bütün veri gider**.

## Zamanlanmış iş

`oguzkaganhan-sync.timer` (systemd) 6 saatte bir `https://admin.oguzkaganhan.com/api/sync` adresini gizli bir başlıkla çağırır. Admin uygulaması GitHub'daki public repoları çekip veritabanına yazar ve siteye "yenilen" der.

## Sık kullanılan komutlar (sunucuda, `/opt/oguzkaganhan` içinde)

```bash
docker compose ps                     # hangi container ne durumda
docker compose logs -f web            # web'in loglarını canlı izle
docker compose logs --since 1h admin  # admin'in son bir saatlik logları
docker compose restart web            # web'i yeniden başlat
docker compose exec db psql -U postgres   # veritabanına bağlan
docker stats --no-stream              # container başına RAM/CPU
systemctl list-timers oguzkaganhan-sync.timer   # senkronizasyon ne zaman çalışacak
journalctl -u oguzkaganhan-sync.service -n 20   # son senkronizasyonların sonucu
```

## Yerel geliştirme

`bun run db:start`, `compose.dev.yml` dosyasındaki iki container'ı açar: Postgres (`127.0.0.1:5433`) ve yüklenen dosyaları sunan bir Caddy (`127.0.0.1:3002`). İkisi de sadece senin Mac'inden erişilebilir. `bun run db:stop` durdurur; veri `oguzkaganhan-dev_pgdata` volume'unda kalır.
