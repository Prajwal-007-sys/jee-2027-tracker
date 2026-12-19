import type { PostgrestError } from '@supabase/supabase-js';
import type {
	TestAnalyticsChanges,
	TestAnalyticsRow,
	TestChapterResultRow,
	TestPlanChanges,
	TestPlanInsert,
	TestPlanRow,
	TestRow,
	TestChanges
} from '#lib/db.types.js';
import type { SubjectSlug } from '#lib/constants.js';
import { ANALYTICS_DEFAULTS, PLAN_DEFAULTS } from '#lib/test-constants.js';
import { supabase } from '#lib/supabase.js';

export const testsStore = $state({
	userId: '',
	tests: [] as TestRow[],
	plans: [] as TestPlanRow[],
	analytics: [] as TestAnalyticsRow[],
	results: [] as TestChapterResultRow[],
	loading: false,
	ready: false,
	error: '',
	toast: ''
});

type Pending = { merge(patch: object): void; cancel(): void };
const pending = new Map<string, Pending>();
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

function messageOf(error: unknown) {
	return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function showToast(message: string) {
	testsStore.toast = message;
	if (toastTimer) clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (testsStore.toast = ''), 4000);
}

function cancelPending() {
	for (const item of pending.values()) item.cancel();
	pending.clear();
}

export function clearTestsStore() {
	generation += 1;
	cancelPending();
	if (toastTimer) clearTimeout(toastTimer);
	testsStore.userId = '';
	testsStore.tests = [];
	testsStore.plans = [];
	testsStore.analytics = [];
	testsStore.results = [];
	testsStore.loading = false;
	testsStore.ready = false;
	testsStore.error = '';
	testsStore.toast = '';
}

async function fetchAll<T>(
	fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<T[]> {
	const rows: T[] = [];
	for (let from = 0; ; from += 1000) {
		const { data, error } = await fetchPage(from, from + 999);
		if (error) throw error;
		const page = data ?? [];
		rows.push(...page);
		if (page.length < 1000) return rows;
	}
}

function sortTests() {
	testsStore.tests.sort(
		(a, b) => a.test_date.localeCompare(b.test_date) || a.created_at.localeCompare(b.created_at)
	);
}

export async function loadTests(userId: string): Promise<void> {
	if (testsStore.userId === userId && (testsStore.loading || testsStore.ready)) return;
	const current = ++generation;
	testsStore.userId = userId;
	testsStore.loading = true;
	testsStore.ready = false;
	testsStore.error = '';
	try {
		const [tests, plans, analytics, results] = await Promise.all([
			fetchAll<TestRow>((from, to) =>
				supabase
					.from('tests')
					.select('*')
					.order('test_date', { ascending: true })
					.order('created_at', { ascending: true })
					.range(from, to)
			),
			fetchAll<TestPlanRow>((from, to) =>
				supabase.from('test_plans').select('*').order('test_id').range(from, to)
			),
			fetchAll<TestAnalyticsRow>((from, to) =>
				supabase.from('test_analytics').select('*').order('test_id').range(from, to)
			),
			fetchAll<TestChapterResultRow>((from, to) =>
				supabase
					.from('test_chapter_results')
					.select('*')
					.order('test_id')
					.order('chapter_key')
					.range(from, to)
			)
		]);
		if (current !== generation) return;
		testsStore.tests = tests;
		testsStore.plans = plans;
		testsStore.analytics = analytics;
		testsStore.results = results;
		testsStore.ready = true;
	} catch (error) {
		if (current === generation) testsStore.error = messageOf(error);
	} finally {
		if (current === generation) testsStore.loading = false;
	}
}

function updateOptimistically<T extends object, P extends Partial<T>>(
	identity: string,
	row: T,
	patch: P,
	persist: (changes: P) => Promise<void>,
	debounce: boolean
) {
	const previous = { ...row };
	Object.assign(row, patch);
	if (!debounce) {
		void persist(patch).catch((error: unknown) => {
			Object.assign(row, previous);
			showToast(messageOf(error));
		});
		return;
	}
	const current = pending.get(identity);
	if (current) {
		current.merge(patch);
		return;
	}
	const combined = { ...patch };
	let timer: ReturnType<typeof setTimeout>;
	const schedule = () => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			pending.delete(identity);
			void persist(combined).catch((error: unknown) => {
				Object.assign(row, previous);
				showToast(messageOf(error));
			});
		}, 400);
	};
	pending.set(identity, {
		merge(next) {
			Object.assign(combined, next);
			Object.assign(row, next);
			schedule();
		},
		cancel() {
			clearTimeout(timer);
		}
	});
	schedule();
}

export function updateTest(id: string, patch: TestChanges, debounce = false) {
	const row = testsStore.tests.find((item) => item.id === id);
	if (!row) return;
	updateOptimistically(`test:${id}`, row, patch, async (changes) => {
		const { error } = await supabase.from('tests').update(changes).eq('id', id);
		if (error) throw error;
		sortTests();
	}, debounce);
}

function planRow(testId: string): TestPlanRow {
	return {
		test_id: testId,
		user_id: testsStore.userId,
		...PLAN_DEFAULTS,
		updated_at: new Date().toISOString()
	};
}

function analyticsRow(testId: string): TestAnalyticsRow {
	return {
		test_id: testId,
		user_id: testsStore.userId,
		...ANALYTICS_DEFAULTS,
		updated_at: new Date().toISOString()
	};
}

function withoutIdentity<T extends { test_id: string; user_id: string; updated_at: string }>(
	row: T
): Omit<T, 'user_id' | 'updated_at'> {
	const { user_id: _userId, updated_at: _updatedAt, ...write } = row;
	return write;
}

