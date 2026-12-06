export class ArticleUnavailableError extends Error {
  constructor(
    readonly normId: string,
    readonly article: string,
  ) {
    super(`Article ${article} of norm ${normId} is not in the Ley Chile cache`);
    this.name = 'ArticleUnavailableError';
  }
}

export interface DictamenHit {
  id: string;
  number: string;
  year: number;
  title: string;
  date: string | null;
  url: string | null;
  text: string | null;
}

export interface RulingHit {
  court: string;
  rol: string;
  title: string;
  date: string | null;
  url: string | null;
  text: string | null;
}

export interface ArticleText {
  norm_id: string;
  article: string;
  norm_title: string;
  url: string | null;
  text: string;
}

export interface DocumentPassage {
  slug: string;
  title: string;
  location: string | null;
  text: string;
}

export type CromaLegalResearch = Omit<LegalResearchPort, 'readDocument'>;

export interface LegalResearchPort {
  searchDictamenes: (query: string) => Promise<DictamenHit[]>;
  searchRulings: (query: string) => Promise<RulingHit[]>;
  readArticle: (normId: string, article: string) => Promise<ArticleText>;
  readDocument?: (slug: string, query: string) => Promise<DocumentPassage[]>;
}
