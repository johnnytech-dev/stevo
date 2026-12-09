"use client";

import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { profile } from "@/data/profile";

const fieldClass =
  "mt-2 block w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-cyan-400";

/** Builds a pre-filled mailto: link. No backend or API keys needed. */
export function ContactForm() {
  const [opened, setOpened] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    const subject = `Portfolio enquiry from ${name}`;
    const body = `${message}\n\n${name}${email ? `\n${email}` : ""}`;
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="text-sm font-medium text-slate-200">
            Name
          </label>
          <input id="contact-name" name="name" type="text" required autoComplete="name" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="contact-email" className="text-sm font-medium text-slate-200">
            Your email
          </label>
          <input id="contact-email" name="email" type="email" required autoComplete="email" className={fieldClass} />
        </div>
      </div>
      <div className="mt-5">
        <label htmlFor="contact-message" className="text-sm font-medium text-slate-200">
          Message
        </label>
        <textarea id="contact-message" name="message" rows={5} required className={fieldClass} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-medium text-slate-950 shadow-[0_0_24px_-6px] shadow-cyan-400/60 transition-colors hover:bg-cyan-300"
        >
          <Send className="size-4" aria-hidden="true" />
          Send message
        </button>
        <p className="text-xs text-slate-400">Opens your email app with the message filled in.</p>
      </div>
      <p aria-live="polite" className="mt-4 text-sm text-emerald-300">
        {opened ? `If your email app didn't open, write to ${profile.email}.` : ""}
      </p>
    </form>
  );
}
