import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Emergent Empire',
  description: 'Multiplayer 4X space strategy game',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-white antialiased">{children}</body>
    </html>
  );
}
