export type TopicStatus = 'Idea' | 'Ready to Assign' | 'Assigned' | 'In Review' | 'Published';

export const STATUS_VALUES: TopicStatus[] = ['Idea', 'Ready to Assign', 'Assigned', 'In Review', 'Published'];

export type Project = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
};

export type Writer = {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  created_at: string;
};

export type Topic = {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  brief: string;
  primary_keywords: string[];
  secondary_keywords: string[];
  status: TopicStatus;
  writer_id: string | null;
  assigned_at: string | null;
  deadline: string | null;
  published_url: string | null;
  created_at: string;
  updated_at: string;
};

export type Activity = {
  id: number;
  user_id: string;
  topic_id: string;
  action: string;
  detail: string | null;
  created_at: string;
};

export type DuplicateMatch = {
  id: string;
  project_id: string;
  title: string;
  primary_keywords: string[];
  match_reason: string;
  similarity: number;
};
