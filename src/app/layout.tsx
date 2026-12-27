import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { getPublicSchoolSettings } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSchoolSettings();
  return {
    title: `${settings.school_name} — School ERP`,
    description: `School Management System for ${settings.school_name}, ${settings.address}`,
  };
}

const FONT_SIZE_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('school_erp_font_size');if(s==='sm'||s==='md'||s==='lg'){document.documentElement.dataset.fontSize=s;}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getPublicSchoolSettings();

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        style={
          {
            "--school-primary": settings.primary_color || "#1B2A4A",
            "--school-accent": settings.accent_color || "#0F766E",
          } as React.CSSProperties
        }
      >
        <Script id="font-size-init" strategy="beforeInteractive">
          {FONT_SIZE_INIT_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
