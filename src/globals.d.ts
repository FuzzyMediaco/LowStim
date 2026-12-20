import type {LegacyScene, Level} from "./engine/schema"
import type {Candidate, Net} from "./input/vision"

declare global {
  const Catalog: {
    families: readonly string[]
    variantsPerFamily: number
    raster(id: number): Uint8Array | null
    familyFor(text: string): string | null
    blockId(family: string, variant?: number): number | null
    block(id: number): {id:number; family:string; group:string; variant:number} | null
    draw(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, size: number): void
  }
  const Forge: {
    classify(strokes: [number,number][][]): Candidate[]
    sketchLabel(strokes: [number,number][][]): string
    recipe(idea: string, sketch: string, prior: LegacyScene | null, options: {level?: Level;seed?:number;plan?:unknown}): LegacyScene
    validPlan(plan: unknown): boolean
    remember(idea: string, sketch: string, recipe: LegacyScene): void
  }
  var LOWSTIM_VISION: Net | undefined
  var LOWSTIM_GLYPHS: Net | undefined
}
