export interface SvgValidationResult {
  ok: boolean;
  svg: string | null;
  errors: string[];
  warnings: string[];
}

export function validateBlueprintSvg(rawSvg: string): SvgValidationResult;
export function sanitizeBlueprintSvg(rawSvg: string): string | null;
