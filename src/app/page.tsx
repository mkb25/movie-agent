import ChatInterface from '@/components/ChatInterface';
import ThemeToggle from '@/components/ThemeToggle';

export default function Home() {
  return (
    <main className="app-shell relative min-h-screen flex flex-col items-center pt-10 md:pt-12">
      <div className="absolute right-4 top-4 md:right-8 md:top-6">
        <ThemeToggle />
      </div>
      <div className="text-center mb-8 px-4">
        <h1 className="brand-title text-4xl md:text-6xl font-bold text-glow mb-4 heading">
          CineMind
        </h1>
        <p className="brand-copy text-lg max-w-lg mx-auto">
          A contemplative film guide for the mood beneath the mood.
        </p>
      </div>

      <ChatInterface />
    </main>
  );
}
