export const LANGUAGE_OPTIONS = [
  { id: 'typescript', label: 'TypeScript', runnable: true },
  { id: 'javascript', label: 'JavaScript', runnable: true },
  { id: 'python', label: 'Python', runnable: false },
  { id: 'java', label: 'Java', runnable: false },
  { id: 'cpp', label: 'C++', runnable: false },
  { id: 'go', label: 'Go', runnable: false },
  { id: 'sql', label: 'SQL', runnable: false },
  { id: 'html', label: 'HTML', runnable: false },
] as const;

export const TOKEN_STORAGE_KEY = 'mentordesk_token';
