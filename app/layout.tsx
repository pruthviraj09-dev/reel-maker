import type { Metadata } from "next";
import "@fontsource-variable/archivo/standard.css";
import "@fontsource/bodoni-moda/500.css";
import "@fontsource/bodoni-moda/800.css";
import "@fontsource/bodoni-moda/500-italic.css";
import "@fontsource/bodoni-moda/800-italic.css";
import "@fontsource-variable/archivo/standard-italic.css";
import "@fontsource/anton/400.css";
import "@fontsource/pixelify-sans/400.css";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource/courier-prime/400-italic.css";
import "@fontsource/courier-prime/700-italic.css";
import "@fontsource/reenie-beanie/400.css";
import "./globals.css";
export const metadata: Metadata = { title: "Dropcut", description: "Paste a website link and get a reel, cut to the song." };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
