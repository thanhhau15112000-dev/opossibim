/// <reference types="@cloudflare/workers-types" />
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { createApp } from './app.js';

type Bindings = { DB: D1Database; SEPAY_WEBHOOK_SECRET?: string; SEPAY_ACCOUNT?: string; SEPAY_BANK?: string; GOOGLE_CLIENT_ID: string; APP_ORIGIN: string };
const bindings = env as unknown as Bindings;

createApp({
  db: bindings.DB,
  sepay: bindings.SEPAY_WEBHOOK_SECRET && bindings.SEPAY_ACCOUNT
    ? { secret: bindings.SEPAY_WEBHOOK_SECRET, account: bindings.SEPAY_ACCOUNT }
    : undefined,
  payee: bindings.SEPAY_BANK && bindings.SEPAY_ACCOUNT
    ? { bank: bindings.SEPAY_BANK, account: bindings.SEPAY_ACCOUNT }
    : undefined,
  googleClientId: bindings.GOOGLE_CLIENT_ID,
  appOrigin: bindings.APP_ORIGIN,
}).listen(3000);

export default httpServerHandler({ port: 3000 });
