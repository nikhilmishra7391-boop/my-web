import type { ContactSubmissionPayload, ContactSubmissionResponse } from '../types/documents';

export async function submitContactInquiry(
  payload: ContactSubmissionPayload
): Promise<ContactSubmissionResponse> {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as ContactSubmissionResponse;
  if (!response.ok) {
    throw new Error(data.error || 'Unable to submit your message right now.');
  }
  return data;
}
