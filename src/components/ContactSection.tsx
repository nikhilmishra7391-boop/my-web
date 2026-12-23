import { type FormEvent, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { BRAND } from '../config/brand';
import { submitContactInquiry } from '../services/contactService';

const TOPICS = ['General Inquiry', 'PDF Tools & Features', 'Business Plans', 'Security & Privacy'];

export function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ referenceId?: string; message: string } | null>(
    null
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmation(null);

    if (name.trim().length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (message.trim().length < 10) {
      setErrorMessage('Please enter a message of at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await submitContactInquiry({
        name: name.trim(),
        email: email.trim(),
        topic,
        message: message.trim(),
      });
      setConfirmation({
        referenceId: response.referenceId,
        message: response.message,
      });
      setName('');
      setEmail('');
      setMessage('');
      setTopic(TOPICS[0]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to send your message right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="bg-white border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <h2
              className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
              style={{ textWrap: 'balance' }}
            >
              Get in touch
            </h2>
            <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#475569]">
              Have a question about upcoming PDF tools, team plans, or document security? Send a message directly to the backend API.
            </p>

            <div className="mt-9 space-y-5 pt-7 border-t border-[#E2E8F0]">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[#64748B]">Support email</p>
                  <p className="text-[15px] font-semibold text-[#172554]">{BRAND.supportEmail}</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[#64748B]">Workspace</p>
                  <p className="text-[15px] font-semibold text-[#172554]">{BRAND.location}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-8 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-[13px] font-semibold text-[#172554] mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[14px] text-[#172554] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:border-[#1E40AF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-[13px] font-semibold text-[#172554] mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[14px] text-[#172554] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:border-[#1E40AF]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-[13px] font-semibold text-[#172554] mb-1.5"
                >
                  Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[14px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:border-[#1E40AF]"
                >
                  {TOPICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-[13px] font-semibold text-[#172554] mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={4}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Tell us about your document workflow or question..."
                  className="w-full p-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[14px] text-[#172554] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:border-[#1E40AF] resize-y"
                />
              </div>

              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-[13px] text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                  <p>{errorMessage}</p>
                </div>
              ) : null}

              {confirmation ? (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 flex items-start gap-2.5 text-[13px] text-emerald-950"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Inquiry received
                      {confirmation.referenceId ? (
                        <span className="font-mono font-medium ml-2">
                          {confirmation.referenceId}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-emerald-900">{confirmation.message}</p>
                  </div>
                </div>
              ) : null}

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-[14px] font-semibold text-white bg-[#172554] hover:bg-[#1E40AF] disabled:opacity-60 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2"
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
