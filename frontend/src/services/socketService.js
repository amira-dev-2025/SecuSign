const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== "false";

let socketInstance = null;

export function getSocket() {
  if (USE_MOCKS) return null;
  return socketInstance;
}

export function connectSocket(token) {
  if (USE_MOCKS || !token) return null;
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect?.();
    socketInstance = null;
  }
}