export interface Env {
  KV: KVNamespace;
  SELF: Fetcher;
  ASSETS: Fetcher;
  VAPID_SUBJECT: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  ADMIN_TOKEN: string;
}

export default {
  async fetch(): Promise<Response> {
    return new Response('ok');
  },
} satisfies ExportedHandler<Env>;
