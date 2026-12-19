import type { PostgrestError } from '@supabase/supabase-js';
import type { Priority, SubjectSlug } from '#lib/constants.js';
import type {
	ChapterChanges,
	ChapterRow,
	ProfileChanges,
	ProfileRow,
	SubtopicChanges,
	SubtopicRow,
	TopicChanges,
	TopicRow
} from '#lib/db.types.js';
import { runSeed, type SeedProgress } from '#lib/seed.js';
import { supabase } from '#lib/supabase.js';
import { clearTestsStore, loadTests, testsStore } from '#lib/tests.svelte.js';
import { clearModals } from '#lib/ui/modals.svelte.js';

const initialSeedProgress: SeedProgress = { phase: 'chapters', completed: 0, total: 63 };

export const appStore = $state({
	userId: '',
	profile: null as ProfileRow | null,
	chapters: [] as ChapterRow[],
	topics: [] as TopicRow[],
	subtopics: [] as SubtopicRow[],
	loading: false,
	ready: false,
	seeding: false,
	seedProgress: initialSeedProgress,
	error: '',
	toast: ''
});

type PendingMutation = {
	merge(patch: object): void;
	cancel(): void;
};

const pendingMutations = new Map<string, PendingMutation>();
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function showToast(message: string) {
	appStore.toast = message;
	if (toastTimer) clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (appStore.toast = ''), 4000);
}

function cancelPending() {
	for (const pending of pendingMutations.values()) pending.cancel();
	pendingMutations.clear();
}

