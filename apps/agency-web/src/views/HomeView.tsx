"use client";

import { useLanguage } from "../context/LanguageContext";
import { Navbar } from "../components/Navbar";
import { IntroSequence } from "../components/IntroSequence";
import { StoryNavigation } from "../components/StoryNavigation";
import { CorfuExperience } from "../components/CorfuExperience";
import "./home-story.css";

export function HomeView() {
  const { lang } = useLanguage();
  const isEl = lang === "el";

  return (
    <div className="story-home">
      <Navbar />
      <StoryNavigation isEl={isEl} />
      <main>
        <IntroSequence isEl={isEl} />
        <CorfuExperience lang={lang} isEl={isEl} />
      </main>
    </div>
  );
}
