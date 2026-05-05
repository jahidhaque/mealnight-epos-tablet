const WIDTH = 32;

export function center(text: string) {
  const t = text.trim();
  const pad = Math.max(0, Math.floor((WIDTH - t.length) / 2));
  return " ".repeat(pad) + t;
}
export function lr(left: string, right: string) {
  left = left.trim();
  right = right.trim();
  const spaces = Math.max(1, WIDTH - left.length - right.length);
  return left + " ".repeat(spaces) + right;
}
export function divider(chr = "-") {
  return chr.repeat(WIDTH);
}