export function clearStore() {
	generation += 1;
	cancelPending();
	clearTestsStore();
	clearModals();
	if (toastTimer) clearTimeout(toastTimer);
	appStore.userId = '';
	appStore.profile = null;
	appStore.chapters = [];
	appStore.topics = [];
	appStore.subtopics = [];
	appStore.loading = false;
	appStore.ready = false;
	appStore.seeding = false;
	appStore.seedProgress = initialSeedProgress;
	appStore.error = '';
	appStore.toast = '';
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

async function loadRows() {
	const [chapters, topics, subtopics] = await Promise.all([
		fetchAll<ChapterRow>((from, to) =>
			supabase.from('chapters').select('*').order('key').range(from, to)
		),
		fetchAll<TopicRow>((from, to) =>
			supabase.from('topics').select('*').order('key').range(from, to)
		),
		fetchAll<SubtopicRow>((from, to) =>
			supabase.from('subtopics').select('*').order('key').range(from, to)
		)
	]);
	appStore.chapters = chapters;
	appStore.topics = topics;
	appStore.subtopics = subtopics;
}

export async function initializeStore(userId: string, initialDisplayName?: string): Promise<void> {
	if (appStore.userId === userId && (appStore.loading || appStore.ready)) return;
	const currentGeneration = ++generation;
	appStore.userId = userId;
	appStore.loading = true;
	appStore.ready = false;
	appStore.error = '';
	try {
		let { data: profile, error } = await supabase
			.from('profiles')
			.select('*')
			.eq('id', userId)
			.maybeSingle();
		if (error) throw error;
		if (!profile) {
			const created = await supabase.from('profiles').upsert({ id: userId }).select().single();
			if (created.error) throw created.error;
			profile = created.data;
		}
		if (!profile.display_name && initialDisplayName?.trim()) {
			const updated = await supabase
				.from('profiles')
				.update({ display_name: initialDisplayName.trim() })
				.eq('id', userId)
				.select()
				.single();
			if (updated.error) throw updated.error;
			profile = updated.data;
		}
		if (currentGeneration !== generation) return;
		appStore.profile = profile;
		if (!profile.seeded_at) {
			appStore.seeding = true;
			appStore.seedProgress = initialSeedProgress;
			await runSeed(userId, (progress) => {
				if (currentGeneration === generation) appStore.seedProgress = progress;
			});
			if (currentGeneration !== generation) return;
			appStore.seeding = false;
			const updated = await supabase.from('profiles').select('*').eq('id', userId).single();
			if (updated.error) throw updated.error;
			appStore.profile = updated.data;
		}
		await loadRows();
		if (currentGeneration !== generation) return;
		await loadTests(userId);
		if (currentGeneration !== generation) return;
		if (testsStore.error) throw new Error(testsStore.error);
		appStore.ready = true;
	} catch (error) {
		if (currentGeneration === generation) appStore.error = messageOf(error);
	} finally {
		if (currentGeneration === generation) {
			appStore.loading = false;
			appStore.seeding = false;
		}
	}
}

function updateObject<T extends object, P extends Partial<T>>(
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
	const existing = pendingMutations.get(identity);
	if (existing) {
		existing.merge(patch);
		return;
	}
	const combined = { ...patch };
	let timer: ReturnType<typeof setTimeout>;
	const schedule = () => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			pendingMutations.delete(identity);
			void persist(combined).catch((error: unknown) => {
				Object.assign(row, previous);
				showToast(messageOf(error));
			});
		}, 500);
	};
	pendingMutations.set(identity, {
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

export function updateProfile(patch: ProfileChanges, debounce = false) {
	const profile = appStore.profile;
	if (!profile) return;
	updateObject(`profiles:${profile.id}`, profile, patch, async (changes) => {
		const { error } = await supabase.from('profiles').update(changes).eq('id', profile.id);
		if (error) throw error;
	}, debounce);
}

export function updateChapter(key: string, patch: ChapterChanges, debounce = false) {
	const row = appStore.chapters.find((chapter) => chapter.key === key);
	if (!row) return;
	updateObject(`chapters:${key}`, row, patch, async (changes) => {
		const { error } = await supabase.from('chapters').update(changes).eq('key', key);
		if (error) throw error;
	}, debounce);
}

export function updateTopic(key: string, patch: TopicChanges, debounce = false) {
	const row = appStore.topics.find((topic) => topic.key === key);
	if (!row) return;
	updateObject(`topics:${key}`, row, patch, async (changes) => {
		const { error } = await supabase.from('topics').update(changes).eq('key', key);
		if (error) throw error;
	}, debounce);
}

export function updateSubtopic(key: string, patch: SubtopicChanges, debounce = false) {
	const row = appStore.subtopics.find((subtopic) => subtopic.key === key);
	if (!row) return;
	updateObject(`subtopics:${key}`, row, patch, async (changes) => {
		const { error } = await supabase.from('subtopics').update(changes).eq('key', key);
		if (error) throw error;
	}, debounce);
}

function randomKeyPart(): string {
	const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

async function insertRow<T>(result: PromiseLike<{ data: T | null; error: PostgrestError | null }>): Promise<T> {
	const { data, error } = await result;
	if (error) throw error;
	if (!data) throw new Error('The new item was not returned by the database.');
	return data;
}

export async function addChapter(subject: SubjectSlug, name: string): Promise<boolean> {
	const trimmed = name.trim();
	if (!trimmed) {
		showToast('Chapter name cannot be empty.');
		return false;
	}
	const sibling = appStore.chapters.filter((chapter) => chapter.subject === subject);
	try {
		const row = await insertRow<ChapterRow>(
			supabase
				.from('chapters')
				.insert({
					key: `${subject}.c-${randomKeyPart()}`,
					subject,
					position: Math.max(-1, ...sibling.map((chapter) => chapter.position)) + 1,
					name: trimmed,
					default_priority: 'medium',
					is_custom: true
				})
				.select()
				.single()
		);
		appStore.chapters = [...appStore.chapters, row];
		return true;
	} catch (error) {
		showToast(messageOf(error));
		return false;
	}
}

export async function addTopic(chapterKey: string, name: string): Promise<boolean> {
	const trimmed = name.trim();
	if (!trimmed) {
		showToast('Topic name cannot be empty.');
		return false;
	}
	const sibling = appStore.topics.filter((topic) => topic.chapter_key === chapterKey);
	try {
		const row = await insertRow<TopicRow>(
			supabase
				.from('topics')
				.insert({
					key: `${chapterKey}.c-${randomKeyPart()}`,
					chapter_key: chapterKey,
					position: Math.max(-1, ...sibling.map((topic) => topic.position)) + 1,
					name: trimmed,
					default_priority: 'medium',
					is_custom: true
				})
				.select()
				.single()
		);
		appStore.topics = [...appStore.topics, row];
		return true;
	} catch (error) {
		showToast(messageOf(error));
		return false;
	}
}

export async function addSubtopic(topicKey: string, name: string): Promise<boolean> {
	const trimmed = name.trim();
	if (!trimmed) {
		showToast('Subtopic name cannot be empty.');
		return false;
	}
	const sibling = appStore.subtopics.filter((subtopic) => subtopic.topic_key === topicKey);
	try {
		const row = await insertRow<SubtopicRow>(
			supabase
				.from('subtopics')
				.insert({
					key: `${topicKey}.c-${randomKeyPart()}`,
					topic_key: topicKey,
					position: Math.max(-1, ...sibling.map((subtopic) => subtopic.position)) + 1,
					name: trimmed,
					added: true,
					is_custom: true
				})
				.select()
				.single()
		);
		appStore.subtopics = [...appStore.subtopics, row];
		return true;
	} catch (error) {
		showToast(messageOf(error));
		return false;
	}
}

export async function deleteChapter(key: string): Promise<boolean> {
	const { error } = await supabase.from('chapters').delete().eq('key', key);
	if (error) {
		showToast(messageOf(error));
		return false;
	}
	const topicKeys = new Set(appStore.topics.filter((topic) => topic.chapter_key === key).map((topic) => topic.key));
	appStore.chapters = appStore.chapters.filter((chapter) => chapter.key !== key);
	appStore.topics = appStore.topics.filter((topic) => topic.chapter_key !== key);
	appStore.subtopics = appStore.subtopics.filter((subtopic) => !topicKeys.has(subtopic.topic_key));
	return true;
}

export async function deleteTopic(key: string): Promise<boolean> {
	const { error } = await supabase.from('topics').delete().eq('key', key);
	if (error) {
		showToast(messageOf(error));
		return false;
	}
	appStore.topics = appStore.topics.filter((topic) => topic.key !== key);
	appStore.subtopics = appStore.subtopics.filter((subtopic) => subtopic.topic_key !== key);
	return true;
}

export async function deleteSubtopic(key: string): Promise<boolean> {
	const { error } = await supabase.from('subtopics').delete().eq('key', key);
	if (error) {
		showToast(messageOf(error));
		return false;
	}
	appStore.subtopics = appStore.subtopics.filter((subtopic) => subtopic.key !== key);
	return true;
}

export function effectivePriority(row: { priority_override: Priority | null; default_priority: Priority | null }) {
	return row.priority_override ?? row.default_priority;
}

export type Progress = { done: number; total: number; percent: number };

function progress(done: number, total: number): Progress {
	return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function topicProgress(topicKey: string): Progress {
	const rows = appStore.subtopics.filter((subtopic) => subtopic.topic_key === topicKey);
	return progress(rows.filter((subtopic) => subtopic.is_done).length, rows.length);
}

export function chapterProgress(chapterKey: string): Progress {
	const topicKeys = new Set(appStore.topics.filter((topic) => topic.chapter_key === chapterKey).map((topic) => topic.key));
	const rows = appStore.subtopics.filter((subtopic) => topicKeys.has(subtopic.topic_key));
	return progress(rows.filter((subtopic) => subtopic.is_done).length, rows.length);
}

export function subjectProgress(subject: SubjectSlug): Progress {
	const chapterKeys = new Set(appStore.chapters.filter((chapter) => chapter.subject === subject).map((chapter) => chapter.key));
	const topicKeys = new Set(appStore.topics.filter((topic) => chapterKeys.has(topic.chapter_key)).map((topic) => topic.key));
	const rows = appStore.subtopics.filter((subtopic) => topicKeys.has(subtopic.topic_key));
	return progress(rows.filter((subtopic) => subtopic.is_done).length, rows.length);
}

export function overallProgress(): Progress {
	return progress(
		appStore.subtopics.filter((subtopic) => subtopic.is_done).length,
		appStore.subtopics.length
	);
}

export function descendantCounts(chapterKey: string) {
	const topicKeys = appStore.topics.filter((topic) => topic.chapter_key === chapterKey).map((topic) => topic.key);
	return {
		topics: topicKeys.length,
		subtopics: appStore.subtopics.filter((subtopic) => topicKeys.includes(subtopic.topic_key)).length
	};
}

export async function resetSyllabus(): Promise<boolean> {
	const userId = appStore.userId;
	if (!userId) return false;
	cancelPending();
	appStore.loading = true;
	appStore.ready = false;
	appStore.error = '';
	try {
		const { error: deleteError } = await supabase.from('chapters').delete();
		if (deleteError) throw deleteError;
		const { error: profileError } = await supabase
			.from('profiles')
			.update({ seeded_at: null })
			.eq('id', userId);
		if (profileError) throw profileError;
		appStore.chapters = [];
		appStore.topics = [];
		appStore.subtopics = [];
		appStore.seeding = true;
		appStore.seedProgress = initialSeedProgress;
		await runSeed(userId, (progress) => (appStore.seedProgress = progress));
		appStore.seeding = false;
		const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
		if (error) throw error;
		appStore.profile = profile;
		await loadRows();
		appStore.ready = true;
		return true;
	} catch (error) {
		appStore.error = messageOf(error);
		showToast(appStore.error);
		return false;
	} finally {
		appStore.loading = false;
		appStore.seeding = false;
	}
}
