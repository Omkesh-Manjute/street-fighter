import { upgradeWebSocket } from "@vercel/functions";
import { attach } from "./room.mjs";
export const runtime = "nodejs";
export const preferredRegion = "bom1";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
    return new Response("WebSocket required", { status: 426 });
  if (
    request.headers.get("origin") !==
    "https://" + request.headers.get("host")
  )
    return new Response("Wrong origin", { status: 403 });
  return upgradeWebSocket(attach, { maxPayload: 2048 });
}
