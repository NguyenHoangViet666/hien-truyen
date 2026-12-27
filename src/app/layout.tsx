import type { Metadata } from "next";
import { Grandstander, Literata, Nunito } from "next/font/google";
import "./globals.css";

const disp = Grandstander({ subsets: ["vietnamese", "latin"], weight: ["600", "800"], variable: "--f-disp" });
const ui = Nunito({ subsets: ["vietnamese", "latin"], weight: ["400", "600", "700", "800"], variable: "--f-ui" });
const read = Literata({ subsets: ["vietnamese", "latin"], weight: ["400", "600"], variable: "--f-read" });

export const metadata: Metadata = {
  title: { default: "Hiên Truyện", template: "%s | Hiên Truyện" },
  description: "Đọc và viết light novel, web novel tiếng Việt.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={`${disp.variable} ${ui.variable} ${read.variable}`}><body>{children}</body></html>;
}
