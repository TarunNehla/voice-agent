const roomOwners = new Map<string, string>();

export function rememberRoomOwner(roomName: string, userId: string) {
  roomOwners.set(roomName, userId);
}

export function getRoomOwner(roomName: string) {
  return roomOwners.get(roomName) ?? null;
}

export function forgetRoomOwner(roomName: string) {
  roomOwners.delete(roomName);
}
