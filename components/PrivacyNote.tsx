/** Short privacy statement shown in the classic footer and the 3D world's credits panel. */
export function PrivacyNote({ className }: { className?: string }) {
  return (
    <p className={className}>
      Privacy: this site counts visits and a few clicks (such as which section was opened) with cookie-free, anonymous
      analytics. No personal data, no fingerprinting, and no chat text or voice audio is recorded. Questions typed into the AI
      guide are sent to Anthropic only to write the answer and are not stored by this site. Voice commands use your
      browser&apos;s own speech recognition.
    </p>
  );
}
