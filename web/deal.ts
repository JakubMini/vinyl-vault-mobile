/**
 * Switching between Crate and Wall deals the sleeves like a hand of cards: they rise out of the
 * crate into a fan, then each lands on its slot in the wall (and the reverse gathers them back).
 * Plain DOM and the Web Animations API, so React does not re-render a dozen cards every frame.
 */

const CARD = 150;

export function deal(direction: "toWall" | "toCrate", crateFront: Element, tiles: Element[]): Promise<void> {
  const layer = document.createElement("div");
  layer.className = "deal-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);

  const c = crateFront.getBoundingClientRect();
  const width = Math.min(innerWidth, 560);
  const radius = width * 1.33;
  const pivotY = innerHeight * 0.46 + radius;
  const place = (cx: number, cy: number, w: number, rot: number) => `translate(${cx - CARD / 2}px, ${cy - CARD / 2}px) rotate(${rot}deg) scale(${w / CARD})`;
  const crate = place(c.left + c.width / 2, c.top + c.height / 2, c.width, 0);

  const runs = tiles.map((tile, i) => {
    const t = tile.getBoundingClientRect();
    const card = document.createElement("div");
    card.className = "deal-card";
    const cover = tile.querySelector(".cover");
    if (cover) card.append(cover.cloneNode(true));
    layer.append(card);

    const angle = tiles.length > 1 ? -24 + (48 * i) / (tiles.length - 1) : 0;
    const rad = (angle * Math.PI) / 180;
    const fan = place(innerWidth / 2 + radius * Math.sin(rad), pivotY - radius * Math.cos(rad), CARD, angle);
    const slot = place(t.left + t.width / 2, t.top + t.height / 2, t.width, 0);
    // Each keyframe's easing shapes the stretch that follows it; the landing gets a little overshoot.
    const frames: Keyframe[] =
      direction === "toWall"
        ? [
            { transform: crate, opacity: 0, easing: "linear" },
            { transform: crate, opacity: 1, offset: 0.08, easing: "cubic-bezier(.2,.7,.3,1)" },
            { transform: fan, opacity: 1, offset: 0.5, easing: "cubic-bezier(.3,1.35,.5,1)" },
            { transform: slot, opacity: 1 },
          ]
        : [
            { transform: slot, opacity: 1, easing: "cubic-bezier(.4,0,.6,1)" },
            { transform: fan, opacity: 1, offset: 0.45, easing: "cubic-bezier(.3,.9,.4,1)" },
            { transform: crate, opacity: 1, offset: 0.9, easing: "linear" },
            { transform: crate, opacity: 0 },
          ];
    return card.animate(frames, { duration: 860, delay: i * 16, fill: "both" }).finished;
  });

  const done = () => layer.remove();
  return Promise.all(runs).then(done, done);
}
