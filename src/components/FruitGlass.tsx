/** Verre dessiné aux couleurs des fruits d'une boisson (utilisé tant qu'aucune photo n'est ajoutée). */
const FRUIT_COLORS: [RegExp, string][] = [
  [/mangue/i, "#ffae1a"], [/ananas/i, "#f8d23c"], [/banane/i, "#f5e58a"], [/papaye/i, "#ff8640"],
  [/goyave/i, "#f2859c"], [/passion/i, "#f5a524"], [/corossol/i, "#e9f0d6"], [/past[eè]que/i, "#ff5268"],
  [/melon/i, "#ffbe7d"], [/citron/i, "#cfe24a"], [/orange/i, "#ff9419"], [/fraise/i, "#e7334d"],
  [/kiwi/i, "#86bf3f"], [/pomme/i, "#bcd96b"], [/poire/i, "#dfe48c"], [/bissap|hibiscus/i, "#9b1b3d"],
  [/baobab/i, "#efe3c8"], [/coco/i, "#efe7d8"], [/spiruline|moringa/i, "#1f7a5a"], [/cacahu[eè]te|arachide/i, "#b37a46"],
  [/avoine/i, "#d8c296"], [/chia/i, "#4a4a48"], [/gingembre/i, "#e2bf86"], [/miel/i, "#e9a12a"],
  [/chocolat/i, "#5a3220"], [/oreo|biscuit/i, "#2a2a2a"], [/cr[eè]me glac[eé]e/i, "#faf3e6"], [/\blait\b/i, "#fbf7ef"],
];

export function fruitColors(text: string | null | undefined) {
  if (!text) return [];
  const found: { at: number; color: string }[] = [];
  for (const [re, color] of FRUIT_COLORS) {
    const m = re.exec(text);
    if (m && !found.some((f) => f.color === color)) found.push({ at: m.index, color });
  }
  return found.sort((a, b) => a.at - b.at).slice(0, 4).map((f) => f.color);
}

export function FruitGlass({ colors, className = "" }: { colors: string[]; className?: string }) {
  const w = 100, h = 135, top = 22, fill = 32, bot = 130;
  const cup = `M14 ${top} L86 ${top} L76 ${bot} Q75 ${h} 66 ${h} L34 ${h} Q25 ${h} 24 ${bot} Z`;
  const band = (h - fill) / colors.length;
  const id = `fg-${colors.join("").replace(/#/g, "")}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} aria-hidden="true">
      <defs><clipPath id={id}><path d={cup} /></clipPath></defs>
      <rect x="52" y="0" width="7" height="74" rx="3" fill="#6a3fa3" transform="rotate(14 55 40)" />
      <g clipPath={`url(#${id})`}>
        <rect width={w} height={h} fill="#ffffffcc" />
        {colors.map((c, i) => <rect key={i} x="0" y={fill + band * i} width={w} height={band + 1} fill={c} />)}
        <rect x="22" y={fill} width="7" height={(h - fill) * 0.75} fill="#ffffff66" />
      </g>
      <path d={cup} fill="none" stroke="#14281f" strokeOpacity=".2" strokeWidth="2" />
    </svg>
  );
}
