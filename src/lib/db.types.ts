import type { Priority, Status, SubjectSlug } from '#lib/constants.js';

type Relation = {
	foreignKeyName: string;
	columns: string[];
	isOneToOne: boolean;
	referencedRelation: string;
	referencedColumns: string[];
};

export type ProfileRow = {
	id: string;
	display_name: string | null;
	exam_date: string | null;
	seeded_at: string | null;
	created_at: string;
};

export type ChapterRow = {
	user_id: string;
	key: string;
	subject: SubjectSlug;
	position: number;
	name: string;
	default_priority: Priority | null;
	priority_override: Priority | null;
	formulae_status: Status;
	pyq_practice_status: Status;
	errors_status: Status;
	questions_given: number;
	questions_attempted: number;
	mistakes: number;
	notes: string | null;
	is_custom: boolean;
	updated_at: string;
};

export type TopicRow = {
	user_id: string;
	key: string;
	chapter_key: string;
	position: number;
	name: string;
	default_priority: Priority | null;
	priority_override: Priority | null;
	practice_status: Status;
	notes: string | null;
	is_custom: boolean;
	updated_at: string;
};

export type SubtopicRow = {
	user_id: string;
	key: string;
	topic_key: string;
	position: number;
	name: string;
	is_done: boolean;
	added: boolean;
	notes: string | null;
	is_custom: boolean;
	updated_at: string;
};

export type TestRow = {
	id: string;
	user_id: string;
	name: string;
	num_questions: number;
	time_minutes: number;
	test_date: string;
	created_at: string;
	updated_at: string;
};

export type TestPlanRow = {
	test_id: string;
	user_id: string;
	target_total_questions: number | null;
	target_score: number | null;
	target_time_chemistry: number | null;
	target_time_physics: number | null;
	target_time_math: number | null;
	target_questions_chemistry: number | null;
	target_questions_physics: number | null;
	target_questions_math: number | null;
	target_chapters_math: string[];
	updated_at: string;
};

export type TestAnalyticsRow = {
	test_id: string;
	user_id: string;
	total_questions_attempted: number;
	total_score: number;
	time_chemistry: number;
	time_physics: number;
	time_math: number;
	questions_attempted_chemistry: number;
	questions_attempted_physics: number;
	questions_attempted_math: number;
	total_errors: number;
	error_count_physics: number;
	error_count_chemistry: number;
	error_count_mathematics: number;
	updated_at: string;
};

export type TestChapterResultRow = {
	test_id: string;
	chapter_key: string;
	user_id: string;
	subject: SubjectSlug;
	errors: number;
	not_attempted: number;
	correct: number;
	updated_at: string;
};

export type ProfileInsert = Pick<ProfileRow, 'id'> & Partial<Omit<ProfileRow, 'id'>>;
export type ChapterInsert = Pick<ChapterRow, 'key' | 'subject' | 'name'> &
	Partial<Omit<ChapterRow, 'key' | 'subject' | 'name'>>;
export type TopicInsert = Pick<TopicRow, 'key' | 'chapter_key' | 'name'> &
	Partial<Omit<TopicRow, 'key' | 'chapter_key' | 'name'>>;
export type SubtopicInsert = Pick<SubtopicRow, 'key' | 'topic_key' | 'name'> &
	Partial<Omit<SubtopicRow, 'key' | 'topic_key' | 'name'>>;
export type TestInsert = Pick<TestRow, 'name' | 'num_questions' | 'time_minutes'> &
	Partial<Omit<TestRow, 'id' | 'user_id' | 'name' | 'num_questions' | 'time_minutes'>>;
export type TestPlanInsert = Pick<TestPlanRow, 'test_id'> &
	Partial<Omit<TestPlanRow, 'user_id' | 'test_id' | 'updated_at'>>;
export type TestAnalyticsInsert = Pick<TestAnalyticsRow, 'test_id'> &
	Partial<Omit<TestAnalyticsRow, 'user_id' | 'test_id' | 'updated_at'>>;
