import { io, type Socket } from "socket.io-client";

/**
 * Backend URL is read from an environment variable so the app doesn't
 * break the moment it's deployed anywhere other than localhost. Falls
 * back to localhost:5000 for local development only.
 */
export const BACKEND_URL =
  (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://127.0.0.1:5000").replace(/\/+$/, "");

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
      transports: ["websocket", "polling"],
      withCredentials: false,
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
}
