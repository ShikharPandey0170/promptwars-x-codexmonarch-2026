'use client';

export function ToastNotification({
  message,
  tone = 'success',
  onDismiss,
}: {
  message: string | null;
  tone?: 'success' | 'error';
  onDismiss?: () => void;
}) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-md border px-4 py-3 text-xs font-medium shadow-md ${
        tone === 'error'
          ? 'border-[#9E2A2B]/40 bg-white text-[#9E2A2B]'
          : 'border-[#16423C]/40 bg-white text-[#16423C]'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${tone === 'error' ? 'bg-[#9E2A2B]' : 'bg-[#16423C]'}`}
      />
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-2 text-[#4A5056] hover:text-[#14171A]"
        >
          ×
        </button>
      )}
    </div>
  );
}
