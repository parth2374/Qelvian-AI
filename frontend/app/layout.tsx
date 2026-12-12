import "./globals.css";
import { Geist, Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { ClerkProvider } from "@clerk/nextjs";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import UserProfileSync from "@/components/auth/UserProfileSync";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});
const ideUi = Inter({ subsets: ["latin"], variable: "--font-ide-ui", display: "swap" });
const ideMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-ide-mono", display: "swap" });

export const metadata = {
  title: "Qelvian AI",
  description: "Discover Qelvian AI, an autonomous software engineer that understands codebases, implements changes, runs tests, reviews code, and creates pull requests.",
  keywords: [
    "Qelvian AI",
    "autonomous software engineer",
    "AI software engineer",
    "AI coding agent",
    "autonomous coding agent",
    "AI code review",
    "GitHub automation",
    "AI software development"
  ],
  alternates: {
    canonical: "https://YOUR-DOMAIN.com/blog/introducing-qelvian"
  },
  openGraph: {
    title: "Introducing Qelvian AI: The Autonomous Software Engineer",
    description: "Meet Qelvian AI, an autonomous agent designed to take software engineering tasks from repository understanding to verified implementation.",
    url: "https://qelvian.vercel.app/blogs/introducing-qelvian",
    siteName: "Qelvian AI",
    type: "article"
  },
  twitter: {
    card: "summary_large_image",
    title: "Introducing Qelvian AI",
    description: "An autonomous software engineer for understanding repositories, implementing changes, testing, and code review."
  }
};

export default function RootLayout({ children }: any) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable, ideUi.variable, ideMono.variable)}>
      <body>
        <ClerkProvider>
          <ConvexClientProvider>
            <UserProfileSync />
            {children}
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}