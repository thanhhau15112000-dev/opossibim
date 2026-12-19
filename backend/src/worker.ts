/// <reference types="@cloudflare/workers-types" />
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { createApp } from './app.js';

type Bindings = { DB: D1Database; GOOGLE_CLIENT_ID: string; APP_ORIGIN: string };
const bindings = env as unknown as Bindings;

createApp({
  db: bindings.DB,
  googleClientId: bindings.GOOGLE_CLIENT_ID,
  appOrigin: bindings.APP_ORIGIN,
}).listen(3000);

export default httpServerHandler({ port: 3000 });
