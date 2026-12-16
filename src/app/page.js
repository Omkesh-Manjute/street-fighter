import StreetFighterGame from '../components/StreetFighterGame';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-2 sm:p-4 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <StreetFighterGame />
    </main>
  );
}
