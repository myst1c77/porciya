declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    CATALOG_KEY_ENCRYPTION?: string;
    PEREK_API_KEY?: string;
  }
}
