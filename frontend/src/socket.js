import { io } from "socket.io-client";

const rawSocketUrl = import.meta.env.VITE_SOCKET_URL;
const SOCKET_URL =
  rawSocketUrl === undefined
    ? "http://localhost:5000"
    : rawSocketUrl === "same-origin"
      ? window.location.origin
      : rawSocketUrl;

export const socket = io(SOCKET_URL, {
  autoConnect: true,
  transports: ["websocket", "polling"]
});
