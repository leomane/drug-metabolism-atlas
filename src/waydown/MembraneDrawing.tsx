import { createMemo } from 'solid-js';
import { passed } from './course';
import { fixed, goingInOn, membraneShape, showsAt, windowOn } from './drawings';
import { SUNK } from './waydown';

const NANO = 1e-9;
/** Lines keep their width on screen whatever the scale: these are CSS pixels. */
const LINE = { far: 1.25, layer: 1, tail: 1, enzyme: 1.25, anchor: 1.5 } as const;
/**
 * What is drawn depends on how big it is on screen, in CSS pixels. From far
 * out the membrane is a line. Nearer, it has a thickness. Nearer still, its
 * lipids can be told apart.
 */
const SHOWS = {
  thickness: { from: 2, fully: 7 },
  lipids: { from: 3, fully: 8 },
  enzyme: { from: 3, fully: 10 },
  sides: { from: 30, fully: 48 },
  enzymeName: { from: 48, fully: 80 },
} as const;
const NAME_PX = 11;

/**
 * The third stop: the membrane of the reticulum, with the enzyme on it,
 * drawn.
 *
 * Two sizes are to scale, and the page says so beside the picture: the
 * membrane's thickness and the enzyme's width. The enzyme is a plain disc
 * and its anchor a dashed line. The lipids are a sketch: how many there are
 * and how far apart they stand is drawing, not measurement.
 *
 * The drawing is made in nanometres with the cytosol up, and shown through a
 * window whose width the way down sets (`span`, in metres across the shorter
 * side of the picture).
 *
 * It opens on what the cell's drawing closed on: one level line through the
 * middle of the picture. Going on in, toward the enzyme, the drawing lets go
 * of the membrane and keeps only the disc, and the crystal's picture takes
 * over from the disc alone. The crystal is therefore never seen lying on a
 * membrane, which would say which way up the enzyme sits, and nothing the
 * atlas has read says that.
 */
