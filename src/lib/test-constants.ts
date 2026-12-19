import type { SubjectSlug } from '#lib/constants.js';

export const PLAN_METRICS = [
	{ key: 'total_questions', label: 'Total questions', target: 'target_total_questions', actual: 'num_questions', direction: 'higher', unit: '' },
	{ key: 'score', label: 'Score', target: 'target_score', actual: 'total_score', direction: 'higher', unit: '' },
	{ key: 'time_chemistry', label: 'Chemistry time', target: 'target_time_chemistry', actual: 'time_chemistry', direction: 'lower', unit: ' min' },
	{ key: 'time_physics', label: 'Physics time', target: 'target_time_physics', actual: 'time_physics', direction: 'lower', unit: ' min' },
	{ key: 'time_math', label: 'Maths time', target: 'target_time_math', actual: 'time_math', direction: 'lower', unit: ' min' },
	{ key: 'questions_chemistry', label: 'Chemistry questions', target: 'target_questions_chemistry', actual: 'questions_attempted_chemistry', direction: 'higher', unit: '' },
	{ key: 'questions_physics', label: 'Physics questions', target: 'target_questions_physics', actual: 'questions_attempted_physics', direction: 'higher', unit: '' },
	{ key: 'questions_math', label: 'Maths questions', target: 'target_questions_math', actual: 'questions_attempted_math', direction: 'higher', unit: '' }
] as const;

export const SUBJECT_TEST_FIELDS: Record<
	SubjectSlug,
	{
		label: string;
		time: 'time_chemistry' | 'time_physics' | 'time_math';
		attempted: 'questions_attempted_chemistry' | 'questions_attempted_physics' | 'questions_attempted_math';
		errors: 'error_count_chemistry' | 'error_count_physics' | 'error_count_mathematics';
		targetTime: 'target_time_chemistry' | 'target_time_physics' | 'target_time_math';
		targetQuestions: 'target_questions_chemistry' | 'target_questions_physics' | 'target_questions_math';
	}
> = {
	chem: { label: 'Chemistry', time: 'time_chemistry', attempted: 'questions_attempted_chemistry', errors: 'error_count_chemistry', targetTime: 'target_time_chemistry', targetQuestions: 'target_questions_chemistry' },
	phy: { label: 'Physics', time: 'time_physics', attempted: 'questions_attempted_physics', errors: 'error_count_physics', targetTime: 'target_time_physics', targetQuestions: 'target_questions_physics' },
	math: { label: 'Maths', time: 'time_math', attempted: 'questions_attempted_math', errors: 'error_count_mathematics', targetTime: 'target_time_math', targetQuestions: 'target_questions_math' }
};

export const INSIGHT_THRESHOLDS = {
	weakestCount: 5,
	weakChapterMinAttempted: 2,
	recurringErrorRate: 0.4,
	recurringTests: 2,
	recentTests: 3,
	avoidedShare: 0.5,
	improvedErrorRateDelta: 0.2,
	revisePriorityCompletion: 0.5,
	takeawayMin: 3,
	takeawayMax: 5
} as const;

export const ANALYTICS_DEFAULTS = {
	total_questions_attempted: 0,
	total_score: 0,
	time_chemistry: 0,
	time_physics: 0,
	time_math: 0,
	questions_attempted_chemistry: 0,
	questions_attempted_physics: 0,
	questions_attempted_math: 0,
	total_errors: 0,
	error_count_physics: 0,
	error_count_chemistry: 0,
	error_count_mathematics: 0
} as const;

export const PLAN_DEFAULTS = {
	target_total_questions: null,
	target_score: null,
	target_time_chemistry: null,
	target_time_physics: null,
	target_time_math: null,
	target_questions_chemistry: null,
	target_questions_physics: null,
	target_questions_math: null,
	target_chapters_math: [] as string[]
} as const;
