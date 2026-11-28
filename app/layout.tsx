import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Порция · Дневник питания",
  description:
    "Личный дневник КБЖУ с каталогом продуктов и домашними рецептами.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
