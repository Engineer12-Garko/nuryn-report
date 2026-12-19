import artwork23 from "../assets/sheet-artwork.svg?raw";
import artwork18 from "../assets/sheet-artwork-18.svg?raw";
import { geometry18, geometry23, type Geometry } from "../layout/geometry";
import { SUBJECTS } from "./subjects";

export type TemplateId = "23-subjects" | "18-subjects";

export const DEFAULT_TEMPLATE_ID: TemplateId = "23-subjects";

/**
 * Exact printed subject spelling from the 18-subject CorelDRAW PDF so the
 * accessible labels, stored records, and artwork rows match 1-to-1.
 */
export const SUBJECTS_18 = [
  "Mathematics/Numeracy",
  "English Lan./Litercy",
  "Basic Sciene",
  "Social Studies",
  "Civic Education",
  "Computer Studies",
  "Agric Science",
  "Physical Health Education",
  "Craetive Art",
  "Religion/Moral Instruction",
  "Hausa Language",
  "Hand Writing",
  "Spelling / Vocabulary",
  "Verbal Reasoning",
  "Quantitative Reasoning",
  "Composition",
  "Phonetics",
  "Grammar",
] as const;

export type SheetTemplate = {
  id: TemplateId;
  name: string;
  shortLabel: string;
  subjects: readonly string[];
  subjectCount: number;
  aggregateMax: number;
  geometry: Geometry;
  artwork: string;
};

function defineTemplate(input: {
  id: TemplateId;
  name: string;
  shortLabel: string;
  subjects: readonly string[];
  geometry: Geometry;
  artwork: string;
}): SheetTemplate {
  return {
    ...input,
    subjectCount: input.subjects.length,
    aggregateMax: input.subjects.length * 100,
  };
}

export const TEMPLATES: readonly SheetTemplate[] = [
  defineTemplate({
    id: "23-subjects",
    name: "23 subjects",
    shortLabel: "23 subj",
    subjects: SUBJECTS,
    geometry: geometry23,
    artwork: artwork23,
  }),
  defineTemplate({
    id: "18-subjects",
    name: "18 subjects",
    shortLabel: "18 subj",
    subjects: SUBJECTS_18,
    geometry: geometry18,
    artwork: artwork18,
  }),
];

export const TEMPLATES_BY_ID: Record<TemplateId, SheetTemplate> = Object.fromEntries(
  TEMPLATES.map((template) => [template.id, template]),
) as Record<TemplateId, SheetTemplate>;

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && value in TEMPLATES_BY_ID;
}

export function resolveTemplateId(value: unknown): TemplateId {
  return isTemplateId(value) ? value : DEFAULT_TEMPLATE_ID;
}

export function getTemplate(id?: unknown): SheetTemplate {
  return TEMPLATES_BY_ID[resolveTemplateId(id)];
}
