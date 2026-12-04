import { startServer } from '../server.ts';

let appPromise: ReturnType<typeof startServer> | undefined;

export default async function handler(req: any, res: any) {
  appPromise ??= startServer();
  const app = await appPromise;
  return (app as any)(req, res);
}
