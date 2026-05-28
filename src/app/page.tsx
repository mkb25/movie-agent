import ChatInterface from '@/components/ChatInterface';

export default function Home() {
  return (
    <main className="min-h-screen bg-[var(--background)] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-900/20 via-black to-black flex flex-col items-center pt-12">
      <div className="text-center mb-8 px-4">
        <h1 className="text-4xl md:text-6xl font-bold text-glow mb-4">
          CineMind
        </h1>
        <p className="text-gray-400 text-lg max-w-lg mx-auto">
          Your personal AI curator. Let's find exactly what you're looking for tonight.
        </p>
      </div>

      <ChatInterface />
    </main>
  );
}
