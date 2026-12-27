// Timed in simulation seconds after the decisive hit. Each flourish resolves
// into a held two-fist salute, with a small breathing motion.
export function celebration(id, age) {
  const smooth = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  };
  const ease = (start, duration) => smooth((age - start) / duration);
  const arc = (start, end) => {
    const t = Math.max(0, Math.min(1, (age - start) / (end - start)));
    return 4 * t * (1 - t);
  };
  let left = ease(0.76, 0.62),
    right = left;
  let jump = 0,
    bow = 0,
    twist = 0,
    spread = 0.58;
  switch (id) {
    case 0: // Veer sweeps both arms out.
      spread += arc(0.8, 1.68) * 0.78;
      break;
    case 1: // Nira takes a running-style leap.
      jump = arc(0.86, 1.64) * 0.63;
      bow = arc(0.55, 0.94) * 0.38 + arc(1.54, 1.94) * 0.32;
      break;
    case 2: // Kaal raises his fists after a deep crouch.
      bow = arc(0.54, 1.28) * 0.68;
      left = right = ease(1.06, 0.48);
      spread = 0.83;
      break;
    case 3: // Zara turns into a short hop.
      twist = Math.PI * 2 * ease(0.64, 0.88);
      jump = 0.38 * arc(0.72, 1.54);
      right = ease(1.13, 0.52);
      break;
    case 4: // Remy pumps his fists on alternate beats.
      left = ease(0.58, 0.4) - 0.56 * arc(0.99, 1.57);
      right = ease(0.94, 0.4) - 0.48 * arc(1.36, 1.96);
      break;
    case 5: // Vesper looks over one shoulder, raises the trailing fist last.
      twist = -0.98 * arc(0.6, 1.88);
      left = ease(1.28, 0.58);
      spread = 0.45;
      break;
    case 6: // Vanguard salutes one side of the arena, then the other.
      twist = 0.67 * arc(0.65, 1.34) - 0.58 * arc(1.34, 2.05);
      right = ease(1.18, 0.42);
      break;
    case 7: // Paladin bows before the final salute.
      bow = 0.88 * arc(0.52, 1.55);
      left = right = ease(1.29, 0.68);
      spread = 0.42;
      break;
  }
  return {
    left,
    right,
    jump,
    bow,
    twist,
    spread: spread + 0.04 * Math.sin(age * 5),
    turn: ease(0.38, 0.68),
  };
}
