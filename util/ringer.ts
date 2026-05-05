// src/util/ringer.ts
let active = false;

export const Ringer = {
  isActive() {
    return active;
  },
  start() {
    active = true;
  },
  stop() {
    active = false;
  },
};
