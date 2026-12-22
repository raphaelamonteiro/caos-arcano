
import type { Metadata } from "next";
import { Cormorant_Unicase } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Unicase({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Caos Arcano",
    template: "%s | Caos Arcano",
  },
  description:
    "Sua mesa. Sua história. Seu caos. Uma plataforma para organizar aventuras, personagens e campanhas de D&D 5e.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${cormorant.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}