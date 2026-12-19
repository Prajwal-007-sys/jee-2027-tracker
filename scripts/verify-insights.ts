import { analyzeTest, getPlanVsActual, type InsightsData } from '../src/lib/insights.ts';
import type {
	ChapterRow,
	TestAnalyticsRow,
	TestChapterResultRow,
	TestPlanRow,
	TestRow
} from '../src/lib/db.types.ts';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
	}
}

const tests: TestRow[] = [
	{ id: 'test-1', user_id: 'u', name: 'Previous', num_questions: 20, time_minutes: 60, test_date: '2026-01-01', created_at: '2026-01-01T10:00:00Z', updated_at: '' },
	{ id: 'test-2', user_id: 'u', name: 'Latest', num_questions: 20, time_minutes: 60, test_date: '2026-01-08', created_at: '2026-01-08T10:00:00Z', updated_at: '' }
];

const chapters: ChapterRow[] = [
	{ user_id: 'u', key: 'math.1', subject: 'math', position: 0, name: 'Algebra', default_priority: 'high', priority_override: null, formulae_status: 'not_started', pyq_practice_status: 'not_started', errors_status: 'not_started', questions_given: 0, questions_attempted: 0, mistakes: 0, notes: null, is_custom: false, updated_at: '' },
	{ user_id: 'u', key: 'phy.1', subject: 'phy', position: 0, name: 'Removed candidate', default_priority: 'medium', priority_override: null, formulae_status: 'not_started', pyq_practice_status: 'not_started', errors_status: 'not_started', questions_given: 0, questions_attempted: 0, mistakes: 0, notes: null, is_custom: false, updated_at: '' }
];

const plans: TestPlanRow[] = [
	{ test_id: 'test-2', user_id: 'u', target_total_questions: 25, target_score: 10, target_time_chemistry: 10, target_time_physics: null, target_time_math: null, target_questions_chemistry: null, target_questions_physics: null, target_questions_math: 4, target_chapters_math: ['math.1'], updated_at: '' }
];

const analytics: TestAnalyticsRow[] = [
	{ test_id: 'test-1', user_id: 'u', total_questions_attempted: 5, total_score: 8, time_chemistry: 10, time_physics: 20, time_math: 20, questions_attempted_chemistry: 0, questions_attempted_physics: 0, questions_attempted_math: 5, total_errors: 3, error_count_physics: 0, error_count_chemistry: 0, error_count_mathematics: 3, updated_at: '' },
	{ test_id: 'test-2', user_id: 'u', total_questions_attempted: 5, total_score: 12, time_chemistry: 12, time_physics: 20, time_math: 25, questions_attempted_chemistry: 0, questions_attempted_physics: 0, questions_attempted_math: 5, total_errors: 2, error_count_physics: 0, error_count_chemistry: 0, error_count_mathematics: 2, updated_at: '' }
];

const results: TestChapterResultRow[] = [
	{ test_id: 'test-1', chapter_key: 'math.1', user_id: 'u', subject: 'math', errors: 3, not_attempted: 4, correct: 2, updated_at: '' },
	{ test_id: 'test-2', chapter_key: 'math.1', user_id: 'u', subject: 'math', errors: 2, not_attempted: 5, correct: 3, updated_at: '' },
	{ test_id: 'test-2', chapter_key: 'phy.99', user_id: 'u', subject: 'phy', errors: 0, not_attempted: 0, correct: 2, updated_at: '' }
];

const data: InsightsData = { tests, plans, analytics, results, chapters, topics: [], subtopics: [] };

function testPlanMath() {
	const result = getPlanVsActual(data, 'test-2');
	assertEqual([result.rows.length, result.met, result.total], [4, 2, 4], 'plan target count');
	assertEqual(
		result.rows.map(({ key, actual, diff, status }) => [key, actual, diff, status]),
		[
			['total_questions', 20, -5, 'Short by 5'],
			['score', 12, 2, 'Met, +2'],
			['time_chemistry', 12, 2, 'Over by 2 min'],
			['questions_math', 5, 1, 'Met, +1']
		],
		'plan actual rows'
	);
}

function testChapterMetricsAndComparisons() {
	const insight = analyzeTest(data, 'test-2');
	if (!insight) throw new Error('latest test insights missing');
	assertEqual(
		[
			insight.subjects.math.attempted,
			insight.subjects.math.accuracy,
			insight.subjects.math.attemptRate,
			insight.subjects.math.minutesPerAttempt,
			insight.scorePerAttempt
		],
		[5, 60, 50, 5, 2.4],
		'math subject metrics'
	);
	assertEqual(
		[insight.comparisonPrevious?.score?.value, insight.comparisonPrevious?.subjects.math.accuracy?.value],
		[4, 20],
		'previous-test deltas'
	);
	assertEqual(
		[
			insight.weakest[0]?.name,
			insight.avoided[0]?.key,
			insight.plannedMath.accuracy,
			insight.recurringWeak[0]?.key,
			insight.mostImproved[0]?.key,
			insight.reviseFirst[0]?.key
		],
		['Algebra', 'math.1', 60, 'math.1', 'math.1', 'math.1'],
		'chapter and planned coverage'
	);
	assertEqual(insight.planActual.length, 4, 'test insights plan rows');
}

try {
	testPlanMath();
	testChapterMetricsAndComparisons();
	console.log('PASS 2 fixture-based insight checks');
} catch (error) {
	console.error(error);
	process.exit(1);
}
