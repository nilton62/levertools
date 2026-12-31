import { CapabilitiesBar } from "./components/CapabilitiesBar";
import { Faq } from "./components/Faq";
import { Features } from "./components/Features";
import { FinalCta } from "./components/FinalCta";
import { Footer } from "./components/Footer";
import { Gallery } from "./components/Gallery";
import { Hero } from "./components/Hero";
import { HowItWorks } from "./components/HowItWorks";
import { Navbar } from "./components/Navbar";
import { Pricing } from "./components/Pricing";
import { Problem } from "./components/Problem";
import { UseCases } from "./components/UseCases";
import { useI18n } from "./i18n";

const SKIP_LABEL = {
  es: "Saltar al contenido",
  en: "Skip to content",
  pt: "Pular para o conteúdo",
} as const;

export default function App() {
  const { lang } = useI18n();

  return (
    <div className="min-h-dvh bg-bg text-text">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        {SKIP_LABEL[lang]}
      </a>
      <Navbar />
      <main id="contenido">
        <Hero />
        <CapabilitiesBar />
        <Problem />
        <HowItWorks />
        <Features />
        <Gallery />
        <UseCases />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
