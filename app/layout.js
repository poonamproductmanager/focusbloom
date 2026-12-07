import { Outfit, Nunito } from "next/font/google";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-outfit" });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-nunito" });

export const metadata = {
  title: "FocusBloom",
  description: "A Pomodoro focus timer where a flower blooms as you work.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${outfit.variable} ${nunito.variable}`}>
      <body>{children}</body>
    </html>
  );
}
