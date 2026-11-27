import { io, type Socket } from "socket.io-client";
import { createClient } from "@/utils/supabase/client";

/**
 * Backend URL is read from centralized resolver so the app doesn't
 * break when connecting to local or production backends.
 */
export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : undefined);

let socket: Socket | null = null;

/**
 * Returns a singleton socket instance, creating it on first use.
 * `autoConnect` is disabled so importing this module never opens a
 * network connection as a side effect — callers explicitly connect
 * when they actually need realtime generation updates.
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(BACKEND_URL, {
      autoConnect: false,
      auth: async (send) => {
        try {
          const { data } = await createClient().auth.getSession();
          send({ accessToken: data.session?.access_token });
        } catch {
          send({});
        }
      },
      transports: ["websocket", "polling"],
      withCredentials: false,
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
}
