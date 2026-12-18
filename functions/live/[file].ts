import { handlePagesRequest } from "../../server/src/cloudflare/pagesHandler";
import type { PagesFunction } from "../env";

export const onRequest: PagesFunction = ({ request, env }) => handlePagesRequest(request, env);
