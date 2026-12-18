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

export type ProfileInsert = Pick<ProfileRow, 'id'> & Partial<Omit<ProfileRow, 'id'>>;
export type ChapterInsert = Pick<ChapterRow, 'key' | 'subject' | 'name'> &
	Partial<Omit<ChapterRow, 'key' | 'subject' | 'name'>>;
export type TopicInsert = Pick<TopicRow, 'key' | 'chapter_key' | 'name'> &
	Partial<Omit<TopicRow, 'key' | 'chapter_key' | 'name'>>;
export type SubtopicInsert = Pick<SubtopicRow, 'key' | 'topic_key' | 'name'> &
	Partial<Omit<SubtopicRow, 'key' | 'topic_key' | 'name'>>;

export type ProfileChanges = Partial<Omit<ProfileRow, 'id' | 'created_at'>>;
export type ChapterChanges = Partial<Omit<ChapterRow, 'user_id' | 'key' | 'updated_at'>>;
export type TopicChanges = Partial<Omit<TopicRow, 'user_id' | 'key' | 'updated_at'>>;
export type SubtopicChanges = Partial<Omit<SubtopicRow, 'user_id' | 'key' | 'updated_at'>>;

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
		};
		Views: Record<string, never>;
		Functions: Record<string, never>;
		Enums: Record<string, never>;
		CompositeTypes: Record<string, never>;
	};
};