export function updatePlan(testId: string, patch: TestPlanChanges, debounce = false) {
	let row = testsStore.plans.find((item) => item.test_id === testId);
	if (!row) {
		row = planRow(testId);
		testsStore.plans.push(row);
	}
	updateOptimistically(`plan:${testId}`, row, patch, async (changes) => {
		const write = withoutIdentity({ ...row!, ...changes });
		const { error } = await supabase.from('test_plans').upsert(write, { onConflict: 'test_id' });
		if (error) throw error;
	}, debounce);
}

export function updateAnalytics(testId: string, patch: TestAnalyticsChanges, debounce = false) {
	let row = testsStore.analytics.find((item) => item.test_id === testId);
	if (!row) {
		row = analyticsRow(testId);
		testsStore.analytics.push(row);
	}
	updateOptimistically(`analytics:${testId}`, row, patch, async (changes) => {
		const write = withoutIdentity({ ...row!, ...changes });
		const { error } = await supabase.from('test_analytics').upsert(write, { onConflict: 'test_id' });
		if (error) throw error;
	}, debounce);
}

export function changeChapterResult(
	testId: string,
	chapterKey: string,
	subject: SubjectSlug,
	field: 'errors' | 'not_attempted' | 'correct',
	amount: number
) {
	const identity = `${testId}:${chapterKey}`;
	let row = testsStore.results.find((item) => item.test_id === testId && item.chapter_key === chapterKey);
	if (!row) {
		row = {
			test_id: testId,
			chapter_key: chapterKey,
			user_id: testsStore.userId,
			subject,
			errors: 0,
			not_attempted: 0,
			correct: 0,
			updated_at: new Date().toISOString()
		};
		testsStore.results.push(row);
	}
	const updated = Math.max(0, row[field] + amount);
	const previousValue = row[field];
	const patch = { [field]: updated };
	const empty = row.errors + row.not_attempted + row.correct + updated - row[field] === 0;
	if (empty) {
		const existingIndex = testsStore.results.indexOf(row);
		testsStore.results = testsStore.results.filter((item) => item !== row);
		void supabase
			.from('test_chapter_results')
			.delete()
			.eq('test_id', testId)
			.eq('chapter_key', chapterKey)
			.then(({ error }) => {
				if (error) {
					if (existingIndex < 0) return;
					testsStore.results.splice(existingIndex, 0, row!);
					Object.assign(row!, { [field]: previousValue });
					showToast(messageOf(error));
				}
			});
		return;
	}
	updateOptimistically(identity, row, patch, async (changes) => {
		const result = {
			test_id: testId,
			chapter_key: chapterKey,
			subject,
			errors: row!.errors,
			not_attempted: row!.not_attempted,
			correct: row!.correct,
			...changes
		};
		const { error } = await supabase
			.from('test_chapter_results')
			.upsert(result, { onConflict: 'test_id,chapter_key' });
		if (error) throw error;
	}, false);
}

export async function createTest(input: {
	name: string;
	num_questions: number;
	time_minutes: number;
	test_date: string;
}): Promise<TestRow | null> {
	const name = input.name.trim();
	if (!name) {
		showToast('Test name cannot be empty.');
		return null;
	}
	if (!Number.isInteger(input.num_questions) || input.num_questions <= 0 ||
		!Number.isInteger(input.time_minutes) || input.time_minutes <= 0) {
		showToast('Question count and test time must be positive whole numbers.');
		return null;
	}
	const optimistic: TestRow = {
		id: crypto.randomUUID(),
		user_id: testsStore.userId,
		name,
		num_questions: input.num_questions,
		time_minutes: input.time_minutes,
		test_date: input.test_date,
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString()
	};
	testsStore.tests.push(optimistic);
	sortTests();
	const { data, error } = await supabase
		.from('tests')
		.insert({ name, num_questions: input.num_questions, time_minutes: input.time_minutes, test_date: input.test_date })
		.select()
		.single();
	if (error) {
		testsStore.tests = testsStore.tests.filter((item) => item.id !== optimistic.id);
		showToast(messageOf(error));
		return null;
	}
	testsStore.tests = testsStore.tests.map((item) => (item.id === optimistic.id ? data : item));
	sortTests();
	return data;
}

export async function deleteTest(testId: string): Promise<boolean> {
	const testIndex = testsStore.tests.findIndex((item) => item.id === testId);
	const row = testsStore.tests[testIndex];
	if (!row) return false;
	const children = {
		plan: testsStore.plans.find((item) => item.test_id === testId),
		analytics: testsStore.analytics.find((item) => item.test_id === testId),
		results: testsStore.results.filter((item) => item.test_id === testId)
	};
	testsStore.tests.splice(testIndex, 1);
	testsStore.plans = testsStore.plans.filter((item) => item.test_id !== testId);
	testsStore.analytics = testsStore.analytics.filter((item) => item.test_id !== testId);
	testsStore.results = testsStore.results.filter((item) => item.test_id !== testId);
	const { error } = await supabase.from('tests').delete().eq('id', testId);
	if (error) {
		testsStore.tests.splice(testIndex, 0, row);
		if (children.plan) testsStore.plans.push(children.plan);
		if (children.analytics) testsStore.analytics.push(children.analytics);
		testsStore.results.push(...children.results);
		showToast(messageOf(error));
		return false;
	}
	return true;
}

export function getPlan(testId: string) {
	return testsStore.plans.find((item) => item.test_id === testId);
}

export function getAnalytics(testId: string) {
	return testsStore.analytics.find((item) => item.test_id === testId);
}

export function getTestResults(testId: string) {
	return testsStore.results.filter((item) => item.test_id === testId);
}
