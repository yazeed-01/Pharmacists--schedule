import { ScheduleMonth } from '../types';
import { buildReviewPrompt, parseAIResponse } from './aiPrompt';

const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? '';
const GROQ_MODEL = 'qwen/qwen3-32b';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

export interface AIReviewResult {
  score: number;
  suggestions: string[];
  issues: string[];
  rawResponse?: string;
}

export async function reviewScheduleWithAI(
  schedule: ScheduleMonth,
  language: 'en' | 'ar'
): Promise<AIReviewResult> {
  const prompt = buildReviewPrompt(schedule, language);

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        {
          role: 'system',
          content: language === 'ar'
            ? 'أنت مساعد ذكي لجدولة الصيدليّات. أجب بتنسيق JSON فقط.'
            : 'You are a smart pharmacist scheduling assistant. Respond in JSON format only.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.6,
      max_completion_tokens: 4096,
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? '';

  const parsed = parseAIResponse(content);
  if (parsed) {
    return { ...parsed, rawResponse: content };
  }

  return {
    score: 0,
    suggestions: [],
    issues: [],
    rawResponse: content,
  };
}