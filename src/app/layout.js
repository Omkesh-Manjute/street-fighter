import './globals.css';

export const metadata = {
  title: 'Street Fighter Game — Next.js Multiplayer Arena',
  description: 'Playable 5-stage Street Fighter game with 1P vs CPU, 2P Local, WebSocket Online Rooms, and Leaderboard.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-[100dvh] bg-slate-950 text-slate-100 antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
