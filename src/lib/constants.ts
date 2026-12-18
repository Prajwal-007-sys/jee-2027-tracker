export const STATUS_OPTIONS = [
	{ value: 'not_started', label: 'Not started' },
	{ value: 'in_progress', label: 'In progress' },
	{ value: 'done', label: 'Done' }
] as const;

export const PRIORITY_OPTIONS = [
	{ value: 'high', label: 'High' },
	{ value: 'medium', label: 'Medium' },
	{ value: 'low', label: 'Low' }
] as const;

export type Status = (typeof STATUS_OPTIONS)[number]['value'];
export type Priority = (typeof PRIORITY_OPTIONS)[number]['value'];
export type SubjectSlug = 'math' | 'phy' | 'chem';

export const SUBJECT_ORDER: SubjectSlug[] = ['math', 'phy', 'chem'];

export const SUBJECTS: Record<SubjectSlug, { label: string; shortLabel: string }> = {
	math: { label: 'Mathematics', shortLabel: 'Maths' },
	phy: { label: 'Physics', shortLabel: 'Physics' },
	chem: { label: 'Chemistry', shortLabel: 'Chemistry' }
};

export function isPriority(value: unknown): value is Priority {
	return PRIORITY_OPTIONS.some((option) => option.value === value);
}

export function isStatus(value: unknown): value is Status {
	return STATUS_OPTIONS.some((option) => option.value === value);
}

export function priorityLabel(value: Priority | null | undefined): string {
	return PRIORITY_OPTIONS.find((option) => option.value === value)?.label ?? 'Not set';
}

export function statusLabel(value: Status): string {
	return STATUS_OPTIONS.find((option) => option.value === value)?.label ?? 'Not started';
}
