/* Enfeites de prateleira na identidade do Papiro: planta de papiro, rolos, pirâmide e livros deitados.
   São só decoração, por isso ficam escondidos dos leitores de tela. */
const NILO = "#1f5c4a", ARGILA = "#a8482a", OURO = "#c9962b", PAPEL = "#faf5e9", PAPEL2 = "#f1e8d0",
  TINTA = "#2b2118", LAZURITA = "#2f4f8f", JUNCO = "#5f7f4a";

// Haste com a copa em leque da planta de papiro.
function Stalk({ x, y, lean }: { x: number; y: number; lean: number }) {
  return (
    <g>
      <path d={`M68 150 Q ${68 + lean / 3} ${(150 + y) / 2} ${x} ${y}`} stroke={JUNCO} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[-80, -55, -30, -8, 14, 36, 60, 82].map((a) => (
        <path key={a} d={`M${x} ${y} q ${Math.sin((a * Math.PI) / 180) * 14} ${-Math.cos((a * Math.PI) / 180) * 26} ${Math.sin((a * Math.PI) / 180) * 26} ${-Math.cos((a * Math.PI) / 180) * 20}`}
          stroke={NILO} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      ))}
      <circle cx={x} cy={y} r="3" fill={OURO} />
    </g>
  );
}

const Vase = () => (
  <>
    <Stalk x={40} y={68} lean={-26} />
    <Stalk x={72} y={36} lean={4} />
    <Stalk x={100} y={76} lean={30} />
    <path d="M50 142h36l-3 8c12 8 16 20 12 32-2 8-7 15-11 22H52c-4-7-9-14-11-22-4-12 0-24 12-32z" fill={ARGILA} />
    <path d="M42 170h52v9H42z" fill={OURO} />
    <path d="M46 174.5l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3" stroke={TINTA} strokeWidth="1.2" fill="none" />
  </>
);

// Rolo visto de lado: o mesmo do logotipo, deitado.
function Scroll({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g stroke={OURO} strokeWidth="2.5">
      <rect x={x} y={y} width={w} height="30" fill={PAPEL2} />
      <ellipse cx={x} cy={y + 15} rx="8" ry="15" fill={PAPEL} />
      <ellipse cx={x} cy={y + 15} rx="3" ry="6" fill="none" />
      <ellipse cx={x + w} cy={y + 15} rx="8" ry="15" fill={PAPEL2} />
      <rect x={x + w / 2 - 6} y={y} width="12" height="30" fill={ARGILA} stroke="none" />
    </g>
  );
}

const Scrolls = () => (
  <>
    <Scroll x={24} y={172} w={42} />
    <Scroll x={76} y={172} w={38} />
    <Scroll x={46} y={141} w={46} />
  </>
);

const Pyramid = () => (
  <>
    <circle cx="96" cy="112" r="15" fill={OURO} />
    <path d="M68 118 122 196H14z" fill={PAPEL2} stroke={OURO} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M68 118 122 196H68z" fill={OURO} opacity=".55" />
    <path d="M44 152h48M29 174h78" stroke={OURO} strokeWidth="1.5" />
    <rect x="10" y="196" width="116" height="8" rx="2" fill={NILO} />
  </>
);

const Stack = () => (
  <>
    {[
      { y: 184, x: 18, w: 100, c: NILO },
      { y: 164, x: 26, w: 90, c: ARGILA },
      { y: 144, x: 22, w: 86, c: LAZURITA },
    ].map((b) => (
      <g key={b.y}>
        <rect x={b.x} y={b.y} width={b.w} height="20" rx="3" fill={b.c} />
        <path d={`M${b.x + 14} ${b.y}v20M${b.x + 20} ${b.y}v20`} stroke={OURO} strokeWidth="2" />
        <rect x={b.x + b.w - 6} y={b.y + 3} width="6" height="14" fill={PAPEL2} />
      </g>
    ))}
    {/* ampulheta: o tempo de leitura */}
    <path d="M50 96h34M50 143h34" stroke={TINTA} strokeWidth="5" strokeLinecap="round" />
    <path d="M54 99c0 12 11 14 11 20s-11 9-11 21h26c0-12-11-15-11-21s11-8 11-20z" fill={PAPEL} stroke={OURO} strokeWidth="2.5" />
    <path d="M58 138c3-7 6-9 9-9s6 2 9 9z M62 108h10l-5 7z" fill={OURO} />
  </>
);

const PIECES = [Vase, Scrolls, Pyramid, Stack];

export function ShelfDecor({ index }: { index: number }) {
  const Piece = PIECES[index % PIECES.length];
  return (
    <li aria-hidden="true">
      <svg viewBox="0 0 136 204" className="shelf-decor" preserveAspectRatio="xMidYMax meet"><Piece /></svg>
    </li>
  );
}
