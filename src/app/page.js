import StreetFighterGame from '../components/StreetFighterGame';

export default function HomePage() {
  return (
    <main className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-2 py-2 sm:px-4 sm:py-3 lg:px-6 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <StreetFighterGame />
    </main>
  );
}
