import type { AnalysisInput } from '../../types';

/** 服の写真を分析して文章（JSON）を返すプロバイダ。戻り値は normalizeResult に通す前の生データ */
export interface AnalysisProvider {
  name: 'demo' | 'gemini';
  analyze(input: AnalysisInput): Promise<unknown>;
}
