import { DOUGH_SHAPE_TARGET_REGISTRY, type DoughShapeTargetId } from "../doughShapeTarget";
import { PAN_PROFILE_IDS, type PanProfile, type PanProfileId, type PanProfileValidationIssue } from "./types";

export type PanProfileRegistryInput = unknown;

const knownProfileIds = new Set<string>(PAN_PROFILE_IDS);
const knownShapeTargetIds = new Set<string>(Object.keys(DOUGH_SHAPE_TARGET_REGISTRY));
const knownVessels = new Set(["none", "sheet", "pan", "round-pan", "steel-pan"]);
const knownDepths = new Set(["none", "shallow", "deep"]);
const canonicalSemantics: Readonly<Record<PanProfileId, { readonly vessel: string; readonly depth: string }>> = {
  "legacy-round": { vessel: "none", depth: "none" },
  tray: { vessel: "sheet", depth: "shallow" },
  pan: { vessel: "pan", depth: "shallow" },
  "shallow-pan": { vessel: "round-pan", depth: "shallow" },
  "deep-pan": { vessel: "round-pan", depth: "deep" },
  "steel-pan": { vessel: "steel-pan", depth: "shallow" },
};
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export function validatePanProfileRegistry(registry: PanProfileRegistryInput): readonly PanProfileValidationIssue[] {
  const issues: PanProfileValidationIssue[] = [];
  if (!isRecord(registry)) return [{ code: "INVALID_REGISTRY", profileId: "<registry>", detail: "registry must be an object" }];
  const seenIds = new Set<string>();

  for (const id of PAN_PROFILE_IDS) {
    if (!Object.prototype.hasOwnProperty.call(registry, id)) issues.push({ code: "MISSING_PROFILE", profileId: id, detail: `registry is missing ${id}` });
  }

  for (const [key, value] of Object.entries(registry)) {
    if (!isRecord(value)) {
      issues.push({ code: "INVALID_FIELD", profileId: key, detail: "profile must be an object" });
      continue;
    }
    const profile = value;
    const hasValidId = typeof profile.id === "string";
    const id = hasValidId ? profile.id as string : key;
    if (!hasValidId) issues.push({ code: "INVALID_FIELD", profileId: key, detail: "id must be a string" });
    if (!knownProfileIds.has(key) || !knownProfileIds.has(id)) issues.push({ code: "UNKNOWN_PROFILE", profileId: id, detail: `unknown profile key/id ${key}/${id}` });
    if (seenIds.has(id)) issues.push({ code: "DUPLICATE_PROFILE_ID", profileId: id, detail: `profile id ${id} occurs more than once` });
    seenIds.add(id);
    if (key !== id) issues.push({ code: "ID_KEY_MISMATCH", profileId: id, detail: `key ${key} does not match id ${id}` });
    if (typeof profile.vessel !== "string" || !knownVessels.has(profile.vessel) || typeof profile.depth !== "string" || !knownDepths.has(profile.depth) || typeof profile.directHeatContact !== "boolean") {
      issues.push({ code: "INVALID_FIELD", profileId: id, detail: "vessel, depth or directHeatContact is invalid" });
    }
    if (knownProfileIds.has(id)) {
      const expected = canonicalSemantics[id as PanProfileId];
      if (profile.vessel !== expected.vessel || profile.depth !== expected.depth) {
        issues.push({ code: "INVALID_PROFILE_SEMANTICS", profileId: id, detail: `${id} requires vessel=${expected.vessel}, depth=${expected.depth}` });
      }
    }
    const compatible = Array.isArray(profile.compatibleDoughShapeTargetIds) ? profile.compatibleDoughShapeTargetIds : null;
    if (!compatible) {
      issues.push({ code: "INVALID_FIELD", profileId: id, detail: "compatibleDoughShapeTargetIds must be an array" });
      continue;
    }
    if (compatible.length === 0) issues.push({ code: "EMPTY_COMPATIBILITY", profileId: id, detail: "at least one shape target is required" });
    const shapes = new Set<DoughShapeTargetId>();
    for (const targetId of compatible) {
      if (typeof targetId !== "string") {
        issues.push({ code: "INVALID_FIELD", profileId: id, detail: "shape target ids must be strings" });
        continue;
      }
      if (shapes.has(targetId as DoughShapeTargetId)) issues.push({ code: "DUPLICATE_SHAPE_TARGET", profileId: id, detail: `${targetId} occurs more than once` });
      shapes.add(targetId as DoughShapeTargetId);
      if (!knownShapeTargetIds.has(targetId)) issues.push({ code: "UNKNOWN_SHAPE_TARGET", profileId: id, detail: `unknown target ${targetId}` });
    }
    const defaultId = profile.defaultDoughShapeTargetId;
    if (typeof defaultId !== "string" || !knownShapeTargetIds.has(defaultId)) {
      const label = typeof defaultId === "string" ? defaultId : `<${typeof defaultId}>`;
      issues.push({ code: "UNKNOWN_DEFAULT_SHAPE_TARGET", profileId: id, detail: `unknown default target ${label}` });
    }
    if (typeof defaultId === "string" && !shapes.has(defaultId as DoughShapeTargetId)) issues.push({ code: "DEFAULT_NOT_COMPATIBLE", profileId: id, detail: `${defaultId} is not compatible` });
    if (profile.vessel === "none" && profile.depth !== "none") issues.push({ code: "INVALID_DEPTH", profileId: id, detail: `${profile.vessel} must have depth none` });
    if ((profile.vessel === "sheet" || profile.vessel === "pan" || profile.vessel === "round-pan" || profile.vessel === "steel-pan") && profile.depth === "none") issues.push({ code: "INVALID_DEPTH", profileId: id, detail: `${profile.vessel} must declare depth` });
  }
  return issues;
}

export function isValidPanProfileRegistry(registry: PanProfileRegistryInput): registry is Readonly<Record<PanProfileId, PanProfile>> {
  return validatePanProfileRegistry(registry).length === 0;
}
