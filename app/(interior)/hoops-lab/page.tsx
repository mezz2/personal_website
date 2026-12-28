import type { Metadata } from "next";
import { HoopsHero } from "@/components/hoops-lab/hero";
import ProjectsSection from "@/components/projects-section";
import { articleHref } from "@/lib/hoops-lab/articles";
import { ROOMS } from "@/lib/hoops-lab/rooms";

export const metadata: Metadata = {
  title: "Hoops Lab",
  description: "Building data science skills through a passion for the NBA.",
};

const isProduction = process.env.NODE_ENV === "production";
const articles = Object.fromEntries(
  ROOMS.map((room) => [room, articleHref(room, isProduction)]),
);

export default function HoopsLab() {
  return (
    <main>
      <HoopsHero />
      <ProjectsSection articles={articles} />
    </main>
  );
}
