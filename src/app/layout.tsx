import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FleetStack',
  description: 'Fleet rental operations platform for vehicle operators',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
