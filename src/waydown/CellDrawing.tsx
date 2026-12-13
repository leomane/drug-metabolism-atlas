import { For, createMemo } from 'solid-js';
import { arcPath, cellShape, curvePath, fixed, goingInOn, showsAt, windowOn } from './drawings';

const MICRO = 1e-6;
/** Lines keep their width on screen whatever the scale: these are CSS pixels. */
const LINE = { wall: 1.25, nextDoor: 1, nucleus: 1, reticulum: 1.25 } as const;
/** A cell shows as a cell once it is this many pixels across, and fully from the second figure. Smaller, there is only the glow of many. */
const CELL_SHOWS = { from: 6, fully: 48 } as const;
/**
 * Names are set this large in CSS pixels, less in a picture too small for
 * them. They wait until the cell takes enough of the picture's shorter side
 * to hold them, and in a small picture the longer one takes two lines.
 */
const NAME_PX = 11;
const NAMES_SHOW = { from: 0.4, fully: 0.55 } as const;
const TWO_LINES_UNDER = 480;

/**
 * The second stop: one liver cell, drawn.
 *
 * Only the cell's width is to scale, and the page says so beside the
 * picture. The drawing is made in micrometres and shown through a window
 * whose width the way down sets (`span`, in metres across the shorter side
 * of the picture), so the cell is on screen at the size the scale bar says.
 *
 * Seen from far enough out a single cell is smaller than a pixel, and the
 * picture is a plain glow: the liver is mostly these cells, and the atlas
 * draws nothing between the organ and one of them. As the view comes in the
 * cell appears out of the glow. Going on in, the view closes on a strand of
 * the reticulum until that strand is a level line through the middle of the
 * picture, which is what the membrane's drawing opens on.
 */
export default function CellDrawing(props: {
  /** How wide the cell is drawn, in metres, and the names written in the drawing. */
  cell: { width: number; names: { nucleus: string; reticulum: string } };
  /** Metres across the shorter side of the picture. */
  span: number;
  /** The picture's size in CSS pixels. */
  width: number;
  height: number;
  /** The span the stop rests at, and the span by which the view has closed on the strand it goes in along. */
  rest: number;
  closedIn: number;
}) {
  const shape = createMemo(() => cellShape(props.cell.width / MICRO));
  const view = createMemo(() => {
    const [span, rest, closedIn] = [props.span / MICRO, props.rest / MICRO, props.closedIn / MICRO];
    const centre = goingInOn(shape().into, shape().nucleus.centre, span, rest, closedIn);
    return windowOn(span, centre, props.width, props.height);
  });
  const px = (pixels: number) => pixels * view().perPixel;
  const onScreen = () => props.cell.width / MICRO / view().perPixel;
  const drawn = () => showsAt(onScreen(), CELL_SHOWS.from, CELL_SHOWS.fully);
  const shorter = () => Math.min(props.width, props.height);
  const nameSize = () => px(Math.min(NAME_PX, 0.028 * shorter()));
  /** The reticulum's name, whole or broken at the space nearest its middle. */
  const reticulum = () => {
    const name = props.cell.names.reticulum;
    const spaces = [...name.matchAll(/ /g)].map((space) => space.index);
    if (shorter() >= TWO_LINES_UNDER || spaces.length === 0) return [name];
    const cut = spaces.reduce((best, space) => (Math.abs(space - name.length / 2) < Math.abs(best - name.length / 2) ? space : best));
    return [name.slice(0, cut), name.slice(cut + 1)];
  };
  const entry = () => {
    const { before, flat, after } = shape().entry;
    return `${curvePath(before)}L${fixed(flat[1].x)} ${fixed(flat[1].y)}${curvePath(after, true)}`;
  };

  return (
    <svg
      class="way-drawing"
      viewBox={`${view().x} ${view().y} ${view().width} ${view().height}`}
      data-drawn={drawn().toFixed(3)}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="way-glow">
          <stop offset="0" stop-color="var(--gold)" stop-opacity="0.2" />
          <stop offset="1" stop-color="var(--gold)" stop-opacity="0.07" />
        </radialGradient>
        <radialGradient id="way-next-door" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={shape().wallsEnd}>
          <stop offset="0.42" stop-color="var(--ink-dim)" stop-opacity="0.55" />
          <stop offset="1" stop-color="var(--ink-dim)" stop-opacity="0" />
        </radialGradient>
      </defs>
      {/* Many cells, none of them told apart. */}
      <rect class="way-glow" x={view().x} y={view().y} width={view().width} height={view().height} fill="url(#way-glow)" opacity={1 - 0.75 * drawn()} />
      <g opacity={drawn()} fill="none">
        <For each={shape().walls}>
          {([from, to]) => (
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="url(#way-next-door)" stroke-width={px(LINE.nextDoor)} />
          )}
        </For>
        <polygon
          data-measure="cell"
          points={shape()
            .outline.map((corner) => `${fixed(corner.x)},${fixed(corner.y)}`)
            .join(' ')}
          fill="var(--gold)"
          fill-opacity="0.05"
          stroke="var(--ink)"
          stroke-opacity="0.8"
          stroke-width={px(LINE.wall)}
          stroke-linejoin="round"
        />
        <circle
          cx={shape().nucleus.centre.x}
          cy={shape().nucleus.centre.y}
          r={shape().nucleus.radius}
          fill="var(--ink-dim)"
          fill-opacity="0.12"
          stroke="var(--ink-dim)"
          stroke-width={px(LINE.nucleus)}
        />
        <g class="way-reticulum" stroke="var(--gold)" stroke-width={px(LINE.reticulum)} stroke-linecap="round">
          <For each={shape().arcs}>{(arc) => <path d={arcPath(shape().nucleus.centre, arc.radius, arc.from, arc.to)} />}</For>
          <For each={shape().strands}>{(strand) => <path d={curvePath(strand)} />}</For>
          <path data-measure="strand" d={entry()} />
        </g>
      </g>
      <g class="way-names" opacity={showsAt(onScreen() / shorter(), NAMES_SHOW.from, NAMES_SHOW.fully)} font-size={nameSize()} text-anchor="middle">
        <text x={shape().names.nucleus.x} y={shape().names.nucleus.y} dy="0.35em" fill="var(--ink-dim)">
          {props.cell.names.nucleus}
        </text>
        <text y={shape().names.reticulum.y} fill="var(--gold)">
          <For each={reticulum()}>
            {(line, index) => (
              <tspan x={shape().names.reticulum.x} dy={index() === 0 ? (reticulum().length > 1 ? '-0.6em' : 0) : '1.25em'}>
                {line}
              </tspan>
            )}
          </For>
        </text>
      </g>
    </svg>
  );
}
