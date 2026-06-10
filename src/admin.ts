import type { Env } from './index';

type Kickoff = (env: Env, ctx: ExecutionContext, cursor?: string) => void;

export async function handleAdmin(
  _request: Request,
  _env: Env,
  _ctx: ExecutionContext,
  _kickoff: Kickoff,
): Promise<Response> {
  return new Response('admin: 준비 중', { status: 503 });
}
