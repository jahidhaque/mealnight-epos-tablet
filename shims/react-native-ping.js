// Minimal no-op shim so Metro is happy when NetPrinter code is present.
async function start() {}
async function stop() {}
async function isServerReachable() {
  return true;
}
module.exports = {
  start,
  stop,
  isServerReachable,
  default: { start, stop, isServerReachable },
};
