import { ViewTransition } from "react";
import { SCENES, type Scene } from "@/lib/domain/catalog";
import { coverTitle } from "@/lib/domain/text";

/** Bìa truyện: tranh giấy cắt cộng tên truyện tự chia dòng. morph: bìa bay sang trang truyện, chỉ khi link có transitionTypes mo-sach. */
export function Cover({ title, scene, morph, width }: { title: string; scene: Scene; morph?: string; width?: string }) {
  const { lines, size } = coverTitle(title || "Tên truyện");
  const svg = (
    <svg className="cv" viewBox="0 0 300 420" role="img" aria-label={`Bìa truyện ${title}`} style={width ? { width } : undefined}>
      <image href={`/art/${scene}.svg`} width="300" height="420" />
      <g fontFamily="var(--disp)" fontWeight="800" fontSize={size} fill={SCENES[scene].ink}>
        {lines.map((l, i) => <text key={i} x="20" y={18 + size * 0.84 + i * size * 1.12}>{l}</text>)}
      </g>
      <path d="M0 0h9v420H0z" fill="#fff" opacity=".16" /><path d="M9 0h2v420H9z" fill="#000" opacity=".15" />
    </svg>
  );
  return morph ? <ViewTransition name={`bia-${morph}`} share={{ "mo-sach": "bia", default: "none" }} default="none">{svg}</ViewTransition> : svg;
}
