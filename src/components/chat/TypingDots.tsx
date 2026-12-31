'use client';

/** Three-dot "Sparky is typing" indicator, in the ink of the note it sits in (--chat-typing-dot). Height-agnostic. */
export default function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-1.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="w-2.5 h-2.5 rounded-full bg-[color:var(--chat-typing-dot)]"
          style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </div>
  );
}
