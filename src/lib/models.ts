export type Status = "quero_ler" | "lendo" | "lido";
export const STATUS_LABEL: Record<Status, string> = {
  quero_ler: "Quero ler",
  lendo: "Lendo",
  lido: "Lido",
};

export type Book = {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  cover_path: string | null;
  total_pages: number | null;
  current_page: number;
  started_on: string | null;
  finished_on?: string | null;
  status: Status;
  pdf_path: string | null;
  pinned?: boolean;
};

export type Note = {
  id: string;
  book_id: string;
  note_date: string;
  chapter_page: string;
  body: string;
  key_idea: string;
  question: string;
  answer: string;
  tags: string[];
  next_review: string;
  review_count: number;
  review_step: number;
  use_case: string;
};

export type Result = "acertei" | "em_parte" | "errei";
