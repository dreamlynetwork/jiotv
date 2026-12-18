export interface Env {
  BACKEND_URL?: string;
}

export interface EventContext<EnvShape = Env, Params extends string = string> {
  request: Request;
  env: EnvShape;
  params: Record<Params, string | string[]>;
  next: (input?: Request | string, init?: RequestInit) => Promise<Response>;
  waitUntil: (promise: Promise<unknown>) => void;
}

export type PagesFunction<EnvShape = Env, Params extends string = string> = (
  context: EventContext<EnvShape, Params>
) => Response | Promise<Response>;