export type TestChapterResultInsert = Pick<TestChapterResultRow, 'test_id' | 'chapter_key' | 'subject'> &
	Partial<Omit<TestChapterResultRow, 'user_id' | 'test_id' | 'chapter_key' | 'subject' | 'updated_at'>>;

export type ProfileChanges = Partial<Omit<ProfileRow, 'id' | 'created_at'>>;
export type ChapterChanges = Partial<Omit<ChapterRow, 'user_id' | 'key' | 'updated_at'>>;
export type TopicChanges = Partial<Omit<TopicRow, 'user_id' | 'key' | 'updated_at'>>;
export type SubtopicChanges = Partial<Omit<SubtopicRow, 'user_id' | 'key' | 'updated_at'>>;
export type TestChanges = Partial<Omit<TestRow, 'id' | 'user_id' | 'created_at' | 'updated_at'>>;
export type TestPlanChanges = Partial<Omit<TestPlanRow, 'user_id' | 'test_id' | 'updated_at'>>;
export type TestAnalyticsChanges = Partial<Omit<TestAnalyticsRow, 'user_id' | 'test_id' | 'updated_at'>>;
export type TestChapterResultChanges = Partial<
	Omit<TestChapterResultRow, 'user_id' | 'test_id' | 'chapter_key' | 'subject' | 'updated_at'>
>;

export type Database = {
	public: {
		Tables: {
			profiles: {
				Row: ProfileRow;
				Insert: ProfileInsert;
				Update: Partial<ProfileRow>;
				Relationships: [];
			};
			chapters: {
				Row: ChapterRow;
				Insert: ChapterInsert;
				Update: Partial<ChapterRow>;
				Relationships: [];
			};
			topics: {
				Row: TopicRow;
				Insert: TopicInsert;
				Update: Partial<TopicRow>;
				Relationships: [
					Relation & {
						foreignKeyName: 'topics_user_id_chapter_key_fkey';
						columns: ['user_id', 'chapter_key'];
						isOneToOne: false;
						referencedRelation: 'chapters';
						referencedColumns: ['user_id', 'key'];
					}
				];
			};
			subtopics: {
				Row: SubtopicRow;
				Insert: SubtopicInsert;
				Update: Partial<SubtopicRow>;
				Relationships: [
					Relation & {
						foreignKeyName: 'subtopics_user_id_topic_key_fkey';
						columns: ['user_id', 'topic_key'];
						isOneToOne: false;
						referencedRelation: 'topics';
						referencedColumns: ['user_id', 'key'];
					}
				];
			};
			tests: {
				Row: TestRow;
				Insert: TestInsert;
				Update: Partial<TestRow>;
				Relationships: [];
			};
			test_plans: {
				Row: TestPlanRow;
				Insert: TestPlanInsert;
				Update: Partial<TestPlanRow>;
				Relationships: [
					Relation & {
						foreignKeyName: 'test_plans_user_id_test_id_fkey';
						columns: ['user_id', 'test_id'];
						isOneToOne: false;
						referencedRelation: 'tests';
						referencedColumns: ['user_id', 'id'];
					}
				];
			};
			test_analytics: {
				Row: TestAnalyticsRow;
				Insert: TestAnalyticsInsert;
				Update: Partial<TestAnalyticsRow>;
				Relationships: [
					Relation & {
						foreignKeyName: 'test_analytics_user_id_test_id_fkey';
						columns: ['user_id', 'test_id'];
						isOneToOne: false;
						referencedRelation: 'tests';
						referencedColumns: ['user_id', 'id'];
					}
				];
			};
			test_chapter_results: {
				Row: TestChapterResultRow;
				Insert: TestChapterResultInsert;
				Update: Partial<TestChapterResultRow>;
				Relationships: [
					Relation & {
						foreignKeyName: 'test_chapter_results_user_id_test_id_fkey';
						columns: ['user_id', 'test_id'];
						isOneToOne: false;
						referencedRelation: 'tests';
						referencedColumns: ['user_id', 'id'];
					}
				];
			};
		};
		Views: Record<string, never>;
		Functions: Record<string, never>;
		Enums: Record<string, never>;
		CompositeTypes: Record<string, never>;
	};
};
