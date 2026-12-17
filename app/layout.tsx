import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CMT SIG MT 11 · Matriz Integrada de Hallazgos y Acciones Correctivas',
  description:
    'Plataforma digital y motor estadístico de seguimiento para la Matriz Integrada de Hallazgos y Acciones Correctivas — Auditoría Externa TQE (Travis M. · PE002).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-white text-[#111111] antialiased">
        {children}
      </body>
    </html>
  );
}
