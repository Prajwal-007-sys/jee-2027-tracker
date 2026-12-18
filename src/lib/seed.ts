import { dev } from '$app/env';
import syllabus from '#lib/data/syllabus.json';
import { isPriority, isStatus, type Priority, type Status, type SubjectSlug } from '#lib/constants.js';
import type { ChapterInsert, ChapterRow, SubtopicInsert, TopicInsert } from '#lib/db.types.js';
import { supabase } from '#lib/supabase.js';

type SyllabusSubtopic = { id: number; name: string; added?: boolean };
type SyllabusTopic = {
	id: number;
	name: string;
	default_priority: string;
	practice_status: string;
	subtopics: SyllabusSubtopic[];
};
type SyllabusChapter = {
	id: number;
	name: string;
	default_priority: string;
	formulae_status: string;
	pyq_practice_status: string;
	errors_status: string;
	metrics: Record<string, string | number>;
	topics: SyllabusTopic[];
};
export type SyllabusDocument = { JEE_Main_2027: Record<string, SyllabusChapter[]> };

export type SeedRows = {
	chapters: Omit<ChapterInsert, 'user_id'>[];
	topics: Omit<TopicInsert, 'user_id'>[];
	subtopics: Omit<SubtopicInsert, 'user_id'>[];
};

export type SeedProgress = {
	phase: 'chapters' | 'topics' | 'subtopics' | 'complete';
	completed: number;
	total: number;
};

const SUBJECT_SLUGS: Record<string, SubjectSlug> = {
	Mathematics: 'math',
	Physics: 'phy',
	Chemistry: 'chem'
};

function mapStatus(value: string): Status {
	return value === '' || !isStatus(value) ? 'not_started' : value;
}

function mapPriority(value: string): Priority | null {
	return isPriority(value) ? value : null;
}

function mapMetric(value: string | number | undefined): number {
	if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
	if (!value) return 0;
	const parsed = Number.parseInt(value, 10);
	return Number.isNaN(parsed) ? 0 : parsed;
}

export function buildSeedRows(json: SyllabusDocument): SeedRows {
	const rows: SeedRows = { chapters: [], topics: [], subtopics: [] };
	for (const [subjectName, chapters] of Object.entries(json.JEE_Main_2027)) {
		const subject = SUBJECT_SLUGS[subjectName];
		if (!subject) throw new Error(`Unknown syllabus subject: ${subjectName}`);
		chapters.forEach((chapter, chapterPosition) => {
			const chapterKey = `${subject}.${chapter.id}`;
			rows.chapters.push({
				key: chapterKey,
				subject,
				position: chapterPosition,
				name: chapter.name,
				default_priority: mapPriority(chapter.default_priority),
				formulae_status: mapStatus(chapter.formulae_status),
				pyq_practice_status: mapStatus(chapter.pyq_practice_status),
				errors_status: mapStatus(chapter.errors_status),
				questions_given: mapMetric(chapter.metrics?.questions_given),
				questions_attempted: mapMetric(chapter.metrics?.questions_attempted),
				mistakes: mapMetric(chapter.metrics?.mistakes)
			});
			chapter.topics.forEach((topic, topicPosition) => {
				const topicKey = `${chapterKey}.${topic.id}`;
				rows.topics.push({
					key: topicKey,
					chapter_key: chapterKey,
					position: topicPosition,
					name: topic.name,
					default_priority: mapPriority(topic.default_priority),
					practice_status: mapStatus(topic.practice_status)
				});
				topic.subtopics.forEach((subtopic, subtopicPosition) => {
					rows.subtopics.push({
						key: `${topicKey}.${subtopic.id}`,
						topic_key: topicKey,
						position: subtopicPosition,
						name: subtopic.name,
						is_done: false,
						added: subtopic.added ?? false
					});
				});
			});
		});
	}

	if (dev) {
		const expected = { chapters: 63, topics: 202, subtopics: 1158 };
		for (const table of Object.keys(expected) as (keyof typeof expected)[]) {
			if (rows[table].length !== expected[table]) {
				throw new Error(`Expected ${expected[table]} ${table}, found ${rows[table].length}.`);
			}
		}
		const allKeys = [...rows.chapters, ...rows.topics, ...rows.subtopics].map((row) => row.key);
		if (new Set(allKeys).size !== allKeys.length) throw new Error('Syllabus seed keys must be unique.');
	}

	return rows;
}

let seedPromise: Promise<void> | null = null;

async function insertChunks<T>(
	rows: T[],
	phase: SeedProgress['phase'],
	upsert: (batch: T[]) => PromiseLike<{ error: { message: string } | null }>,
	onProgress?: (progress: SeedProgress) => void
) {
	for (let start = 0; start < rows.length; start += 500) {
		const batch = rows.slice(start, start + 500);
		const { error } = await upsert(batch);
		if (error) throw error;
		onProgress?.({ phase, completed: Math.min(start + batch.length, rows.length), total: rows.length });
	}
}

export function runSeed(userId: string, onProgress?: (progress: SeedProgress) => void): Promise<void> {
	if (seedPromise) return seedPromise;
	seedPromise = (async () => {
		const rows = buildSeedRows(syllabus as SyllabusDocument);
		const options = { onConflict: 'user_id,key', ignoreDuplicates: true } as const;
		await insertChunks(rows.chapters, 'chapters', (batch) => supabase.from('chapters').upsert(batch, options), onProgress);
		await insertChunks(rows.topics, 'topics', (batch) => supabase.from('topics').upsert(batch, options), onProgress);
		await insertChunks(rows.subtopics, 'subtopics', (batch) => supabase.from('subtopics').upsert(batch, options), onProgress);
		const { error } = await supabase
			.from('profiles')
			.update({ seeded_at: new Date().toISOString() })
			.eq('id', userId);
		if (error) throw error;
		onProgress?.({ phase: 'complete', completed: 1, total: 1 });
	})().finally(() => {
		seedPromise = null;
	});
	return seedPromise;
}