export default function MembraneDrawing(props: {
  /** The membrane's thickness and the enzyme's width, in metres, and the names written in the drawing. */
  membrane: { bilayer: number; enzyme: number; names: { enzyme: string; cytosol: string; lumen: string } };
  /** Metres across the shorter side of the picture. */
  span: number;
  /** The picture's size in CSS pixels. */
  width: number;
  height: number;
  /** The span at and above which the membrane is a line through the middle, and the span the stop rests at. */
  far: number;
  rest: number;
  /** Going on in: the span at which the drawing starts to let go of the membrane, and the span by which only the enzyme is left, in the middle. */
  lettingGo: number;
  enzymeOnly: number;
}) {
  const shape = createMemo(() => membraneShape(props.membrane.bilayer / NANO, props.membrane.enzyme / NANO, SUNK / NANO));
  const view = createMemo(() => {
    const span = props.span / NANO;
    const centre =
      props.span >= props.rest
        ? goingInOn(shape().middle, { x: 0, y: 0 }, span, props.far / NANO, props.rest / NANO)
        : goingInOn(shape().enzyme.centre, shape().middle, span, props.rest / NANO, props.enzymeOnly / NANO);
    return windowOn(span, centre, props.width, props.height);
  });
  const px = (pixels: number) => pixels * view().perPixel;
  const onScreen = (size: number) => size / view().perPixel;
  const shows = (size: number, { from, fully }: { from: number; fully: number }) => showsAt(onScreen(size), from, fully);

  /** How much of the membrane the drawing still holds: all of it until the view closes on the enzyme. */
  const held = () => 1 - passed(props.span, props.lettingGo, props.enzymeOnly);
  const thick = () => shows(2 * shape().heads, SHOWS.thickness);
  const lipids = () => shows(shape().spacing, SHOWS.lipids);
  const nameSize = () => px(Math.min(NAME_PX, 0.028 * Math.min(props.width, props.height)));

  /** One lipid of each layer: a head group on its plane and two tails toward the middle. The pattern repeats it along the membrane. */
  const lipidPair = () => {
    const { heads, spacing, headRadius } = shape();
    const [left, right] = [spacing * 0.36, spacing * 0.64];
    const reach = heads * 0.08;
    const tails = [-1, 1]
      .map((side) =>
        [left, right]
          .map((x, bend) => {
            const from = side * (heads - headRadius);
            const lean = (bend === 0 ? -1 : 1) * spacing * 0.05;
            return `M${fixed(x)} ${fixed(from)}Q${fixed(x + lean)} ${fixed((from + side * reach) / 2)} ${fixed(x)} ${fixed(side * reach)}`;
          })
          .join(''),
      )
      .join('');
    return { tails, headRadius, x: spacing / 2 };
  };

  return (
    <svg class="way-drawing" viewBox={`${view().x} ${view().y} ${view().width} ${view().height}`} data-held={held().toFixed(3)} aria-hidden="true">
      <defs>
        <pattern id="way-lipids" patternUnits="userSpaceOnUse" x="0" y={-shape().heads * 1.25} width={shape().spacing} height={shape().heads * 2.5}>
          <g transform={`translate(0 ${shape().heads * 1.25})`}>
            <path d={lipidPair().tails} fill="none" stroke="var(--gold)" stroke-opacity="0.5" stroke-width={px(LINE.tail)} stroke-linecap="round" />
            <circle cx={lipidPair().x} cy={-shape().heads} r={lipidPair().headRadius} fill="var(--gold)" fill-opacity="0.8" />
            <circle cx={lipidPair().x} cy={shape().heads} r={lipidPair().headRadius} fill="var(--gold)" fill-opacity="0.8" />
          </g>
        </pattern>
      </defs>
      <g class="way-membrane" opacity={held()}>
        {/* From far out: the line the cell's drawing closed on. */}
        <line
          x1={view().x}
          x2={view().x + view().width}
          y1="0"
          y2="0"
          stroke="var(--gold)"
          stroke-width={px(LINE.far)}
          opacity={1 - thick()}
        />
        {/* Nearer: it has two sides. The box between them is what the scale is checked against. */}
        <g opacity={thick() * (1 - lipids())}>
          <rect x={view().x} y={-shape().heads} width={view().width} height={2 * shape().heads} fill="var(--gold)" fill-opacity="0.12" />
          <path
            d={`M${view().x} ${-shape().heads}h${view().width}M${view().x} ${shape().heads}h${view().width}`}
            stroke="var(--gold)"
            stroke-width={px(LINE.layer)}
          />
        </g>
        {/* Nearest: its lipids, head groups out and tails in. */}
        <rect
          x={view().x}
          y={-shape().heads * 1.25}
          width={view().width}
          height={shape().heads * 2.5}
          fill="url(#way-lipids)"
          opacity={lipids()}
          visibility={lipids() > 0 ? 'visible' : 'hidden'}
        />
        <rect data-measure="bilayer" x={-shape().spacing / 2} y={-shape().heads} width={shape().spacing} height={2 * shape().heads} fill="none" />
        <line
          x1={shape().anchor[0].x}
          y1={shape().anchor[0].y}
          x2={shape().anchor[1].x}
          y2={shape().anchor[1].y}
          stroke="var(--gold)"
          stroke-width={px(LINE.anchor)}
          stroke-dasharray={`${px(4)} ${px(3)}`}
          opacity={lipids()}
        />
      </g>
      <g opacity={shows(2 * shape().enzyme.radius, SHOWS.enzyme)}>
        {/* The page's own dark first, so the lipids it is sunk among do not show through it. */}
        <circle cx={shape().enzyme.centre.x} cy={shape().enzyme.centre.y} r={shape().enzyme.radius} fill="var(--bg)" opacity={held()} />
        <circle
          data-measure="enzyme"
          cx={shape().enzyme.centre.x}
          cy={shape().enzyme.centre.y}
          r={shape().enzyme.radius}
          fill="var(--gold)"
          fill-opacity="0.16"
          stroke="var(--gold)"
          stroke-width={px(LINE.enzyme)}
        />
      </g>
      <g class="way-names" font-size={nameSize()} text-anchor="middle">
        <text x={shape().names.enzyme.x} y={shape().names.enzyme.y} dy="0.35em" fill="var(--ink)" opacity={held() * shows(2 * shape().enzyme.radius, SHOWS.enzymeName)}>
          {props.membrane.names.enzyme}
        </text>
        <g fill="var(--ink-dim)" opacity={held() * shows(2 * shape().heads, SHOWS.sides)}>
          <text x={shape().names.cytosol.x} y={shape().names.cytosol.y} dy="0.35em">
            {props.membrane.names.cytosol}
          </text>
          <text x={shape().names.lumen.x} y={shape().names.lumen.y} dy="0.35em">
            {props.membrane.names.lumen}
          </text>
        </g>
      </g>
    </svg>
  );
}
