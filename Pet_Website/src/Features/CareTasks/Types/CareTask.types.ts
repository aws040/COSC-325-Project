export interface CareTask {
  id: number;
  pet_id: number;
  title: string;
  notes: string | null;
  due_date: string | null; // YYYY-MM-DD, a calendar date with no time zone
  completed_at: string | null; // UTC timestamp; null means open
  created_at: string;
  updated_at: string;
}

export interface CareTaskCreate {
  title: string;
  notes?: string | null;
  due_date?: string | null;
}

export type CareTaskUpdate = Partial<CareTaskCreate>;

export interface CareTaskListParams {
  page?: number;
  limit?: number;
  completed?: boolean;
}
