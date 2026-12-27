// Directions are relative to each player. Only the resulting move goes over the wire.
export function command(k, keys, guest) {
  const forward = keys.has(guest ? "a" : "d"),
    back = keys.has(guest ? "d" : "a");
  switch (k) {
    case "w":
      return "hop";
    case "l":
      return back ? "evade" : "";
    case "j":
      return forward ? "lunge" : back ? "upper" : "slash";
    case "k":
      return keys.has("w")
        ? "jump"
        : keys.has("s")
          ? "sweep"
          : back
            ? "back"
            : "kick";
    case "h":
      return "evade";
    case "u":
      return "back";
    case "o":
      return "jump";
    case "i":
      return "nova";
    default:
      return "";
  }
}
export function airCombo(f, action) {
  return (
    f.action === "hop" &&
    f.age < 0.37 &&
    (action === "kick" || action === "jump")
  );
}
