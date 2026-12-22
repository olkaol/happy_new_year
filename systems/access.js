export function applyEvents(world, events) {
  const rooms = new Map(world.rooms.map((r) => [r.id, r]));
  for (const door of world.doors) {
    if (!rooms.has(door.room1) || !rooms.has(door.room2)) throw Error(door.id);
    if (door.condition && events.includes(door.condition)) {
      door.locked = false;
      door.hidden = false;
      for (const id of [door.room1, door.room2]) rooms.get(id).locked = false;
    }
  }
}
