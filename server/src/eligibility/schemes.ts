import { z } from 'zod';
import { loadData } from '../lib/data';
import { PROFILE_FIELDS } from '../profile';

const Scalar = z.union([z.string(), z.number(), z.boolean()]);

const ConditionSchema = z.object({
  field: z.enum(PROFILE_FIELDS),
  op: z.enum(['eq', 'in', 'gte', 'lte', 'gt', 'lt', 'between']),
  value: z.union([Scalar, z.array(Scalar)]),
});
export type Condition = z.infer<typeof ConditionSchema>;

export type RuleNode = Condition | { all: RuleNode[] } | { any: RuleNode[] };
const RuleNodeSchema: z.ZodType<RuleNode> = z.lazy(() =>
  z.union([
    ConditionSchema,
    z.object({ all: z.array(RuleNodeSchema).min(1) }),
    z.object({ any: z.array(RuleNodeSchema).min(1) }),
  ]),
);

const ExclusionSchema = ConditionSchema.extend({
  reasonKey: z.string(),
  /** Soft exclusions are applied only when the field is known; never asked. */
  soft: z.boolean().optional(),
});
export type Exclusion = z.infer<typeof ExclusionSchema>;

const FacetSchema = z.object({
  verified: z.boolean(),
  partial: z.boolean().optional(),
  note: z.string(),
});

export const SchemeSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  icon: z.string(),
  nameKey: z.string(),
  benefitKey: z.string(),
  en: z.object({ name: z.string(), benefit: z.string() }),
  eligibility: RuleNodeSchema,
  exclusions: z.array(ExclusionSchema),
  noteKeys: z.array(z.string()),
  formFields: z.array(z.enum(PROFILE_FIELDS)).min(1),
  documents: z.array(z.string()).min(1),
  sources: z.array(z.string().url()).min(1),
  verified: z.boolean(),
  verification: z.object({
    eligibility: FacetSchema,
    benefit: FacetSchema,
    documents: FacetSchema,
  }),
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type Scheme = z.infer<typeof SchemeSchema>;

const FileSchema = z.object({ schemes: z.array(SchemeSchema).min(1) });

let cached: Scheme[] | null = null;

/** Loads and validates server/data/schemes.json (throws on invalid data). */
export function getSchemes(): Scheme[] {
  if (!cached) cached = FileSchema.parse(loadData('schemes.json')).schemes;
  return cached;
}

export function getScheme(id: string): Scheme | undefined {
  return getSchemes().find((s) => s.id === id);
}
